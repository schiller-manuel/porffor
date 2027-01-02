// a second version of a function that assumes the likely: integers stay integers, indexes are in bounds
// where that fails it carries on in the general version
import { Clone, NoClone, added, tested, isTyped, general } from './index.js';
import { buffers, ELEMENTS, holdsBigs, AV, U, S, O, T, F, I, D, NAN, NZ, NUM, TDZ, BIG, NUMBER, STRING, TIME, UNDEF, MAX_INT, constOf, join, unsigned, without } from './value.js';

const LOADS = new Set([ 'getprop', 'getelem', 'getvar', 'param', 'call', 'callm' ]), loads = i => LOADS.has(i.op) || i.op === 'rt' && (i.x.name === 'itervalue' || i.x.name === 'iternext');
const MIN32 = -(2 ** 31), MAX32 = 2 ** 31 - 1;

export const intish = av => (av.f & I) !== 0 && (av.f & ~(I | U | NAN | NZ)) === 0 && av.o.length === 0;
const clean = av => (av.f & (U | NAN)) === 0 && av.lo >= -MAX_INT && av.hi <= MAX_INT;
const ints = (c, i) => i.a.every(x => { const v = c.vals[x.id]; return v.f & I && !(v.f & ~(I | NZ)) && !v.o.length && clean(v); });

const COMPARE = new Set([ '<', '<=', '>', '>=' ]);
const under = x => { while (x.op === 'toprim' || x.op === 'refine' || x.op === 'un' && x.x === '+') x = x.a[0]; return x; };
const wantsInt = (c, i, av, depth = 0, seen = new Set()) => depth < 12 && seen.size < 60 && !seen.has(i) && seen.add(i) && i.uses.some(u => {
  if (!c.vals[u.id] && u.op !== 'setelem') return false;
  if (u.op === 'toprim' || u.op === 'refine' || u.op === 'tdz' || u.op === 'un' && u.x === '+') return wantsInt(c, u, av, depth, seen);
  if (u.op === 'phi') return (inLoop(c.ssa).has(u.b) || depth > 0) && wantsInt(c, u, av, depth || 1, seen);
  if ((u.op === 'getelem' || u.op === 'setelem') && u.a[1] === i) return c.vals[u.a[0].id].o.some(x => x.kind === 'array' || x.kind === 'host' && x.type in ELEMENTS);
  if (u.op !== 'bin') return false;
  const to = u.a[u.a[0] === i ? 1 : 0], other = c.vals[to.id];
  if (COMPARE.has(u.x) && other.f & I && !other.o.length && !(av.f & ~(NUM | NZ | U | S))) { const x = under(to); if (x.op === 'phi' && inLoop(c.ssa).has(x.b) && wantsInt(c, x, av, depth + 1, seen)) return true; }
  const whole = other.f === I && !other.o.length;
  if (other.f & I && !(other.f & ~(NUM | NZ | U)) && !other.o.length && /^[-+*%]$/.test(u.x) && wantsInt(c, u, av, depth + 1, seen)) return true;
  return !(av.f & D) && whole && (COMPARE.has(u.x) || u.x === '-' || u.x === '*');
});

// elements of lists are mostly there, those of other objects are looked up
const listed = av => av.o.length > 0 && av.o.every(x => x.kind === 'array' || x.kind === 'host' && x.type in ELEMENTS);
const asked = (c, i, depth = 0) => i.uses.some(u => u.op === 'refine' && depth < 3 ? asked(c, u, depth + 1) : u.op === 'typeof' || !(i.op === 'getelem' && listed(c.vals[i.a[0].id])) && (u.op === 'br' || u.op === 'un' && u.x === '!') || u.op === 'bin' && u.x[1] === '=' && /^[=!]/.test(u.x) && (y => y.op === 'const' && y.x == null)(u.a[u.a[0] === i ? 1 : 0]));
// only looked at for whether it is there, as for a default
const optional = i => i.uses.every(u => (u.op === 'refine' || u.op === 'bin' && /^[=!]==?$/.test(u.x)) && u.a[0] === i && u.a[1].op === 'const' && u.a[1].x == null);

const TEXT = new Set([ 'charCodeAt', 'codePointAt', 'charAt', 'substring', 'substr', 'startsWith', 'endsWith', 'toLowerCase', 'toUpperCase', 'trim', 'trimStart', 'trimEnd', 'padStart', 'padEnd', 'split', 'replace', 'replaceAll', 'localeCompare', 'repeat' ]);
// in a loop, there it's what the last round had
const asText = (c, i, seen = new Set()) => seen.size < 20 && !seen.has(i) && !!seen.add(i) && i.uses.some(u => u.op === 'callm' ? u.a[0] === i && TEXT.has(u.x.key) && inLoop(c.ssa).has(u.b) : (u.op === 'phi' || u.op === 'refine') && asText(c, u, seen));
const wantsString = (c, i, av) => (av.f & S) !== 0 && general(av) && asText(c, i);

