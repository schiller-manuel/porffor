// m.set(k, (m.get(k) || 0) + 1), if (!s.has(k)) s.add(k): the entry one call on a map or set finds is still the one of
// that key for the next. kept as 0 when unknown, 1 when there's none, otherwise 2 more than its number
import { AV, ARGS, NIL, NUM, NZ, O, buffers, constOf, isTyped, keeps, withFlags } from '../analyze/value.js';
import { origin } from './fallback.js';

const CALLS = /^(get|has|set|add|delete|clear)$/, KINDS = /^(Map|Set)$/;
const typed = av => av instanceof AV && !(av.f & ~NIL) && av.o.length > 0 && av.o.every(isTyped), number = av => !(av.f & ~(NUM | NZ)) && !av.o.length;
const primitive = av => av instanceof AV && !(av.f & (O | ARGS)) && !av.o.length, nil = av => primitive(av) && !(av.f & ~NIL);
// what an instruction does to maps. SOME: anything, but only when what it converts is an object
const NOTHING = 0, STORES = 1, SOME = 2, ANYTHING = 3;
const calm = new WeakMap(), codes = new WeakMap();

// whether i can only call this method of the language
export const native = (b, i, av, key, name) => !(av.f & ~NIL) && !i.a.some(x => b.av(x).f & ARGS) && !(b.c.general ?? b.c).nodes[i.id]?.outside && !b.a.leaves(b.v, i, av) &&
  b.a.methods(b.v, withFlags(av, 0), key).every(([ , f ]) => !f.f && f.o.length === 1 && f.o[0].native === name);

