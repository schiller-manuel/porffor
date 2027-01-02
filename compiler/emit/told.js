// where undefined has to be told from NaN. what only calculates takes both for the same, and a NaN made of undefined looks like it
import { U, N, T, F, O, NUM, NAN, NZ, NIL, BOT, isTyped, buffers } from '../analyze/value.js';

const either = v => (v.f & U) !== 0 && (v.f & NAN) !== 0;
const plain = v => !v.o.length && !(v.f & ~(U | N | T | F | NUM | NZ));
const objects = v => v.o.length > 0 || (v.f & O) !== 0;
const typed = v => !(v.f & ~NIL) && v.o.length > 0 && v.o.every(isTyped);
const functions = v => !v.f && v.o.length > 0 && v.o.every(x => x.kind === 'func' && x.fn);
const PASSES = new Set([ 'phi', 'refine', 'tdz', 'br', 'un', 'getvar', 'setvar', 'setmem', 'closure', 'newenv', 'copyenv', 'room', 'iterstep', 'itervalue', 'iternext', 'iterclose' ]);
const CALCULATES = /^([-*/%&|^]|\*\*|<<|>>>?|[<>]=?)$/;
const NUMERIC = /^(Math\..*|(Number\.)?isFinite|isNaN|Number(\.is(Safe)?Integer)?)$/;

// what conv has to know of a slot
export const told = s => s?.told ? s.av : null;

export const tellUndefined = a => {
  const clones = [ ...a.clones.values() ], work = [], reads = new Map();
  for (const c of clones) { c.told = new Uint8Array(c.ssa.instrs.length); c.asks = new Uint8Array(c.ssa.instrs.length); }
  for (const s of a.slots) {
    s.told = false;
    if (s.av.f & NAN) for (const r of s.readers) if (reads.has(r)) reads.get(r).push(s); else reads.set(r, [ s ]);
  }
  // what i takes and reads
  const asks = (c, i) => {
    if (c.asks?.[i.id] !== 0) return;
    c.asks[i.id] = 1;
    work.push({ c, i });
  };
  const value = (c, i) => {
    if (c.told[i.id] || !either(c.vals[i.id] ?? BOT)) return;
    c.told[i.id] = 1;
    asks(c, i);
  };
  const slot = s => {
    if (s.told) return;
    s.told = true;
    if (!(s.av.f & NAN)) return;
    if (s.part) slot(s.part);
    for (const w of s.writers ?? []) asks(w.c, w.i);
  };
  // functions whose parameters are known, natives that calculate or only move values
  const known = (c, i, f, thisv, args) => {
    if (either(thisv)) return false;
    const { native } = f.o[0] ?? {};
    if (!native || f.f || f.o.length > 1) return functions(f);
    if (NUMERIC.test(native)) return args.every(plain);
    if (/^Array\.prototype\.(push|pop|shift)$/.test(native)) return typed(thisv);
    if (native === 'Function.prototype.call') return known(c, i, thisv, args[0] ?? BOT, args.slice(1));
    return a.library(c, i, native, thisv, args) !== null;
  };
  // whether i does the same with both, but for what it gives and writes. it can still ask for some of its operands
  const same = (c, i, vals) => {
    const n = c.nodes[i.id], name = i.op === 'rt' ? i.x.name : i.op, ask = (...list) => { for (const k of list) value(c, i.a[k]); return true; };
    if (n?.outside) return false;
    if (PASSES.has(name)) return true;
    switch (name) {
      case 'toprim': return !objects(vals[0]);
      case 'bin': {
        const [ x, y ] = vals, differs = (x, y) => either(x) && y.f & NIL || objects(x) && y.f & ~NIL;
        if (CALCULATES.test(i.x) || i.x === '+' && plain(x) && plain(y)) return true;
        if (i.x === '==' || i.x === '!=') return !differs(x, y) && !differs(y, x);
        return i.x !== '+' && !(x.f & y.f & U) || ask(0, 1);
      }
      case 'getprop': case 'typeof': case 'instanceof': case 'coercible': case 'isobject': case 'own': return ask(0);
      case 'getiter': return ask(...i.a.keys());
      case 'getelem': return ask(0, 1);
      case 'setprop': case 'defprop': case 'push': return typed(vals[0]);
      case 'setelem': return (typed(vals[0]) || buffers(vals[0]) !== null) && ask(1);
      case 'ret': return !(c.generic || c.cls?.loose || c.fn.async || c.fn.generator) || ask(0);
      case 'array': case 'object': case 'restargs': return typed(c.vals[i.id]);
      case 'arguments': return !c.all || typed(c.vals[i.id]);
      case 'call': return known(c, i, vals[0], vals[1], vals.slice(2));
      case 'callm': return !(vals[0].f & ~NIL) && a.methods(c, vals[0], i.x.key).every(([ thisv, f ]) => known(c, i, f, thisv, vals.slice(1)));
      case 'new': case 'super': return functions(vals[0]);
    }
    return !i.a.length;
  };
  // throw asks for what it throws, nothing else throws what it takes
  for (const s of [ a.thrown, a.idle, ...clones.flatMap(c => [ c.thrown, ...c.caught?.values() ?? [] ]) ]) s.told = true;
  for (const c of clones) for (const i of c.ssa.instrs) {
    if (c.reach[i.b.id] && !same(c, i, i.a.map(x => c.vals[x.id] ?? BOT))) asks(c, i);
  }
  while (work.length) {
    const { c, i } = work.pop();
    for (const x of i.a) value(c, x);
    for (const s of reads.get(c.nodes[i.id]) ?? []) slot(s);
  }
  for (const c of clones) c.asks = null;
};
