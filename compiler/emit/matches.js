// what exec and match find stays in the text while nothing keeps the array: the text and the places of the groups that are asked for.
// no text for null, 1 for undefined
import { AV, S, U, N, NIL, UNDEF, STRING, LENGTH, join, constOf, isTyped, withFlags } from '../analyze/value.js';
import { regexOf } from '../analyze/natives.js';

const GROUP = `
static inline __attribute__((always_inline)) u64 hit_text(u64 s, i32 from, i32 to) { return from < 0 ? JV_UNDEFINED_BITS : str_sub(s, from, to); }`;

const passes = i => i.op === 'phi' || i.op === 'refine';
const isNil = av => av instanceof AV && !(av.f & ~NIL) && !av.o.length;

export default B => {
  // the expressions of a call that surely finds one match at a time
  const finds = (b, i) => {
    const exec = i.x.key === 'exec';
    if (!exec && i.x.key !== 'match' || i.a.length < 2 || b.isGeneral(i) || (b.c.general ?? b.c).nodes[i.id]?.outside) return null;
    const re = b.av(i.a[exec ? 0 : 1]), on = withFlags(b.av(i.a[0]), ~NIL);
    if (re.f & ~NIL || !re.o.length || !re.o.every(o => o.kind === 'regexp' && isTyped(o) && (o.single ?? o).source !== undefined) || !exec && (on.f !== S || on.o.length)) return null;
    const list = re.o.map(regexOf), goOn = list.filter(r => /[gy]/.test(r.flags)).length;
    if (goOn && (!exec || goOn < list.length)) return null;
    const native = exec ? 'RegExp.prototype.exec' : 'String.prototype.match';
    return b.a.methods(b.v, on, i.x.key).every(([ , f ]) => !f.f && f.o.length === 1 && f.o[0].native === native) ? list : null;
  };
  // the group a use asks for, null when it only asks whether there is a match, undefined when it does something else
  const asks = (b, u, x) => {
    const k = u.op === 'getelem' && constOf(b.av(u.a[1]))?.v;
    switch (u.op) {
      case 'br': return null;
      case 'un': return u.x === '!' ? null : undefined;
      case 'bin': {
        if (b.typeTest(u)) return null;
        const y = b.av(u.a[u.a[0] === x ? 1 : 0]);
        return /^[!=]==?$/.test(u.x) && isNil(y) && (u.x.length === 2 || constOf(y)) ? null : undefined;
      }
      case 'getprop': return b.isGeneral(u) || u.x !== 'index' && u.x !== 'input' ? undefined : u.x === 'index' ? 0 : null;
      case 'getelem': return u.a[0] === x && !b.isGeneral(u) && !b.appendOf(u) && Number.isInteger(k) && k >= 0 && k < 100 ? k : undefined;
    }
  };
  const decide = (b, i) => {
    const { fn, ssa } = b.c, both = b.slow ? [ b, b.slow ] : [ b ], all = new Set([ i ]), read = new Map(), made = [];
    const refuse = () => { for (const x of all) b.hits.set(x, null); return null; };
    if (fn.async || fn.generator || ssa.instrs.length >= 1500) return refuse();
    // the general version goes on with what the fast one has
    for (const x of all) for (const v of both) {
      if (b.hits.get(x) === null) return refuse();
      if (!v.v.reach[x.b.id] || !v.used.has(x) || v.isConst(x)) continue;
      const av = v.av(x);
      if (!(av instanceof AV) || x.t || v.checked(x) || av.f & ~NIL || !av.o.every(o => o.match && isTyped(o))) return refuse();
      if (x.op === 'callm') {
        if (!finds(v, x)) return refuse();
        made.push(x);
      } else if (passes(x)) {
        for (const y of x.op === 'phi' ? x.a.filter((y, n) => v.v.edges[x.b.first + n]) : [ x.a[0] ]) if (!v.isConst(y)) all.add(y); else if (!isNil(v.av(y))) return refuse();
      } else return refuse();
      for (const u of x.uses) {
        if (!v.v.reach[u.b.id] || !v.used.has(u) || u.op === 'refine' && u.a[0] !== x) continue;
        if (passes(u)) { if (!v.isConst(u)) all.add(u); continue; }
        const k = asks(v, u, x);
        if (k === undefined) return refuse();
        if (k !== null) read.set(k, (read.get(k) ?? new Set()).add(u));
      }
    }
    if (!made.length) return refuse();
    if (!b.loops) b.findLoops();
    const depth = x => b.depths[x.b.id] ?? 0, least = Math.min(...made.map(depth));
    const groups = [ ...read.keys() ].sort((x, y) => x - y), r = { groups, again: null, type: null, settle: null };
    // when all else about the function is known
    r.settle = () => {
      r.settle = null;
      const isText = u => u.op === 'getelem' && both.some(v => v.spares && v.used.has(u) && !v.sliced(u));
      // a text made more than once is kept. what changes after a setjmp isn't sure to be seen behind the longjmp
      r.again = ssa.ops.has('trypush') ? [] : [ ...read ].filter(([ , l ]) => { const texts = [ ...l ].filter(isText); return texts.length > 1 || texts.some(u => depth(u) > least); }).map(([ k ]) => k);
      r.type = `struct hit${groups.length}${r.again.length ? '_' + r.again.length : ''}`;
      const text = `${r.type} { u64 s;${groups.length ? ` i32 at[${groups.length * 2}];` : ''}${r.again.length ? ` u64 texts[${r.again.length}];` : ''} };`;
      if (!b.em.extra.some(x => x.text === text)) b.em.extra.push({ text });
    };
    for (const x of all) b.hits.set(x, r);
    return r;
  };
  // those that get to each other are all places or none is
  B.hit = function (i) {
    if (i.op !== 'callm' && !passes(i) || !this.used) return null;
    const known = this.hits.get(i), r = known === undefined ? decide(this, i) : known;
    if (r?.settle && this.spares) r.settle();
    return r;
  };
  // in C, also for what is known to be nothing here
  B.hitOf = function (x, type) { return this.isConst(x) ? `(${type}){ ${this.av(x).f === N ? 0 : 1} }` : 'v' + x.id; };
  B.madeHit = function (i, ok, s, re) {
    const { groups, again } = this.hit(i), v = 'v' + i.id, counts = re.counts, least = Math.min(...counts);
    this.line(`${v}.s = ${ok} ? ${s} : 0;`);
    groups.forEach((k, n) => {
      const [ from, to ] = [ 0, 1 ].map(x => `rx_cap[${k * 2 + x}]`), at = x => `${v}.at[${n * 2 + x}]`;
      this.line(k < Math.max(...counts) ? `${at(0)} = ${k < least ? from : `${k} < ${re.groups} ? ${from} : -1`}; ${at(1)} = ${to};` : `${at(0)} = -1;`);
    });
    again.forEach((k, n) => this.line(`${v}.texts[${n}] = 0;`));
    return { av: this.av(i), rep: 'ref', code: '0u', hit: v };
  };
  B.ofHit = function (i) {
    const { groups, again } = this.hit(i.a[0]), v = 'v' + i.a[0].id;
    this.receiver(i);
    // a comparison asks for the type itself, and the general version may need it where the fast one ends
    const reads = u => this.used.has(u) || u.op === 'typeof' && u.uses.some(reads);
    if (this.known(i) || !this.checked(i) && !this.handed.has(i) && !i.uses.some(reads)) return;
    if (i.x === 'input') return this.assign(i, { av: STRING, rep: 'box', code: v + '.s' });
    const k = i.op === 'getprop' ? 0 : constOf(this.av(i.a[1])).v, n = groups.indexOf(k), at = `${v}.at[${n * 2}]`;
    if (i.op === 'getprop') return this.assign(i, { av: LENGTH, rep: 'i32', code: at });
    if (this.sliced(i)) return this.assign(i, { av: STRING, rep: 'box', code: this.withSlices(`slice_text(slice_between(${v}.s, ${at}, ${v}.at[${n * 2 + 1}]))`) });
    const sure = !(this.av(i).f & U) && !this.checked(i), code = `${sure ? 'str_sub' : 'hit_text'}(${v}.s, ${at}, ${v}.at[${n * 2 + 1}])`, kept = again.includes(k) && `${v}.texts[${again.indexOf(k)}]`;
    if (!sure && !this.em.extra.some(x => x.text === GROUP)) this.em.extra.push({ text: GROUP });
    if (kept) this.line(`if (!${kept}) ${kept} = ${code};`);
    this.assign(i, { av: sure ? STRING : join(STRING, UNDEF), rep: 'box', code: kept || code });
  };
};