const MATH = new Set([ '-', '*', '/', '%', '&', '|', '^', '<<', '>>', '>>>' ]);
// a sum as long as only numbers were added, seen has the additions this is asked for
const sums = (c, i, seen) => {
  const v = c.vals[i.id];
  if (seen.has(i)) return true;
  if (seen.size > 20 || !(v instanceof AV) || !(v.f & NUM)) return false;
  if (!(v.f & ~(NUM | NZ)) && !v.o.length) return true;
  seen.add(i);
  if (i.op === 'toprim' || i.op === 'refine') return sums(c, i.a[0], seen);
  return i.op === 'phi' ? i.a.every(x => sums(c, x, seen)) : i.op === 'bin' && (MATH.has(i.x) || i.x === '+' && i.a.every(x => sums(c, x, seen)));
};
const computed = (c, i, depth = 0) => depth < 5 && i.uses.some(u => {
  if (!c.vals[u.id]) return false;
  // where the program asks for the type itself it expects others too, and knows it from there on
  if (u.op === 'refine' && !mixed(c.vals[u.id])) return false;
  if (u.op === 'toprim' || u.op === 'refine') return computed(c, u, depth + 1);
  if (u.op === 'bin' && u.x === '+') return sums(c, u.a[u.a[0] === i ? 1 : 0], new Set([ i, u ]));
  // +x asks once and has a number from there on, an assumption asks as often
  return u.op === 'un' ? u.x !== '!' && u.x !== '+' && !u.steps : u.op === 'bin' && MATH.has(u.x) && c.vals[u.a[u.a[0] === i ? 1 : 0].id].f !== BIG;
});
// what is put in order is numbers more often than texts, and those are only sent on
const ordered = (c, i, depth = 0) => depth < 5 && i.uses.some(u => {
  if (!c.vals[u.id]) return false;
  if (u.op === 'toprim' || u.op === 'refine' || u.op === 'phi') return ordered(c, u, depth + 1);
  return u.op === 'bin' && COMPARE.has(u.x) && (c.vals[u.a[u.a[0] === i ? 1 : 0].id].f & NUM) !== 0;
});
// numbers among other things. undefined alone is no other thing: it is kept as a NaN then
const mixed = av => general(av) || (av.f & ~(U | NUM | NZ | TDZ)) !== 0 || av.o.length > 0;
const wantsNumber = (c, i, av) => mixed(av) && (av.f & NUM) !== 0 && ((c.eager || inLoop(c.ssa).has(i.b)) && computed(c, i) || i.op === 'param' && ordered(c, i));

const nearLoop = (ssa, i, seen = new Set()) => {
  const loops = inLoop(ssa);
  return loops.has(i.b) || seen.size < 40 && !seen.has(i) && !!seen.add(i) && i.uses.some(u => loops.has(u.b) || /^(toprim|refine|bin|un|phi|tdz)$/.test(u.op) && nearLoop(ssa, u, seen));
};

// cutting a double to its low bits costs less than a look whether it is an integer
const ROUNDS = /^Math\.(floor|ceil|round|trunc)$/, BITS = new Set([ '&', '|', '^', '<<', '>>', '>>>' ]);
const cut = i => i.uses.every(u => u.op === 'toprim' || u.op === 'refine' ? cut(u) : u.op === 'un' ? u.x === '~' : u.op === 'bin' && BITS.has(u.x));
const rounds = (a, c, i) => {
  if (i.op !== 'call' && (i.op !== 'callm' || !ROUNDS.test('Math.' + i.x.key)) || !cut(i)) return false;
  const v = c.vals[i.a[0].id], all = f => !f.f && f.o.length > 0 && f.o.every(x => ROUNDS.test(x.native));
  return i.op === 'call' ? all(v) : a.methods(c, v, i.x.key).every(([ , f ]) => all(f));
};

// how long something unknown is
const COUNT = new AV(I, 0, MAX32);
const counts = (c, i, av) => i.op === 'getprop' && i.x === 'length' && general(av) && nearLoop(c.ssa, i) && (computed(c, i) || ordered(c, i));

