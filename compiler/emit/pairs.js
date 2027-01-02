// o[k] = (o[k] || 0) + 1, if (!(k in o)) o[k] = []: a key nobody knows, looked up more than once. This only finds the places
// where the runtime can use it, so what may be the same is enough and anything can happen in between:
// - in the same object: it keeps where the first look-up ended and asks whether that is still right (see porf_key_keep)
// - in several: a text like '12' is the same key as 12, which needs no search for what it is (see porf_key_once)
import { AV, NUM, NZ, S, NUMBER, constOf, isTyped, join } from '../analyze/value.js';
import { origin } from './fallback.js';

const READS = /^(?:getvar|getmem|getprop|getelem|un|bin|toprim)$/;
// object and key
const asked = i => {
  switch (i.op) {
    case 'getelem': case 'setelem': case 'delete': return [ i.a[0], i.a[1] ];
    case 'in': return [ i.a[1], i.a[0] ];
    case 'callm':
      if (i.x.key === 'hasOwnProperty') return i.a.length === 2 ? [ i.a[0], i.a[1] ] : null;
      return (i.x.key === 'hasOwn' || i.x.key === 'call') && i.a.length === 3 ? [ i.a[1], i.a[2] ] : null;
  }
  return null;
};
const isText = av => av.f === S && !av.o.length;

export default B => {
  B.findPairs = function () {
    this.pairs = this.keyed = null;
    const { ssa } = this.c;
    if (!ssa.ops.has('getelem') && !ssa.ops.has('in') && !ssa.ops.has('callm')) return;
    const known = av => !(av instanceof AV) || !av.f && av.o.every(x => x.kind === 'array' || isTyped(x));
    // what is most likely the same value
    const nameOf = (x, depth = 3) => {
      const av = this.av(x), k = av instanceof AV ? constOf(av) : null;
      if (k) return typeof k.v === 'string' ? JSON.stringify(k.v) : typeof k.v === 'symbol' ? 'v' + x.id : String(k.v);
      x = origin(x);
      return depth && READS.test(x.op) ? `${x.op} ${x.x?.id ?? x.x}(${x.a.map(y => nameOf(y, depth - 1)).join()})` : 'v' + x.id;
    };
    // begins with something else than a digit, like 'x' + n
    const isName = x => {
      const { s } = this.av(x);
      if (s) return s.every(x => /^\D/.test(x));
      x = origin(x);
      return x.op === 'bin' && x.x === '+' && this.av(x.a[0]).f === S && isName(x.a[0]);
    };
    const groups = new Map(), keys = new Map(), objects = new Map();
    const add = (to, name, i) => { if (to.has(name)) to.get(name).push(i); else to.set(name, [ i ]); };
    for (const b of ssa.blocks) if (this.v.reach[b.id]) for (const i of b.ins) {
      const at = asked(i);
      if (!at || known(this.av(at[0])) || !this.used.has(i) || this.isConst(i) && !this.effect(i)) continue;
      const k = this.av(at[1]);
      if (!(k instanceof AV) || constOf(k) || !(k.f & ~(NUM | NZ)) && !k.o.length) continue;
      objects.set(i, nameOf(at[0]));
      add(groups, `${objects.get(i)} ${nameOf(at[1])}`, i);
      if (k.f & S && !isName(at[1])) add(keys, origin(at[1]), i);
    }
    // the first of them that runs before the nth does
    const before = (l, n, is) => l.slice(0, n).find(x => is(x) && this.dominates(x.b, l[n].b));
    for (const l of groups.values()) l.forEach((i, n) => {
      const first = before(l, n, x => x.op !== 'setelem' && x.op !== 'delete');
      if (!first) return;
      this.pairs ??= new Map();
      if (!this.pairs.has(first)) this.pairs.set(first, '_keep');
      this.pairs.set(i, '_kept');
    });
    for (const [ x, l ] of keys) {
      const after = new Map(l.map((i, n) => [ i, before(l, n, () => true) ]));
      for (const i of l) {
        if (after.get(i) || !l.some(y => after.get(y) === i && objects.get(y) !== objects.get(i))) continue;
        const first = { name: `kn${x.id}`, key: asked(i)[1], first: null, early: isText(this.av(asked(i)[1])) };
        (this.keyed ??= new Map()).set(i, first);
        for (const y of l) if (after.get(y) === i) this.keyed.set(y, { ...first, key: asked(y)[1], first });
      }
    }
  };
  // the version of a look-up the instruction being written takes
  B.paired = function (how) {
    const as = this.pairs?.get(this.at);
    return !as ? '' : how === 'get' ? as : how === 'set' ? '_kept' : '_keep';
  };
  // before the first access. what isn't a text most of the time is only turned into one where the runtime is asked
  B.startKey = function (i) {
    const at = this.keyed?.get(i);
    if (!at || at.first) return;
    (this.moreVars ??= new Map()).set(at.name, 'u64');
    this.line(`${at.name} = ${at.early ? `porf_text_once(${this.as(at.key, 'box')})` : 0};`);
  };
  // the key of the instruction being written as the runtime takes it. 0 where a function is entered behind the first access
  B.keyOnce = function (k) {
    const at = this.keyed?.get(this.at);
    if (!at || k.i !== at.key) return k;
    const code = this.em.conv(k, 'box'), as = code => ({ ...k, av: join(k.av, NUMBER), rep: 'box', code });
    if (!at.first) return as(at.early ? at.name : `(${at.name} = porf_key_once(${code}))`);
    (this.moreVars ??= new Map()).set(at.name, 'u64');
    const { fn } = this.c;
    return as(at.first.early && !this.entries && !this.cuts?.size && !fn.generator && !fn.async ? at.name : `(${at.name} ? ${at.name} : ${code})`);
  };
};
