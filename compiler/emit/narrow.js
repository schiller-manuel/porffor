// a fast version knows that values are integers where the general one has doubles. small functions it calls get a version for
// those, so they aren't converted on the way
import { AV, I, MAX_INT, BOT, isBot, join } from '../analyze/value.js';
import { narrow } from '../analyze/specialize.js';
import { slotRep } from './layout.js';

// instructions of functions that get some, and how many one gets
const SMALL = 60, MOST = 2;
const INTS = [ [ -(2 ** 31), 2 ** 31 - 1 ], [ -(2 ** 31), 2 ** 32 - 1 ], [ -MAX_INT, MAX_INT ] ];

export default Emitter => {
  const E = Emitter.prototype, whole = rep => rep === 'i32' || rep === 'i64';
  const suits = t => !t.generic && !t.lent && !t.fn.hasTry && !t.fn.async && !t.fn.generator && !t.fn.usesArguments && t.fn.rest === null && t.ssa.instrs.length <= SMALL &&
    t.ssa.blocks.every(b => b.preds.every(p => p.id < b.id));

  // the version of t for these arguments
  E.narrowed = function (t, args) {
    if (this.main || !(t.narrowed ??= suits(t) && new Map())) return t;
    const kinds = t.args.map((s, n) => {
      const x = args[n];
      if (!x || !whole(x.rep) || isBot(s.av) || this.layout.isConst(s.av) || whole(slotRep(s.av, !!s.nz))) return -1;
      return INTS.findIndex(([ lo, hi ]) => x.av.lo >= lo && x.av.hi <= hi);
    });
    if (kinds.every(k => k < 0)) return t;
    const all = t.narrowed, name = kinds.map(k => k < 0 ? '' : k).join('_');
    if (all.has(name)) return all.get(name) ?? t;
    if (all.size >= MOST) return [ ...all.values() ].find(c => c?.kinds.every((k, n) => k < 0 || kinds[n] >= 0 && kinds[n] <= k)) ?? t;
    const slot = (s, av) => Object.assign(Object.create(Object.getPrototypeOf(s)), s, { av });
    const c = narrow(this.a, t, t.args.map((s, n) => kinds[n] < 0 ? s : slot(s, new AV(I, Math.max(INTS[kinds[n]][0], s.av.lo), Math.min(INTS[kinds[n]][1], s.av.hi)))));
    all.set(name, c);
    if (!c) return t;
    c.kinds = kinds;
    c.suffix = '_i' + name;
    const gives = c.ssa.instrs.reduce((r, i) => i.op === 'ret' && c.reach[i.b.id] ? join(r, c.vals[i.a[0].id]) : r, BOT);
    const rep = av => slotRep(av, !!c.ret.nz);
    if (/^[if]/.test(rep(gives)) && rep(gives) !== rep(c.ret.av)) c.ret = slot(c.ret, gives);
    return c;
  };
};