const assume = a => (c, i, av) => {
  // each assumption is a way out that keeps values alive, and a call that nobody asks for a result needs none
  if (c.large && !nearLoop(c.ssa, i) || (i.op === 'call' || i.op === 'callm') && !i.uses.length) return av;
  if (loads(i)) {
    // an object was made a key by then, and the general version would do that once more
    if (i.op === 'getelem' && c.vals[i.a[1].id].o.some(isTyped)) return av;
    if (wantsString(c, i, av)) return STRING;
    if (c.general && counts(c.general, i, av)) return COUNT;
    if (constOf(av) || av.f & NUM && (av.lo > MAX32 || av.hi < MIN32 || av.hi === TIME.hi)) return av;
    // hashes and the like use all of the range
    if (i.op === 'getelem' && av.f === (I | U) && av.lo >= 0 && av.hi === 2 ** 32 - 1 && !av.o.length && !asked(c, i) && (l => l.length > 0 && l.every(x => x.type === 'Uint32Array'))(c.vals[i.a[0].id].o)) return without(av, U);
    if (intish(av) && !clean(av) && rounds(a, c, i)) return av;
    if (intish(av) && !clean(av) && !(av.f & U && asked(c, i))) return new AV(I, Math.max(av.lo, MIN32), unsigned(av) ? av.hi : Math.min(av.hi, MAX32));
    if (av.f & I && (av.f & ~I || av.o.length) && !(av.f & (T | F)) && !(av.f & U && asked(c, i)) && c.general && wantsInt(c.general, i, av)) return new AV(I, Math.max(av.lo, MIN32), Math.min(av.hi, MAX32));
    if (c.general && wantsNumber(c.general, i, av)) {
      const kinds = i.op === 'getelem' ? c.vals[i.a[0].id].o.filter(x => x.kind === 'host' && x.type in ELEMENTS) : [];
      if (kinds.some(x => holdsBigs(x.type))) return av;
      return kinds.length && kinds.every(x => intish(ELEMENTS[x.type].av) && ELEMENTS[x.type].av.hi <= MAX32) ? new AV(I, MIN32, MAX32) : av.f & U && optional(i) ? join(NUMBER, UNDEF) : NUMBER;
    }
    if (i.op === 'getelem' && av.f & S && added(i)) return av;
    if (i.op === 'getelem' && av.f & U && (av.f !== U || av.o.length)) {
      const recv = c.vals[i.a[0].id];
      if (buffers(recv)) return tested(i) ? av : without(av, U);
      if (!recv.o.length || recv.o.some(x => x.kind !== 'array')) return av;
      // numbers keep undefined as a NaN, only bounds are assumed
      const e = recv.o.reduce((r, x) => join(r, x.elem.av), new AV(0));
      if ((av.f & D && !(av.f & ~(U | NUM | NZ)) || av.f === (U | BIG) && !asked(c, i)) && !av.o.length) return e.f & U ? av : without(av, U);
      // not a surprise when they are stored there
      if (!tested(i) && !(e.f & U)) return without(av, U);
    } else if (av.f === (U | BIG) && !av.o.length && !asked(c, i)) return without(av, U);
    return av;
  }
  if (i.op === 'tdz' && c.general && av.f & I && av.f & ~I && !(av.f & ~(NUM | NZ)) && !av.o.length && wantsInt(c.general, i, av)) return new AV(I, Math.max(av.lo, MIN32), Math.min(av.hi, MAX32));
  if (i.op === 'refine' && c.general && av.f & I && av.f & (D | NAN) && !(av.f & ~(NUM | NZ)) && !av.o.length && i.uses.some(u => u.op === 'phi') && wantsInt(c.general, i, av, 1)) return new AV(I, Math.max(av.lo, MIN32), Math.min(av.hi, MAX32));
  if (i.op === 'bin' && intish(av) && !clean(av) && ints(c, i)) {
    if (i.x === '+' || i.x === '-' || i.x === '*') return new AV(av.f & ~NAN, Math.max(av.lo, -MAX_INT), Math.min(av.hi, MAX_INT));
    if (i.x === '%') return without(av, NAN);
  }
  if (i.op === 'bin' && c.general && /^[-+*]$/.test(i.x) && av.f & I && av.f & D && !av.o.length && ints(c, i) && wantsInt(c.general, i, av, 1)) return new AV(I | av.f & NZ, Math.max(av.lo, -MAX_INT), Math.min(av.hi, MAX_INT));
  return av;
};

