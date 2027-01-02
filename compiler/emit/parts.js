// a function that only looks at a part of a text is told where it is instead of getting a text of its own, see slices.js
import { S, O } from '../analyze/value.js';
import { CUTS, only, passes } from './slices.js';
import { readsPart } from './eaten.js';

// where the arguments of a call start
const FIRST = { __proto__: null, call: 2, callm: 1, new: 1 };

// the parameters parts of texts can get to with where from, and what each call that does so gives a value to.
// only possible while the analysis knows who writes what
export const findGiven = (a, layout) => {
  const versions = [ ...new Set(a.clones.values()) ].filter(c => !c.dropped), slots = new Map(), takers = new Map(), fed = new Set();
  for (const c of versions) if (!c.generic && !c.fn.usesArguments) c.args.forEach((slot, k) => {
    if (k >= (c.fn.rest ?? Infinity) || !only(slot.av, S) || layout.isConst(slot.av)) return;
    const from = [ ...slot.writers ?? [] ].map(n => ({ n, c: n.c, x: n.i.a[FIRST[n.i.op] + k] })).filter(({ n, c, x }) => x && !c.dropped && c.reach[n.i.b.id]);
    if (from.length) slots.set(slot, { c, k, from });
  });
  const isPart = (c, x, seen) => {
    if (seen.has(x)) return false;
    seen.add(x);
    if (x.op === 'phi') return x.a.some((y, n) => c.edges[x.b.first + n] && isPart(c, y, seen));
    if (passes(x)) return isPart(c, x.a[0], seen);
    return x.op === 'param' ? fed.has(c.args[x.x]) : x.op === 'callm' ? CUTS.test(x.x.key) : x.op === 'getelem' ? c.vals[x.a[0].id].o.some(o => o.match) : x.op === 'getprop' && !!c.vals[x.a[0].id].o?.some(o => o.names) || readsPart(a, layout, c.vals, x);
  };
  for (let n = -1; n !== fed.size;) {
    n = fed.size;
    for (const [ slot, { from } ] of slots) if (!fed.has(slot) && from.some(({ c, x }) => isPart(c, x, new Set()))) fed.add(slot);
  }
  if (!fed.size) return null;
  const known = f => !(f.f & O) && f.o.every(x => x.kind === 'func') && !a.callsAny(f);
  for (const [ slot, l ] of slots) {
    if (!fed.has(slot)) { slots.delete(slot); continue; }
    l.from = l.from.filter(({ n: { c, i }, n }) => {
      const f = c.vals[i.a[0].id];
      if (!takers.has(n)) takers.set(n, (i.op === 'callm' ? a.methods(c, f, i.x.key).every(([ , f ]) => known(f)) : known(f)) ? [] : null);
      return takers.get(n) !== null;
    });
  }
  for (const c of versions) c.args.forEach((slot, k) => {
    for (const n of slot.writers ?? []) { const l = takers.get(n); if (l) (l[k] ??= []).push(slot); }
  });
  return { slots, takers };
};

// which of them get it that way: when it's a part in a function that gives it. true: something there can need a text
export const decideGiven = (em, bodyOf) => {
  const { given } = em.layout, bodies = new Map();
  if (!given) return;
  const cuts = em.cuts = new Map([ ...given.slots.keys() ].map(x => [ x, false ]));
  const sliced = (c, x) => {
    if (!bodies.has(c)) bodies.set(c, bodyOf(c));
    return bodies.get(c).sliced(x);
  };
  for (let more = true; more;) {
    more = false;
    for (const b of bodies.values()) { b.slices.clear(); b.hits.clear(); }
    const fed = new Set();
    for (let n = -1; n !== fed.size;) {
      n = fed.size;
      for (const slot of cuts.keys()) if (!fed.has(slot) && given.slots.get(slot).from.some(({ c, x }) =>
        [ ...sliced(c, x)?.all ?? [] ].some(y => y.op === 'param' ? fed.has(c.args[y.x]) : !passes(y)))) fed.add(slot);
    }
    for (const [ slot, made ] of cuts) {
      const { c, k } = given.slots.get(slot);
      const l = fed.has(slot) ? c.ssa.instrs.filter(i => i.op === 'param' && +i.x === k && c.reach[i.b.id]).map(i => sliced(c, i) ?? !bodies.get(c).used.has(i)) : [ false ];
      if (!l.every(x => x)) { cuts.delete(slot); more = true; } else if (!made && l.some(x => x.made)) { cuts.set(slot, true); more = true; }
    }
  }
  if (!cuts.size) em.cuts = null;
};

export default B => {
  // a call gives x on as a part. 'maybe': something there can need a text
  B.givesPart = function (i, x) {
    const { cuts, layout } = this.em, l = cuts && layout.given.takers.get((this.c.general ?? this.c).nodes[i.id]);
    if (!l || this.isGeneral(i)) return false;
    let r = true;
    for (let n = 0; n < i.a.length; n++) if (i.a[n] === x) {
      const slots = l[n - FIRST[i.op]];
      if (!slots?.every(s => cuts.has(s))) return false;
      if (slots.some(s => cuts.get(s))) r = 'maybe';
    }
    return r;
  };
};
