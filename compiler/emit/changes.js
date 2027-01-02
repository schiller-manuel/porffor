// A variable can change after it was read. What was read is still in it when nothing changed it in between, and only then
// can a loop look at the variable instead, or count what was asked about it before. What changed a variable last before
// an instruction has a number: the instruction that did, or -1 minus the block where ways with different ones meet. With
// the same number for a read and for something that uses it, nothing came between them, also not in a loop
import { ARGS, BIG, ELEMENTS, NIL, NUM, NZ, O, S, SYM, buffers, isStatic, isTyped, keeps, onlyBig } from '../analyze/value.js';
import { NoClone, litOf } from '../analyze/index.js';
import { isIter } from './ops.js';

const number = av => !(av.f & ~(NUM | NZ)) && !av.o.length, primitive = av => !(av.f & (O | ARGS)) && !av.o.length;
const simple = av => primitive(av) && !(av.f & (S | BIG | SYM)), typed = av => !(av.f & ~NIL) && av.o.length > 0 && av.o.every(isTyped);

// variables that only get a value where they're declared, so before anything can read them
const once = x => x.kind === 'const' || x.kind === 'self' || x.kind !== 'var' && x.writes <= (/^(let|class|catch)$/.test(x.kind) ? 1 : 0);
const waits = f => f.async || f.generator;
// whether a property of typed arrays and DataViews is one of their sizes, given by the language's own getter
export const sized = (a, av, key) => /^(byteL|l)ength$|^byteOffset$/.test(key) && !(av.f & ~NIL) && av.o.length > 0 && av.o.every(x => x.kind === 'host' && (x.type in ELEMENTS || x.type === 'DataView') && a.getterOf(x, key)?.sure);
// whether code that f runs can write x. What x is declared in only goes on after f, unless one of them waits
const shared = (x, f) => x.far || x.scope.func !== f && (waits(f) || waits(x.scope.func));

// methods of Math and of views on bytes
const reckons = (a, c, i, given) => {
  const o = c.vals[i.a[0].id];
  return !(o.f & ~NIL) && i.a.every((x, n) => !n || given(c.vals[x.id])) &&
    o.o.every(x => { const f = a.lookup(x, i.x.key); return !f.f && f.o.every(y => y.kind === 'native' && (/^(Math\.|BigInt\.as)/.test(y.native) || x.kind === 'host' && /^DataView\.prototype\.[gs]et/.test(y.native))); });
};
const converts = (x, args) => (x.native === 'BigInt' || x.native === 'Number' && args.length === 1 && onlyBig(args[0])) && args.every(primitive);
// whether functions only compute from numbers and elements of typed arrays. maybe: unless something they convert is an object
const computes = (a, c, i) => {
  const f = c.vals[i.a[0].id], args = i.a.slice(2).map(x => c.vals[x.id]);
  if (f.f || !f.o.length) return 'no';
  const of = f.o.map(x => {
    if (x.kind !== 'func' || x.fn.cls || x.loose) return converts(x, args) ? 'yes' : 'no';
    try { return sums(a, a.cloneFor(x, c.vals[i.a[1].id], args.length, i.a.slice(2).map(litOf), false, args)); } catch (e) {
      if (!(e instanceof NoClone)) throw e; // never called that way
      return 'no';
    }
  });
  return of.includes('no') ? 'no' : of.includes('maybe') ? 'maybe' : 'yes';
};
const sums = (a, t) => {
  if (t.sums) return t.sums;
  t.sums = 'no'; // of itself
  let r = waits(t.fn) ? 'no' : 'yes';
  for (const i of t.ssa.instrs) {
    if (r === 'no') break;
    if (!t.reach[i.b.id]) continue;
    const av = n => t.vals[i.a[n].id];
    if (i.op === 'rt' && i.x.name === 'coercible') continue;
    switch (i.op) {
      case 'const': case 'phi': case 'env': case 'envof': case 'param': case 'jmp': case 'br': case 'refine': case 'getmem': case 'setmem': case 'ret': case 'getvar': case 'tdz': case 'typeof': continue;
      case 'global': if (!isStatic(t.vals[i.id])) r = 'no'; continue;
      case 'toprim': if (!primitive(av(0))) r = 'maybe'; continue;
      case 'un': if (i.x !== '!' && !primitive(av(0))) r = 'no'; continue;
      case 'bin': if (!/^[!=]==$/.test(i.x) && !(primitive(av(0)) && primitive(av(1)))) r = 'no'; continue;
      case 'getelem': if (!buffers(av(0)) || !number(av(1))) r = 'no'; continue;
      case 'setelem': if (!buffers(av(0)) || !number(av(1)) || !keeps(buffers(av(0)), av(2))) r = 'no'; continue;
      case 'getprop': if (!sized(a, av(0), i.x)) r = 'no'; continue;
      case 'callm': if (!reckons(a, t, i, primitive)) r = 'no'; continue;
      case 'call': { const of = computes(a, t, i); if (of !== 'yes') r = of; continue; }
    }
    r = 'no';
  }
  return t.sums = r;
};