// early: methods read before the arguments of their call, see early.js
export default (a, c, early) => {
  let made = null;
  c.eager = false;
  do {
    try { made = specialize(a, c, early) ?? made; } catch (e) {
      // a call that would need a version nothing else does
      if (!(e instanceof NoClone)) throw e;
    } finally {
      a.assume = a.only = a.now = null;
    }
    // with a second version anyway numbers can be assumed outside of loops too, that costs no other one
  } while (made && !c.eager && (c.eager = true) && c.ssa.instrs.some(i => loads(i) && made.reach[i.b.id] && !made.checks.has(i) && wantsNumber(c, i, c.vals[i.id])));
  return made;
};
const LARGE = 100;
const inLoop = ssa => {
  if (ssa.looped) return ssa.looped;
  const all = ssa.looped = new Set();
  for (const h of ssa.blocks) for (const p of h.preds) if (p.id >= h.id) {
    const seen = new Set([ h, p ]), work = p === h ? [] : [ p ];
    while (work.length) for (const q of work.pop().preds) if (!seen.has(q)) { seen.add(q); work.push(q); }
    for (const b of seen) all.add(b);
  }
  return all;
};
const copyOf = c => {
  const f = new Clone(c.id, c.cls, c.fn, c.ssa);
  f.thisv = c.thisv; f.args = c.args; f.argc = c.argc; f.ret = c.ret; f.env = c.env; f.custom = c.custom;
  f.mem = c.mem; f.thrown = c.thrown; f.caught = c.caught; f.sloppy = c.sloppy; f.wraps = c.wraps; f.nz = c.nz; f.told = c.told; f.self = c.self; f.newt = c.newt;
  f.rest = c.rest; f.all = c.all; f.argcs = c.argcs; f.any = c.any; f.generic = c.generic; f.merged = c.merged; f.within = c.within;
  return f;
};
// finds the values of a copy, with nothing else changed. false if it isn't one of c's kind then
const evaluated = (a, f, c) => {
  a.frozen = true;
  a.only = f;
  a.work = [];
  a.at = f;
  a.enter(f);
  a.run();
  if (f.reach.some((x, k) => x && !c.reach[k])) return false;
  if (f.vals.some(v => v instanceof AV && v.o.some(x => isTyped(x) && x.cid === undefined))) return false;
  // too many classes are just some object
  return !f.vals.some((v, k) => v instanceof AV && v.f & O && !(c.vals[k].f & O));
};
// a version of c for other arguments, while the code of a function is written
export const narrow = (a, c, args) => {
  const { only, assume, work, at, now } = a, f = copyOf(c);
  f.args = args;
  f.appends = c.appends;
  for (const n of c.nodes) if (n) f.nodes[n.i.id] = { ...n, c: f, queued: false, last: null };
  a.assume = null;
  try { return evaluated(a, f, c) ? f : null; } catch (e) {
    if (!(e instanceof NoClone)) throw e;
    return null;
  } finally { a.only = only; a.assume = assume; a.work = work; a.at = at; a.now = now; }
};
const repeated = c => { for (const n of c.callers) if (n.c !== c && inLoop(n.c.ssa).has(n.i.b)) return true; return false; };
const specialize = (a, c, early) => {
  // the top level of a program runs once outside of loops
  if (c.fn.async || c.fn.generator || c.fn.program && !inLoop(c.ssa).size) return null;
  // compiled for size, and as fast without
  if (c.fn.unit === 'temporal') return null;
  if (c.ssa.instrs.length > (repeated(c) ? 3 * LARGE : LARGE) && !inLoop(c.ssa).size) return null;
  const f = copyOf(c);
  for (const n of c.nodes) if (n?.general) f.nodes[n.i.id] = { c: f, i: n.i, queued: false, general: true, last: null };
  f.general = c;
  f.large = c.fn.program || c.ssa.instrs.length > (inLoop(c.ssa).size || !repeated(c) ? LARGE : 3 * LARGE);
  a.assume = assume(a);
  if (!evaluated(a, f, c)) return null;
  f.checks = new Set();
  for (const i of c.ssa.instrs) {
    if (!f.reach[i.b.id]) continue;
    // calls left to the runtime are marked in it
    a.now = f.nodes[i.id];
    if (loads(i) || i.op === 'bin' || i.op === 'refine' || i.op === 'tdz') {
      const raw = a.eval(f, i);
      if (raw instanceof AV && join(f.vals[i.id], raw) !== f.vals[i.id]) f.checks.add(i);
    }
    if (early.has(i)) f.vals[i.id] = c.vals[i.id];
    if (/^([gs]et(prop|elem)|callm)$/.test(i.op) || early.has(i)) {
      const v = f.vals[i.a[0].id];
      if (a.recv(v, i, /elem/.test(i.op) ? f.vals[i.a[1].id] : undefined) !== v) f.checks.add(i);
    }
    if (i.op === 'toprim') { const v = f.vals[i.a[0].id]; if (v.f && v.o.length) f.checks.add(i); }
  }
  // lengths alone don't make up for the size of another version
  if ([ ...f.checks ].every(i => counts(c, i, c.vals[i.id]) && !wantsNumber(c, i, c.vals[i.id]))) return null;
  // only worth its size in loops
  if (f.large && ![ ...f.checks ].some(i => inLoop(c.ssa).has(i.b) || f.vals[i.id].f === S)) return null;
  return f.checks.size ? f : null;
};