export default B => {
  // whether i can only be one of these methods, called on maps or on sets. weak ones lose entries at any time
  const asks = (b, i) => {
    if (i.op !== 'callm' || !CALLS.test(i.x.key) || b.folded.has(i) || i.x.key !== 'clear' && i.a.length < 2) return false;
    const av = b.av(i.a[0]), kind = av.o[0]?.type;
    return KINDS.test(kind) && av.o.every(x => x.kind === 'host' && x.type === kind) && native(b, i, av, i.x.key, `${kind}.prototype.${i.x.key}`);
  };
  // whether a function leaves all maps there are as they are
  const isCalm = (b, x) => {
    if (x.kind !== 'func') return x.kind === 'native' && KINDS.test(x.native);
    let r = calm.get(x);
    if (r !== undefined) return r;
    calm.set(x, false); // for itself
    let all = codes.get(b.a);
    if (!all) {
      codes.set(b.a, all = new Map());
      for (const c of new Set(b.a.clones.values())) { const l = all.get(c.cls); if (l) l.push(c); else all.set(c.cls, [ c ]); }
    }
    const of = all.get(x);
    r = !!of && !x.fn.async && !x.fn.generator && of.every(c => {
      const on = Object.create(b, { c: { value: c }, v: { value: c }, fast: { value: false }, folded: { value: new Set() } });
      return c.ssa.instrs.every(i => !c.reach[i.b.id] || /^(ret|throw|catch|trypush|trypop)$/.test(i.op) || (asks(on, i) ? /^(get|has)$/.test(i.x.key) : does(on, i) < SOME));
    });
    calm.set(x, r);
    return r;
  };
  const does = (b, i) => {
    if (i.op === 'br' || !b.acts(i, true)) return NOTHING;
    const av = n => b.av(i.a[n]);
    switch (i.op) {
      case 'setvar': case 'setmem': case 'defprop': return i.op !== 'defprop' || typed(av(0)) ? STORES : ANYTHING;
      case 'toprim': return b.fast && b.v.checks.has(i) ? NOTHING : b.folded.has(i) || b.folded.has(i.a[0]) ? ANYTHING : SOME;
      case 'un': return primitive(av(0)) ? NOTHING : ANYTHING;
      case 'bin': return primitive(av(0)) && primitive(av(1)) || /^[!=]=$/.test(i.x) && (nil(av(0)) || nil(av(1))) ? NOTHING : ANYTHING;
      case 'setprop': return typed(av(0)) && !b.accessible(av(0), i.x) ? STORES : ANYTHING;
      case 'setelem': return number(av(1)) && (buffers(av(0)) ? keeps(buffers(av(0)), av(2)) : typed(av(0))) ? STORES : ANYTHING;
      case 'call': case 'new': {
        const f = av(0);
        return !(f.f & ~NIL) && f.o.length && f.o.every(x => (x.kind === 'func' || i.op === 'new' && i.a.length === 1) && isCalm(b, x)) ? STORES : ANYTHING;
      }
      case 'callm': {
        const o = av(0);
        if (o.f & ~NIL || !o.o.length || b.accessible(o, i.x.key) || i.a.some(x => b.av(x).f & ARGS)) return ANYTHING;
        if (i.x.key === 'push' && o.o.every(x => x.kind === 'array')) return native(b, i, o, 'push', 'Array.prototype.push') ? STORES : ANYTHING;
        return typed(o) && b.a.methods(b.v, withFlags(o, 0), i.x.key).every(([ , f ]) => !f.f && f.o.length && f.o.every(x => x.kind === 'func' && isCalm(b, x))) ? STORES : ANYTHING;
      }
    }
    return ANYTHING;
  };

  // whether the method i calls on lists or host objects can only be that one
  B.onlyNative = function (i, key, name) { return native(this, i, this.av(i.a[0]), key, name); };
  B.findSpots = function () {
    this.spots = this.unsure = null;
    const { ssa } = this.c, calls = new Map();
    if (!ssa.ops.has('callm')) return;
    for (const i of ssa.instrs) if (this.v.reach[i.b.id] && asks(this, i)) calls.set(i, { name: null, from: null, shaken: false, told: false, written: false });
    if (calls.size < 2) return;
    // values of one name are the same: what's read from a place again before anything changes an object or variable
    const names = new Map(), values = new Map(), ends = [], shaken = new Map();
    let count = 0;
    const nameOf = x => {
      const k = constOf(this.av(x));
      if (k) return typeof k.v === 'string' ? JSON.stringify(k.v) : typeof k.v === 'bigint' ? k.v + 'n' : String(k.v);
      x = origin(x);
      return values.get(x) ?? 'v' + x.id;
    };
    const place = (i, now) => {
      if (i.op === 'getvar' || i.op === 'getmem') return `${i.op}${i.x.id} ${i.a[0]?.id ?? ''}@${now}`;
      if (i.op === 'getprop' && typed(this.av(i.a[0]))) return `${nameOf(i.a[0])}.${i.x}@${now}`;
      return i.op === 'getelem' && typed(this.av(i.a[0])) && number(this.av(i.a[1])) ? `${nameOf(i.a[0])}[${nameOf(i.a[1])}]@${now}` : null;
    };
    for (const b of ssa.blocks) if (this.v.reach[b.id]) {
      const from = b.preds.filter((p, k) => this.v.edges[b.first + k]).map(p => ends[p.id]), all = from.length > 0 && !from.includes(undefined);
      let now = all && from.every(x => x.now === from[0].now) ? from[0].now : ++count;
      const known = new Map();
      if (all) for (const s of from[0].known.keys()) if (from.every(x => x.known.has(s))) {
        const l = from.map(x => x.known.get(s));
        known.set(s, { calls: new Set(l.flatMap(x => [ ...x.calls ])), shaken: l.some(x => x.shaken) });
      }
      for (const i of b.ins) {
        const at = place(i, now), call = calls.get(i);
        if (at) values.set(i, at);
        if (call) {
          const { key } = i.x, s = key === 'clear' ? null : `${nameOf(i.a[0])} ${nameOf(i.a[1])}`;
          // another one with the same map, or the same key under another name
          if (key !== 'get' && key !== 'has') for (const [ t, l ] of known) if (t !== s && [ ...l.calls ].some(x => this.av(x.a[0]).o.some(o => this.av(i.a[0]).o.includes(o)))) known.delete(t);
          if (!s) continue;
          if (!names.has(s)) names.set(s, 'mi' + names.size);
          const l = known.get(s);
          call.name = names.get(s);
          if (l) { call.from = l.calls; call.shaken = l.shaken; }
          known.set(s, { calls: new Set([ i ]), shaken: false });
          continue;
        }
        const to = does(this, i);
        if (to === NOTHING) continue;
        now = ++count;
        if (to === ANYTHING) known.clear();
        if (to !== SOME || !known.size) continue;
        shaken.set(i, [ ...known.keys() ].map(s => names.get(s)));
        for (const [ s, l ] of known) known.set(s, { ...l, shaken: true });
      }
      ends[b.id] = { now, known };
    }
    for (const { from } of calls.values()) for (const x of from ?? []) calls.get(x).told = true;
    this.spots = calls;
    this.unsure = shaken;
  };
  // where the number of the entry is kept, null when only this call wants it. had: calls before this one found it,
  // sure: on every way here
  B.spotOf = function (i) {
    const call = this.spots?.get(i);
    if (!call?.name) return null;
    const had = !!call.from && [ ...call.from ].every(x => this.spots.get(x).written);
    call.written = true;
    if (!had && !call.told) return null;
    (this.moreVars ??= new Map()).set(call.name, 'u32');
    return { at: call.name, had, sure: !call.shaken && !this.entries && !this.cuts?.size, told: call.told };
  };
  // a method of an object that i turns into a primitive can change the maps
  B.shakes = function (i) {
    const l = this.unsure?.get(i)?.filter(x => this.moreVars?.has(x)), v = l?.length ? this.val(i.a[0]) : null;
    if (v && (v.rep === 'ref' || v.rep === 'box')) this.line(`if (UNLIKELY(${v.rep === 'ref' ? `${v.code} > 1` : `ISOBJECT(${v.code})`})) ${l.join(' = ')} = 0;`);
  };
};
