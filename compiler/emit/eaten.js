// a variable that functions share or a field whose text is eaten from the front, as in this.src = this.src.slice(n), holds where the rest
// of it is, see slices.js. what needs a text of its own makes it one, which is what stays there
import { NIL, S, isTyped } from '../analyze/value.js';
import { CUTS, only, passes } from './slices.js';

const PARTS = `
struct MAY_ALIAS Any_slice { slice v; };
// what was read there as a text of its own
static NOINLINE u64 part_own(slice v, u32 o, u32 off) {
  const u64 s = slice_new(v);
  const slice now = M(Any_slice, o, off);
  if (now.s == v.s && now.at == v.at && now.n == v.n) {
    M(Any_slice, o, off) = (slice){ s, 0, v.n };
    if (o >= porf_heap_base) WB(o, off);
  }
  return s;
}
static inline __attribute__((always_inline)) u64 part_of(slice v, u32 o, u32 off) { return LIKELY(v.n == SLEN(v.s)) ? v.s : part_own(v, o, off); }
#define part_text(T, o, off) part_of(M(T, o, off), o, off)
// a small rest doesn't keep a large text
static inline __attribute__((always_inline)) slice part_kept(slice v) { return LIKELY(SLEN(v.s) <= 1024 || v.n >= SLEN(v.s) >> 4) ? v : slice_of(slice_new(v)); }`;

const isCut = i => i.op === 'callm' && CUTS.test(i.x.key), isLoad = i => i.op === 'getvar' || i.op === 'getprop';
// what a load reads, what is written to
const slotsOf = (a, layout, o, i) => i.op === 'getvar' || i.op === 'setvar' ? [ a.varSlot(o, i.x) ] :
  o.o.filter(x => isTyped(x) && x.kind === 'object').map(x => i.op === 'getprop' ? layout.holder(x, i.x) : a.field(x, i.x)).filter(Boolean);
// s = s + x, which grows in place
const grows = s => [ ...s.writers ?? [] ].some(({ i }) => {
  if (i.op !== 'setvar' && i.op !== 'setprop') return false;
  let [ , x ] = i.a, sum = false;
  while (x.op === 'refine' || x.op === 'toprim' || x.op === 'tdz' || x.op === 'bin' && x.x === '+') { sum ||= x.op === 'bin'; [ x ] = x.a; }
  return sum && isLoad(x) && x.x === i.x;
});

// those a part of what they hold goes back to. only possible while the analysis knows who writes what
export const findEaten = (a, layout) => {
  const found = new Set(), of = s => s.group ? layout.group(s) : s;
  for (const c of new Set(a.clones.values())) {
    if (c.dropped || !c.ssa.ops.has('callm')) continue;
    for (const i of c.ssa.instrs) {
      if (!isCut(i) || i.x.key.startsWith('trim') || !c.reach[i.b.id]) continue;
      // what it cuts, and where that's from
      const back = new Set([ i.a[0] ]), from = new Set();
      for (const x of back) {
        if (x.op === 'phi') x.a.forEach((y, n) => { if (c.edges[x.b.first + n]) back.add(y); });
          else if (passes(x) || isCut(x)) back.add(x.a[0]);
          else if (isLoad(x)) for (const s of slotsOf(a, layout, c.vals[x.a[0].id], x)) from.add(of(s));
      }
      // a variable of the function itself that's also written there
      const again = back.has(i), on = new Set(from.size || again ? [ i ] : []);
      for (const x of on) for (const u of x.uses) {
        if (!c.reach[u.b.id]) continue;
        const to = s => { if (s && (from.has(of(s)) || again && back.has(x))) found.add(of(s)); };
        if (passes(u) ? u.op !== 'refine' || u.a[0] === x : isCut(u) && u.a[0] === x) on.add(u);
          else if ((u.op === 'setvar' || u.op === 'setprop') && u.a[1] === x) slotsOf(a, layout, c.vals[u.a[0].id], u).forEach(to);
          else if (u.op === 'object') {
            const [ o ] = c.vals[u.id].o;
            if (isTyped(o)) u.x.keys.forEach((k, n) => { if (u.a[n] === x) to(a.field(o, k)); });
          }
      }
    }
  }
  const eaten = new Set();
  for (const x of found) {
    const slots = x.slots ?? [ x ];
    if (!only(x.av, S) || layout.isConst(x.av) || !slots.every(s => s.env || s.cls?.kind === 'object' && s.exists && s.stored && !s.absent && !s.accessor) || slots.some(grows)) continue;
    const g = layout.group(slots[0]);
    g.rep = 'slice';
    eaten.add(g);
  }
  return eaten.size ? eaten : null;
};

const holds = (layout, s) => layout.eaten !== null && !!s?.group && layout.eaten.has(layout.group(s));
// i can give a part of a text
export const readsPart = (a, layout, vals, i) => layout.eaten !== null && isLoad(i) && slotsOf(a, layout, vals[i.a[0].id], i).some(s => holds(layout, s));

export default (B, E) => {
  B.holdsPart = function (i) { return readsPart(this.a, this.layout, this.v.vals, i); };
  // x stays a part where i writes it to
  B.keepsPart = function (i, x) {
    const { a, layout } = this;
    if (!layout.eaten) return false;
    if (i.op === 'object') {
      const [ c ] = this.av(i).o;
      return isTyped(c) && i.x.keys.every((k, n) => i.a[n] !== x || holds(layout, a.field(c, k)));
    }
    const o = this.av(i.a[0]);
    if (i.a[0] === x || i.op !== 'setvar' && (o.f & ~NIL || !o.o.length || !o.o.every(c => isTyped(c) && c.kind === 'object'))) return false;
    return slotsOf(a, layout, o, i).every(s => holds(layout, s));
  };
  // to be made before the object it gets into, which has to be new for the others
  B.kept = function (f, v) {
    return v.slice && f.stored && holds(this.layout, f) ? { ...v, slice: this.temp('const slice', `part_kept(${v.slice})`), kept: true } : v;
  };
  // where a load found x, if it has an address
  B.placeOf = function (x) {
    while (x.op === 'refine') [ x ] = x.a;
    if (!this.holdsPart(x)) return null;
    if (x.op === 'getvar') { const { obj, slot } = this.variable(x.a[0], x.x); return `${obj}, ${slot.off}`; }
    const { o } = this.av(x.a[0]), { rep, code } = this.val(x.a[0]), all = o.map(c => isTyped(c) && c.kind === 'object' ? c.fields.get(x.x) : null), g = all[0] && this.layout.group(all[0]);
    return rep === 'ref' && !code.startsWith('LOCAL(') && all.every(f => f?.exists && holds(this.layout, f) && this.layout.group(f) === g) ? `${code}, ${g.off}` : null;
  };
  // reading all of it can make texts
  B.makesTexts = function (av) { return this.layout.eaten !== null && av.o.some(c => isTyped(c) && this.layout.fieldsOf(c).some(f => holds(this.layout, f))); };
  E.withParts = function () {
    this.withSlices('');
    this.extra.push({ text: PARTS });
  };
  // a local object has no address
  E.partText = function (load) { return load.includes(', LOCAL(') ? `slice_text(${load})` : 'part_text' + load.slice(1); };
};
