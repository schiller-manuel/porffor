import { AV, NUM, NIL, NZ, BOOL, O, BIG, SYM, ARGS, buffers, constOf, isTyped, join } from '../analyze/value.js';
import { CTYPE } from './layout.js';

// An index is often picked by comparing what is there:
//   if (a[l].cost < a[m].cost) m = l;
// Both ways have just read a[m].cost then. It comes along with m to where they meet, so the next comparison doesn't wait
// for the index, the element and its cost in turn

// instructions looked back from a read, and looked at in a function
const FAR = 150, ALL = 20000;
// how many operands say where
const PLACE = { __proto__: null, getelem: 2, setelem: 2, getprop: 1, setprop: 1, getvar: 1, setvar: 1 };

export default B => {
  B.findCarried = function () {
    const { c, v } = this;
    if (!this.loops.size || this.entries || !c.ssa.ops.has('phi') || this.inPieces() || c.fn.async || c.fn.generator) return;
    const av = i => this.av(i), number = i => { const x = av(i); return x instanceof AV && (x.f & NUM) !== 0 && !(x.f & ~(NUM | NZ)) && !x.o.length; };
    const typed = (i, kind) => { const x = av(i); return x instanceof AV && !(x.f & ~NIL) && x.o.length > 0 && x.o.every(o => isTyped(o) && o.kind === kind); };
    const bytes = i => { const x = av(i); return x instanceof AV && buffers(x) !== null; };
    const element = i => number(i.a[1]) && typed(i.a[0], 'array'), field = i => typeof i.x === 'string' && i.x !== '__proto__' && typed(i.a[0], 'object') && !this.accessible(av(i.a[0]), i.x);
    const quiet = i => i.op === 'getelem' && bytes(i.a[0]) && number(i.a[1]) || !this.acts(i, true);
    const reads = i => (i.op === 'getelem' ? element(i) || bytes(i.a[0]) && number(i.a[1]) : i.op === 'getprop' ? field(i) : i.op === 'getvar') && quiet(i);
    // not where it can be refused (see adds)
    const refused = i => av(i.a[0]).o.some(o => o.marks?.names.some(f => f.name === i.x));
    const writes = i => i.op === 'setelem' ? element(i) : i.op === 'setprop' ? field(i) && !refused(i) : i.op === 'setvar';
    const ways = b => b.preds.map((_, n) => n).filter(n => v.edges[b.first + n]);
    const places = new Map(), at = i => { if (!places.has(i)) i.b.ins.forEach((x, n) => places.set(x, n)); return places.get(i); };
    let left = ALL;

    // what values are made of. The same one is one object
    const nodes = new Map(), spots = new Map();
    const node = (op, x, a, i = null, of = null) => {
      const key = `${op} ${a.map(y => y.id)} ${of ? of.map(y => y.id) : ''} ${i?.id ?? x?.id ?? (Object.is(x, -0) ? '-0' : x)}`;
      let r = nodes.get(key);
      if (!r) {
        nodes.set(key, r = { id: nodes.size, op, x, a, i, of, size: a.reduce((sum, y) => sum + y.size, 1), leaves: new Set(i ? [ i ] : a.flatMap(y => [ ...y.leaves ])), reads: a.flatMap(y => y.reads) });
        if (/^get/.test(op)) r.reads.push(r);
      }
      return r;
    };
    // where i reads or writes
    const spot = i => {
      let r = spots.get(i);
      if (!r) spots.set(i, r = node('get' + i.op.slice(3), /elem/.test(i.op) ? null : i.x, i.a.slice(0, PLACE[i.op]).map(x => value(x, i.b, at(i))), null, /var/.test(i.op) ? null : av(i.a[0]).o));
      return r;
    };
    // x before the kth instruction of b
    const value = (x, b, k, deep = 3) => {
      while (x.op === 'refine' || x.op === 'tdz' || x.op === 'toprim' && number(x.a[0])) x = x.a[0];
      const n = number(x) ? constOf(av(x)) : null;
      if (n) return node('const', n.v, []);
      if (x.op === 'bin' && deep && x.a.every(number)) return node('bin', x.x, x.a.map(y => value(y, b, k, deep - 1)));
      return reads(x) && lasts(x, b, k) ? spot(x) : node('leaf', null, [], x);
    };
    // whether reading once more gives the same
    const lasts = (x, b, k) => {
      const e = spot(x);
      for (let n = 0; n < FAR && left > 0; n++, left--) {
        while (--k < 0) {
          const from = ways(b);
          if (from.length !== 1) return false;
          b = b.preds[from[0]]; k = b.ins.length;
        }
        if (b.ins[k] === x) return true;
        if (clears(b.ins[k], e)) return false;
      }
      return false;
    };
    const clears = (i, e) => {
      if (i.op === 'br' || i.op === 'jmp' || quiet(i)) return false;
      if (i.op === 'setvar') return e.reads.some(r => r.op === 'getvar' && r.x === i.x);
      if (i.op === 'setprop' && field(i)) return e.reads.some(r => r.op === 'getprop' && r.x === i.x);
      if (i.op !== 'setelem' || !number(i.a[1])) return true;
      const x = av(i.a[2]), { o } = av(i.a[0]);
      if (bytes(i.a[0])) return !(x instanceof AV) || (x.f & (O | BIG | SYM | ARGS)) !== 0 || x.o.length > 0 || e.reads.some(r => r.op === 'getelem' && r.of.some(y => y.kind === 'host'));
      return !element(i) || e.reads.some(r => r.op === 'getelem' && r.of.some(y => o.includes(y)));
    };

    const fits = (i, to) => {
      const x = av(i);
      return x instanceof AV && !(x.f & ~(NIL | BOOL | NUM | NZ)) && join(to.av, x) === to.av;
    };
    // what is e before the kth instruction of b: an instruction, or what comes along to a block. to: what it has to fit
    const find = (e, b, k, to) => {
      for (let n = 0; n < FAR && left > 0; n++, left--) {
        while (--k < 0) {
          const from = ways(b);
          if (from.length !== 1) return meet(e, b, to);
          e = before(e, b, from[0]); b = b.preds[from[0]]; k = b.ins.length;
        }
        if (e.reads.length > to.reads || e.size > to.size) return null; // each round of a loop makes it longer
        const i = b.ins[k];
        if (PLACE[i.op] && (writes(i) || this.used.has(i) && reads(i)) && spot(i) === e) {
          const x = i.op[0] === 's' ? i.a.at(-1) : i;
          return fits(x, to) ? x : null;
        }
        if (e.leaves.has(i) || clears(i, e)) return null;
      }
      return null;
    };
    // on the nth way to b
    const before = (e, b, n) => {
      if (!b.phis.some(p => e.leaves.has(p))) return e;
      return e.op === 'leaf' ? value(e.i.a[n], b.preds[n], b.preds[n].ins.length) : node(e.op, e.x, e.a.map(x => before(x, b, n)), null, e.of);
    };
    // the next element of a list is read as fast, and many at once
    const steps = (k, next) => next.op === 'bin' && (next.x === '+' || next.x === '-') && next.a.includes(k) && next.a.some(x => x.op === 'const');
    const met = new Map();
    const meet = (e, b, to) => {
      const key = `${b.id} ${e.id} ${to.rep}`, old = met.get(key);
      if (old) return join(to.av, old.av) === to.av ? old : null;
      const r = { b, av: to.av, rep: to.rep, from: new Map(), picked: false, name: '', has: null };
      met.set(key, r);
      for (const n of ways(b)) {
        const p = b.preds[n], x = before(e, b, n);
        r.picked ||= x !== e;
        r.from.set(n, x.op === 'getelem' && e.op === 'getelem' && steps(e.a[1], x.a[1]) ? null : find(x, p, p.ins.length, to));
      }
      return r;
    };

    const picked = (x, deep = 4) => x.op === 'phi' || deep > 0 && /^(refine|tdz|toprim|bin|getprop|getelem)$/.test(x.op) && x.a.some(y => picked(y, deep - 1));
    for (const b of c.ssa.blocks) if (v.reach[b.id] && this.depths[b.id]) for (const [ k, i ] of b.ins.entries()) {
      if (i.op !== 'getelem' && i.op !== 'getprop' || !this.used.has(i) || this.known(i) || !picked(i) || !reads(i)) continue;
      const e = spot(i), to = { av: av(i), rep: this.rep(i), reads: e.reads.length + 1, size: e.size + 8 }, r = CTYPE[to.rep] && fits(i, to) ? find(e, b, k, to) : null;
      if (r?.from) this.carried.set(i, r);
    }
    if (!this.carried.size) return;

    const list = new Set(this.carried.values()), from = r => [ ...r.from.values() ];
    for (const r of list) for (const x of from(r)) if (x?.from) list.add(x);
    const spread = (set, is) => { for (let n = -1; n < set.size;) { n = set.size; for (const r of list) if (from(r).some(x => x?.from ? set.has(x) : is && x)) set.add(r); } return set; };
    // unknown on fewer than half of the ways, or only in the first round of a loop
    for (let more = true; more;) {
      const some = spread(new Set(), true);
      more = false;
      for (const r of list) {
        const loop = this.loops.get(r.b), not = [ ...r.from ].filter(([ , x ]) => !x || x.from && !list.has(x)).map(([ n ]) => r.b.preds[n]);
        if (!some.has(r) || not.some(p => loop?.has(p)) || not.length * 2 >= r.from.size && !(loop && not.length === 1)) more = list.delete(r);
      }
      for (const r of list) for (const [ n, x ] of r.from) if (x?.from && !list.has(x)) r.from.set(n, null);
    }
    const chosen = spread(new Set([ ...list ].filter(r => r.picked)), false);
    for (const [ i, r ] of this.carried) if (!list.has(r) || !chosen.has(r)) this.carried.delete(i);
    const taken = new Set(this.carried.values());
    for (const r of taken) for (const x of from(r)) if (x?.from) taken.add(x);
    const unsure = spread(new Set([ ...taken ].filter(r => from(r).includes(null))), false);
    let n = 0;
    for (const r of taken) {
      r.name = this.variableOf(CTYPE[r.rep], 'was' + n);
      if (unsure.has(r)) r.has = this.variableOf('int', 'has' + n);
      n++;
      if (!this.carries.has(r.b)) this.carries.set(r.b, []);
      this.carries.get(r.b).push(r);
    }
  };
  // to b on its nth way
  B.bring = function (b, n) {
    return (this.carries.get(b) ?? []).flatMap(r => {
      const x = r.from.get(n);
      return x === r ? [] : [ ...x ? [ [ CTYPE[r.rep], r.name, x.from ? x.name : this.as(x, r.rep, r.av) ] ] : [], ...r.has ? [ [ 'int', r.has, !x ? '0' : x.has ?? '1' ] ] : [] ];
    });
  };
  B.take = function (i, r) {
    const code = this.em.conv({ av: r.av, rep: r.rep, code: r.name }, this.rep(i), this.av(i));
    if (!r.has) return this.set(i, code);
    const { proofs } = this;
    this.line(`if (LIKELY(${r.has})) {`);
    this.set(i, code);
    this.line('} else {');
    this.proofs = [ ...proofs ]; // after it nobody knows that it checked
    this.instr(i);
    this.proofs = proofs;
    this.line('}');
  };
};