// whether i can run other code of the program
const runs = (b, i) => {
  if (b.c.ssa.none.has(i)) return false;
  if (isIter(i)) return !b.iterQuiet(i);
  if (!b.acts(i, true)) return false;
  const av = n => b.av(i.a[n]), list = av => typed(av) && av.o.every(x => x.kind === 'array');
  switch (i.op) {
    case 'br': case 'ret': case 'throw': case 'catch': case 'trypush': case 'trypop': case 'setvar': case 'setmem': return false;
    case 'toprim': return !(b.fast && b.v.checks.has(i));
    case 'un': case 'bin': return !i.a.every((x, n) => primitive(av(n)));
    case 'getprop': return !buffers(av(0)) || !sized(b.a, av(0), i.x);
    case 'setprop': return !typed(av(0)) || b.accessible(av(0), i.x) || i.x === 'length' && !primitive(av(1));
    case 'defprop': return !typed(av(0));
    case 'getelem': return !buffers(av(0)) || !number(av(1));
    case 'setelem': return !number(av(1)) || !(list(av(0)) || buffers(av(0)) && keeps(buffers(av(0)), av(2)));
    case 'call': return computes(b.a, b.v, i) !== 'yes';
    case 'callm': return !reckons(b.a, b.v, i, primitive) &&
      !(list(av(0)) && av(0).o.every(c => { const f = b.a.lookup(c, i.x.key); return !f.f && f.o.every(x => x.kind === 'native' && /^Array\.prototype\.(push|pop)$/.test(x.native)); }));
  }
  return true;
};

const OTHERS = 'others', SETS = 'sets';

export default B => {
  B.computes = function (i) { return i.op === 'call' ? computes(this.a, this.v, i) : reckons(this.a, this.v, i, x => simple(x) || onlyBig(x)) ? 'yes' : 'no'; };

  // what gives each variable a value
  const setsOf = b => {
    const sets = new Map(), add = (x, i) => { const l = sets.get(x); if (l) l.push(i); else sets.set(x, [ i ]); };
    for (const i of b.c.ssa.instrs) if (i.op === 'setvar') add(i.x, i); else if (i.op === 'newenv' || i.op === 'copyenv' || i.op === 'makeenv') for (const x of i.x.env) add(x, i);
    return sets;
  };
  // what ran other code last before each instruction of a block, and before its end
  const othersOf = b => {
    const { blocks, instrs } = b.c.ssa, before = new Int32Array(instrs.length), ends = new Int32Array(blocks.length).fill(-1);
    for (const x of blocks) if (b.v.reach[x.id]) for (const i of x.ins) {
      before[i.id] = ends[x.id];
      if (runs(b, i)) ends[x.id] = i.id;
    }
    return { before, ends };
  };
  // the number at the start of each block, with the changes that are in them
  const startsOf = (b, ends) => {
    const { blocks, ops } = b.c.ssa, { reach, edges } = b.v, starts = new Int32Array(blocks.length), done = new Uint8Array(blocks.length);
    // these are entered from anywhere in what they are for
    const handlers = ops.has('trypush') ? new Set(blocks.filter(x => x.last().op === 'trypush').map(x => x.succs[1])) : null;
    for (const x of blocks) if (reach[x.id]) {
      const own = -1 - x.id, round = b.loops.get(x);
      let r = null;
      if (!x.id || handlers?.has(x)) r = own;
      if (round) for (const y of round) if (ends[y.id] >= 0) { r = own; break; }
      if (r === null) x.preds.forEach((p, n) => {
        if (!edges[x.first + n] || round?.has(p)) return;
        const s = !done[p.id] ? own : ends[p.id] >= 0 ? ends[p.id] : starts[p.id];
        r = r === null || r === s ? s : own;
      });
      starts[x.id] = r ?? own;
      done[x.id] = 1;
    }
    return starts;
  };

  // the number of what changed x last when i runs
  B.changeOf = function (x, i) {
    if (once(x)) return 0;
    const { changes } = this, kept = (k, make) => { let r = changes.get(k); if (!r) changes.set(k, r = make()); return r; };
    const own = kept(SETS, () => setsOf(this)).get(x) ?? [], others = shared(x, this.c.fn) ? kept(OTHERS, () => othersOf(this)) : null;
    if (!own.length && !others) return 0;
    const starts = kept(own.length ? x : null, () => {
      const ends = others ? others.ends.slice() : new Int32Array(this.c.ssa.blocks.length).fill(-1);
      for (const y of own) if (ends[y.b.id] < y.id) ends[y.b.id] = y.id;
      return startsOf(this, ends);
    });
    let r = others ? others.before[i.id] : -1;
    for (const y of own) if (y.b === i.b && y.id < i.id && y.id > r) r = y.id;
    return r < 0 ? starts[i.b.id] : r;
  };
  // whether the variable v was read from still holds it when i runs
  B.stillHolds = function (v, i) { return this.changeOf(v.x, v) === this.changeOf(v.x, i); };
};
