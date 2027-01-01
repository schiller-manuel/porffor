// Loops over values nobody knows, like what JSON.parse gives, are written once more. That copy only goes on while everything
// is plain: lists without holes, objects that have the property themselves, numbers where numbers are asked for. Nothing in it
// can run other code, so lengths, elements and numbers stay in registers, and what is the same in all rounds is read once
// before them. What isn't plain goes on at the same place in the general copy, which tries again with one of the next rounds,
// later each time that didn't help
import { AV, ARGS, NUM, NZ, O, S, TDZ, BOOLEAN, NUMBER, LENGTH, constOf, isPrivate, isSymbolName, isTyped, join, withFlags } from '../analyze/value.js';
import { TYPES } from '../types.js';
import { hashOf } from './general.js';
import { boxBits, hex } from './heap.js';
import { emitNative } from './natives.js';

const ARRAY_B = hex(boxBits(TYPES.array));
// instructions in the outermost loop
const MOST = 400;
// rounds that are worth what is done before a try
const HELPED = 3;
const LISTS = `// length and elements of a list, no elements when it isn't one or something else is asked of it
#define PLAIN_LIST(n, q, b, also) { const u64 b_ = (b); n = 0; q = 0; if ((b_ >> 43) == (${ARRAY_B} >> 43)) { const u32 a_ = (u32)b_, l_ = (u32)PORF_ARR_LEN(a_); if (l_ <= (u32)PORF_ARR_CAP(a_) also) { n = l_; q = P(PORF_ARR_ENT(a_), 0); } } }
#define PLAIN_OPEN && PORF_ARR_UNDERLYING(a_) == 0`;
const NUMBERS = `// only the zeros, the least numbers and what isn't a number need a second look: their squares aren't above 0. asking for less
// and for more than 0 would be two jumps, which nobody can guess when signs are mixed
#define PLAIN_ODD(d) UNLIKELY(!((d) * (d) > 0))
// zeros don't jump there, C compilers must not see that two questions are asked. b: below JV_PATTERN for numbers
#ifdef __TINYC__
#define PLAIN_ONE(b)
#else
#define PLAIN_ONE(b) __asm__("" : "+r"(b));
#endif
#define PLAIN_LOOK(d, b, leave) { u64 b_ = porf_odd(d); const int z_ = b_ == JV_ZERO_BITS; d = z_ ? 0 : d; b_ = z_ ? 0 : b; PLAIN_ONE(b_) if (UNLIKELY(b_ > JV_PATTERN - 2)) leave }
#define PLAIN_LOOK_NUMBER(d, leave) PLAIN_LOOK(d, b_, leave)
#define PLAIN_NUMBER(d, leave) if (PLAIN_ODD(d)) PLAIN_LOOK_NUMBER(d, leave)
// an entry of a list, where 0 bits are none
#define PLAIN_LOOK_ENTRY(d, leave) PLAIN_LOOK(d, b_ - 1, leave)
#define PLAIN_ENTRY(d, leave) if (PLAIN_ODD(d)) PLAIN_LOOK_ENTRY(d, leave)
// entries are read as bits
typedef double MAY_ALIAS plain_number;
static inline __attribute__((always_inline)) double plain_entry(double d) { if (PLAIN_ODD(d)) { u64 b = BDC(d); if (!b) b = JV_ZERO_BITS; d = DB(b); } return d; }
#define PLAIN_WHOLE(n) ((n) ? (double)(n) : DB(JV_ZERO_BITS))`;

const ROWS = `// finds out where n properties of an object whose word is this are: they are own data at each of these sites. the rest of the
// sites only has to say that too. e: the shape, then the places
static PORF_NOINLINE int plain_learn(u16* e, u32 word, const u32* sites, u32 n, u32 all) {
  for (u32 i = 0; i < all; i++) { const u32 at = ((const u32*)(MEM + sites[i]))[word >> 16 & 15]; if ((word ^ at) < PORF_IC_OWN || porf_ic_index(at) > 65535) return 0; }
  for (u32 i = 0; i < n; i++) e[i + 1] = (u16)((const u32*)(MEM + sites[i]))[word >> 16 & 15];
  e[0] = (u16)(word >> 16);
  return 1;
}`;

const isNumber = av => av instanceof AV && (av.f & NUM) !== 0 && !(av.f & ~(NUM | NZ)) && !av.o.length;
const isIndex = av => av instanceof AV && (av.f & NUM) !== 0 && !(av.f & (O | S)) && !av.o.length;
// unknown keys of what certainly is a list are most likely indexes
const isKey = (av, k) => isIndex(k) || !av.f && av.o.length > 0 && av.o.every(x => x.kind === 'array') && k instanceof AV && (k.f & (NUM | O)) !== 0 && !k.o.length;
// what has a layout is among others as something else by its tag
const isOpen = (av, kind) => av instanceof AV && !(av.f & ARGS) && ((av.f & O) !== 0 || av.o.some(x => x.kind === kind && !isTyped(x)));
const isMath = i => i.op === 'callm' && typeof i.x.key === 'string' && /^(abs|acos|asin|atan2?|cbrt|ceil|clz32|cosh?|exp|floor|fround|hypot|imul|log(2|10)?|max|min|pow|round|sign|sinh?|sqrt|tanh?|trunc)$/.test(i.x.key);
const isCopy = i => /^(toprim|refine|tdz)$/.test(i.op);

export default B => {
  const isOdd = (b, x) => b.odd({ av: b.av(x) });
  // has to be tested before it's a number
  const isLoose = (b, x) => isOdd(b, x) || (b.av(x).f & S) !== 0;
  const maths = (b, i) => isMath(i) && b.onlyNative(i, i.x.key, 'Math.' + i.x.key);
  const maybe = (b, x) => { const av = b.av(x); return isNumber(av) || av instanceof AV && !b.isConst(x) && (av.f & (NUM | O)) !== 0; };
  const sums = (b, i) => i.op === 'bin' && /^([-+*/%&|^<>]|\*\*|<<|>>>?|[<>]=)$/.test(i.x) && i.a.every(x => maybe(b, x));
  const element = (b, i) => /^[gs]etelem$/.test(i.op) && isOdd(b, i.a[0]);
  const property = (b, i) => /^[gs]etprop$/.test(i.op) && isOdd(b, i.a[0]);
  const field = (b, i) => property(b, i) && i.x !== 'length';
  // the loop i belongs to, when that can go over a list
  const walk = (b, i) => {
    const g = i.op !== 'rt' ? null : i.x.name === 'getiter' ? i : /^iter(step|value|close)$/.test(i.x.name) ? i.a[0] : null, from = g?.a[0];
    return g?.x.name === 'getiter' && isOdd(b, from) && isOpen(b.av(from), 'array') && !b.folded.has(g) && !b.folded.has(from) && !b.placed(g) && !b.placed(from) && !b.hitTaken(g) && !b.mixed(g) &&
      !b.link.ownArrayIterator() && !b.a.opens(b.v, g, b.av(from)) && g.uses.some(u => u.x.name === 'iterstep') ? g : null;
  };
  // whether what i gives has to be a number for what comes after. where the program asks for the type itself it expects others too
  const wants = (b, i, depth = 4) => isNumber(b.av(i)) || depth > 0 && i.uses.some(u => b.used.has(u) && (isCopy(u) ? (u.op !== 'refine' || u.x !== 'string' && !isNumber(b.av(u))) && wants(b, u, depth - 1) :
    b.travels.has(u) || sums(b, u) || u.op === 'un' && u.x !== '!' || maths(b, u) || element(b, u) && u.a[1] === i && isKey(b.av(u.a[0]), b.av(i))));
  // whether the program asks for the type of what i gives, or whether it's this one. typeof isn't used itself then
  const asksType = (b, u, name = null) => u.op === 'typeof' && u.uses.some(x => { const is = b.used.has(x) && b.typeTest(x); return is && (!name || is.name === name); });
  const asksForNumber = (b, i) => i.uses.some(u => asksType(b, u, 'number') || u.op === 'refine' && b.used.has(u) && b.rep(u) === 'f64' && isNumber(b.av(u)));
  // whether i is one in the plain copy
  const numeric = (b, i) => {
    while (isCopy(i) && !isNumber(b.av(i))) i = i.a[0];
    return isNumber(b.av(i)) || b.travels.has(i) || sums(b, i) && !/[<>]=?$/.test(i.x) || i.op === 'un' && i.x !== '!' || maths(b, i) ||
      (element(b, i) || property(b, i) || i.op === 'rt' && i.x.name === 'itervalue' && !!walk(b, i)) && wants(b, i);
  };
  // what i needs as numbers
  const numbersOf = (b, i) => sums(b, i) ? i.a : i.op === 'un' && i.x !== '!' || i.op === 'toprim' && isLoose(b, i.a[0]) && wants(b, i) ? [ i.a[0] ] : maths(b, i) ? i.a.slice(1) :
    element(b, i) ? [ i.a[1], ...i.op === 'setelem' && numeric(b, i.a[2]) ? [ i.a[2] ] : [] ] : i.op === 'setprop' && isOdd(b, i.a[0]) && numeric(b, i.a[1]) ? [ i.a[1] ] : [];

  // whether all that's done in the loop with what i gives is to look into it: as a list, as an object
  const only = (b, i, looks) => {
    const uses = i.uses.filter(u => b.used.has(u) || /^set/.test(u.op) || asksType(b, u));
    return uses.length > 0 && uses.every(u => u.a[0] === i && u.a.lastIndexOf(i) === 0 && looks(u)) && b.plain.get(i.b).set.has(uses[0].b);
  };
  const onlyList = (b, i) => only(b, i, u => element(b, u) || walk(b, u) || property(b, u) && u.x === 'length');
  const onlyObject = (b, i) => only(b, i, u => field(b, u));

  // what x stands for, one for all reads that give the same
  const baseOf = (b, x, i) => { const v = b.viewBase(x, i); return b.same.get(v) ?? v; };
  const isFixed = (b, x) => b.isConst(x) && !b.av(x).o.length;
  const nameOf = v => !v.variable ? String(v.id) : v.op === 'this' ? 'this' : `${v.x.id}v${v.a[0].id}`;
  const idOf = (b, x, i) => isFixed(b, x) ? `#${String(constOf(b.av(x))?.v)}` : nameOf(baseOf(b, x, i));
  const placeOf = (b, i) => element(b, i) || i.op === 'rt' ? `${idOf(b, i.a[0], i)}[${idOf(b, i.a[1], i)}]` : property(b, i) && i.x !== 'length' ? `${idOf(b, i.a[0], i)}.${i.x}` : null;

  // what is known about the place i reads or writes. key starts with # when it's the same index each time
  const partsOf = (b, i) => { const list = element(b, i) || i.op === 'rt'; return { list, base: idOf(b, i.a[0], i), key: list ? idOf(b, i.a[1], i) : i.x }; };
  // apart: it's certainly no number
  const readBy = (b, i) => { const number = wants(b, i); return { ...partsOf(b, i), i, number, apart: !number && (onlyList(b, i) || onlyObject(b, i)) }; };
  // whether a write can change what was read there. numbers only take the place of numbers in lists
  const changes = (w, x) => w.list === x.list && (w.list ? !(w.number && x.apart) && !(w.base === x.base && w.key !== x.key && w.key[0] === '#' && x.key[0] === '#') : w.key === x.key);
  const indexOf = (b, x) => { const c = b.isConst(x) ? constOf(b.av(x))?.v : null; return Number.isInteger(c) && c >= 0 && c < 2 ** 31 ? c : null; };

  // 0: not in such a loop, 1: as always, 2: here it gains
  B.plainKind = function (i, set, quiet) {
    if (!this.v.vals[i.id]) return 1;
    const grows = this.c.appends?.get(i);
    if (this.folded.has(i) || grows && !grows.general || this.homes?.has(i)) return 0;
    const av = i.a.length ? this.av(i.a[0]) : null, likely = () => !this.fast || this.a.likely(av, i, element(this, i) ? this.av(i.a[1]) : undefined) === av;
    const other = () => this.hit(i.a[0]) || this.hit(i) || this.char(i) || this.sliced(i) || this.homes?.has(i.a[0]) || !likely();
    switch (i.op) {
      case 'getelem': case 'setelem': if (!isOdd(this, i.a[0])) break; return isOpen(av, 'array') && isKey(av, this.av(i.a[1])) && !other() ? 2 : 0;
      case 'getprop': case 'setprop':
        if (!isOdd(this, i.a[0])) break;
        if (i.x === 'length') return i.op === 'getprop' && isOpen(av, 'array') && !other() ? 2 : 0;
        return typeof i.x === 'string' && !isPrivate(i.x) && !isSymbolName(i.x) && !/^(\d|__proto__$|lastIndex$)/.test(i.x) && hashOf(i.x) !== null && Prefs.ic && isOpen(av, 'object') && !other() ? 2 : 0;
      case 'toprim': if (isOdd(this, i.a[0])) return i.x === 'string' && !wants(this, i) ? 0 : 1; break;
      case 'un': if (i.x !== '!' && isOdd(this, i.a[0])) return 1; break;
      case 'bin': if (sums(this, i)) return 1; break;
      case 'call': if (this.computes(i) !== 'yes') return 0; break;
      case 'callm': if (maths(this, i)) return 1; if (this.bytesMaybe(i)) return 0; break;
      case 'rt': if (walk(this, i)) return i.x.name === 'itervalue' ? 2 : 1; break;
    }
    return quiet(i, set) ? 1 : 0;
  };
  B.plainMakes = function (i) { return !sums(this, i) && i.op !== 'un' && !maths(this, i) && !element(this, i) && !walk(this, i) && this.allocates(i); };
  B.plainLoops = function (quiet) {
    const { ssa, fn } = this.c;
    this.travels = new Set();
    if (!this.loops.size || this.em.main || this.c.steps || ssa.ops.has('trypush') || fn.async || fn.generator || this.inPieces() || ![ 'getelem', 'getprop', 'setelem', 'rt' ].some(x => ssa.ops.has(x))) return [];
    const out = [], taken = [];
    for (const [ h, set ] of [ ...this.loops ].sort((x, y) => y[1].size - x[1].size)) {
      if (!taken.some(x => x.has(h))) {
        let size = 0, gains = false, all = true;
        for (const b of set) {
          size += b.ins.length;
          for (const i of b.ins) if (all) {
            const kind = this.plainKind(i, set, quiet);
            all = kind > 0;
            gains ||= kind === 2;
          }
        }
        if (!all || !gains || size >= MOST) continue;
        taken.push(set);
      }
      out.push([ h, set ]);
    }
    if (out.length) { this.findTravels(out); this.findSteady(out); }
    return out;
  };

  // whether a round of the loop of h always comes by b, as long as the loops in it have rounds
  const always = (body, loops, b, h, set) => {
    for (let last = null;;) {
      let to = h, of = set;
      for (const [ x, s ] of loops) if (x !== last && s.has(b) && s.size < of.size && set.has(x)) { to = x; of = s; }
      if (to.preds.some(p => of.has(p) && !body.dominates(b, p))) return false;
      if (to === h) return true;
      last = b = to;
    }
  };
  // Variables that only get numbers in the plain copy of a loop, and are asked for as one, stay numbers from round to round. What
  // they were before the loop is looked at once, when it starts
  B.findTravels = function (loops) {
    const starts = new Map(loops), around = b => loops.find(([ , set ]) => set.has(b))?.[0], bare = x => { while (isCopy(x)) x = x.a[0]; return x; };
    const ways = p => p.a.map((x, k) => ({ x, from: p.b.preds[k], k })).filter(({ k }) => this.v.edges[p.b.first + k]);
    const all = new Set(this.c.ssa.blocks.flatMap(b => around(b) ? b.phis : []).filter(p => this.used.has(p) && this.rep(p) === 'box' && !this.isConst(p) && !this.homes?.has(p) && !this.hit(p) && !this.char(p) && !this.sliced(p) && !this.c.appends?.has(p)));
    const asked = [ ...all ].filter(p => wants(this, p));
    // whether every round of the loop that starts with h comes by one of blocks, as long as the loops in it have rounds
    const passes = (h, blocks) => {
      for (const [ x, set ] of loops.toReversed()) if (x === h || starts.get(h).has(x)) {
        const seen = new Set(), past = b => blocks.has(b) || seen.has(b) || (seen.add(b), b.succs.every(y => !set.has(y) || y !== x && past(y)));
        if (past(x)) blocks.add(x);
      }
      return blocks.has(h);
    };
    // whether every round of the loop that starts with p asks for it as a number
    const surely = (p, seen) => {
      const blocks = new Set(), asks = (x, depth) => {
        for (const u of x.uses) if (this.used.has(u)) {
          if (isCopy(u)) { if (depth) asks(u, depth - 1); } else if (u.op !== 'phi') { if (numbersOf(this, u).includes(x)) blocks.add(u.b); } else if (this.travels.has(u) && starts.has(u.b) && !seen.includes(u)) {
            const from = ways(u).filter(w => w.x === x).map(w => w.from);
            if (from.length && surely(u, [ ...seen, u ])) for (const b of from) blocks.add(b);
          }
        }
      };
      asks(p, 4);
      return passes(p.b, blocks);
    };
    const fits = p => ways(p).every(({ x, from }) => {
      const av = this.av(x), y = bare(x);
      if (isNumber(av)) return true;
      if (!(av instanceof AV) || this.isConst(x) || !(av.f & (NUM | O))) return false;
      return around(y.b) === around(p.b) && (this.travels.has(y) || numeric(this, x)) || starts.has(p.b) && !starts.get(p.b).has(from) && surely(p, [ p ]);
    });
    while (asked.length) {
      this.travels = new Set(asked.filter(p => all.has(p)));
      for (const p of this.travels) for (const { x } of ways(p)) if (all.has(bare(x))) this.travels.add(bare(x));
      const not = [ ...this.travels ].filter(p => !fits(p));
      if (!not.length) return;
      for (const p of not) all.delete(p);
    }
  };

  // what gives the same in all rounds of a loop. x: something from outside it that i needs as a number
  B.findSteady = function (loops) {
    const { blocks } = this.c.ssa, steady = this.steadies = new Map();
    this.same = new Map();
    for (const [ h, set ] of loops) {
      const around = loops.findLast(([ x, s ]) => x !== h && s.has(h) && steady.has(x)), all = new Set(around && steady.get(around[0]).all), own = [];
      const names = new Map(), before = x => this.isConst(x) || !set.has(x.b) || all.has(x), places = new Map(around && steady.get(around[0]).places);
      let lists = 0;
      for (const b of set) for (const i of b.ins) if (this.v.vals[i.id]) {
        if (i.op === 'setelem' && element(this, i)) lists = Math.max(lists, numeric(this, i.a[2]) ? 1 : 2);
        if (i.op === 'setprop' && property(this, i)) names.set(i.x, names.get(i.x) !== false && numeric(this, i.a[1]));
      }
      const stays = i => {
        if (!this.used.has(i) || this.isConst(i) || /^(x|env)$/.test(this.rep(i)) || this.folded.has(i) || this.homes?.has(i) || this.early.has(i) || this.hit(i) || this.char(i) || this.sliced(i) || this.measured(i)) return false;
        if (i.op === 'getvar') { const v = this.viewBase(i, i); return !!v.variable && this.steady(v, set); }
        if (!i.a.every(before)) return false;
        switch (i.op) {
          // numbers only take the place of numbers
          case 'getelem': return element(this, i) && lists < (wants(this, i) ? 1 : 2);
          case 'getprop': return property(this, i) && !names.has(i.x);
          case 'refine': return true;
          case 'tdz': return !(this.av(i.a[0]).f & TDZ);
          case 'toprim': return !isOdd(this, i.a[0]) || wants(this, i);
          case 'un': return i.x !== '!' && numeric(this, i);
          case 'bin': return sums(this, i);
          case 'callm': return maths(this, i);
        }
        return false;
      };
      const list = { all, own, lists, places, asks: new Map() }, passed = blocks.filter(b => set.has(b) && always(this, loops, b, h, set)).flatMap(b => b.ins.filter(i => this.v.vals[i.id]));
      for (const i of passed) if (!all.has(i)) {
        if (stays(i)) {
          all.add(i); own.push({ i });
          const place = placeOf(this, i);
          if (places.has(place)) this.same.set(i, places.get(place)); else if (place) places.set(place, i);
          continue;
        }
        for (const x of numbersOf(this, i)) if (this.used.has(i) && isOdd(this, x) && before(x) && !this.isConst(x) && !own.some(o => o.x === x)) own.push({ i, x });
      }
      steady.set(h, list);
      // what comes from outside is looked at once for what every round does with it: the highest known index of a list, and where
      // the properties of an object are. those that only get numbers stay numbers
      const most = new Map();
      for (const i of passed) if (/^set/.test(i.op) || this.used.has(i)) {
        if (element(this, i)) {
          const at = indexOf(this, i.a[1]), base = at !== null && !all.has(i) && this.plainBase(i, h, set);
          if (base && !(most.get(base)?.most >= at)) most.set(base, { i, base, most: at });
        } else if (field(this, i)) {
          const base = baseOf(this, i.a[0], i);
          if (all.has(base) || this.steady(base, set)) list.asks.set(base, [ ...list.asks.get(base) ?? [], i ]);
        }
      }
      own.push(...most.values());
      for (const row of list.asks.values()) if (!row.every(x => all.has(x))) own.push({ row, sure: row.filter(x => x.op === 'getprop' && !all.has(x) && wants(this, x) && names.get(x.x)) });
    }
  };
  // what i looks into, when that's the same in all rounds of the loop of h
  B.plainBase = function (i, h, set) {
    const g = /^iter(step|value)$/.test(i.x?.name) ? walk(this, i) : null;
    if (g) return set.has(g.b) ? null : g;
    if (!element(this, i) && !(i.op === 'getprop' && i.x === 'length' && isOdd(this, i.a[0])) || i.op !== 'setelem' && !this.used.has(i)) return null;
    const base = baseOf(this, i.a[0], i);
    return (this.steady(base, set) || this.steadies.get(h).all.has(base)) && (this.isConst(base) || base.variable || this.used.has(base) && !this.hit(base)) ? base : null;
  };
  B.plainView = function ({ base, n, p, open }) {
    this.em.needs(LISTS);
    const box = this.em.conv(this.baseVal(base), 'box');
    return `PLAIN_LIST(${n}, ${p}, ${base.op === 'rt' && base.x.name === 'getiter' ? `${this.iterFor(base).kind} == 1 ? ${box} : 0` : box},${open ? ' PLAIN_OPEN' : ''});`;
  };
  // both copies ask at the same place, only the general one finds out what belongs there
  B.siteFor = function (i) {
    const site = this.sites?.get(i);
    if (site) this.sites.delete(i);
    return site ?? this.link.site(this.f);
  };

  B.labelOf = function (b) { return (this.plainly ? 'Lp' : this.clean ? 'La' : 'Lb') + b.id; };
  B.plainCopy = function (region) {
    const { views, clean, tests, safe, proofs } = this, blocks = this.c.ssa.blocks.filter(b => region.set.has(b)), zones = new Map(), name = region.header.id, outs = new Set();
    // the blocks that come before one since the last start of a round, entries can't have passed them by
    for (const b of blocks) {
      const had = this.plain.get(b).header === b ? [] : b.preds.filter(p => this.v.reach[p.id]).map(p => new Set([ ...zones.get(p) ?? [], p ]));
      zones.set(b, new Set(had.length ? [ ...had[0] ].filter(x => had.every(s => s.has(x))) : []));
    }
    this.liveOut(); this.slow?.liveOut();
    const headers = blocks.filter(b => this.plain.get(b).header === b), rounds = this.roundsOf(region);
    this.views = this.plain; this.clean = region; this.tests = null; this.safe = new Set(); this.proofs = [ ...proofs ];
    // those that are needed at the start of another loop are there as what they are as well
    const travels = new Map(blocks.flatMap(b => b.phis.filter(p => this.travels.has(p)).map(p => [ p, !headers.some(h => h !== b && (this.liveIn[h.id].has(p) || this.handed.has(p) && this.slow.liveIn[h.id].has(p))) ])));
    for (const p of travels.keys()) this.variableOf('double', travelling(p).code);
    this.plainly = { region, views, tests, zones, outs, headers, travels, block: null, leave: null, numbers: new Map(), asked: new Map(), places: new Map(), lists: new Map(), objects: new Map(), rooms: new Map(), rows: new Map(), sures: new Map(), made: new Set(), taken: new Map(), retaken: new Map(), lives: new Map(), ways: new Map() };
    for (const b of headers) {
      this.line(`Lr${b.id}:;`);
      let s = `{ ${rounds ? `if (${rounds.since} > pw${name} + ${HELPED}) pw${name} = 0; pv${name} = ${rounds.at}; ` : ''}pt${name} = pl${name} = pw${name}; pw${name} = pt${name} < 16 ? pt${name} * 2 + 1 : 31; `;
      for (const p of b.phis) if (travels.has(p)) {
        this.em.needs(NUMBERS);
        outs.add(b);
        s += `nd${p.id} = DB(${this.em.conv(this.val(p), 'box')}); PLAIN_NUMBER(nd${p.id}, goto Lo${b.id};) `;
      }
      const chain = [];
      for (let r = this.plain.get(b); r; r = r.around) chain.unshift(r);
      for (const r of chain) s += `${this.setViews(r, r.own)} ${this.before(r, b)} `;
      this.line(`${s}goto Lp${b.id}; }`);
    }
    for (const b of blocks) {
      this.plainly.block = b;
      for (const p of b.phis) if (travels.has(p)) keep(this, 'numbers', p, { v: travelling(p), late: travels.get(p) });
      this.block(b);
    }
    for (const [ text, label ] of this.plainly.ways) { this.line(`${label}:;`); this.line(`{ ${text} }`); }
    this.views = views; this.clean = clean; this.tests = tests; this.safe = safe; this.proofs = proofs; this.plainly = null;
    for (const b of outs) {
      const old = views.get(b), enters = old?.header === b && old.twice, [ keep, test ] = tests?.size ? this.testOf(b, enters) : [ '', '' ];
      this.line(`Lo${b.id}:;`);
      this.line(`{ ${old ? this.setViews(old) + this.forget(b) + ' ' : ''}${keep}${test && `if (UNLIKELY(!(${test}))) goto Lb${b.id}; `}goto ${enters ? 'La' : 'Lb'}${b.id}; }`);
    }
  };
  // what is the same in all rounds of a loop, done before those that start at block b. when that is in the middle of a round
  // what was read further up in it has to be the same
  B.before = function (region, b) {
    const { plainly, lines } = this, { block, leave } = plainly, out = this.lines = [];
    for (const facts of [ plainly.numbers, plainly.asked, plainly.places, plainly.lists, plainly.objects, plainly.rooms, plainly.rows, plainly.sures ]) for (const [ key, all ] of facts) facts.set(key, all.filter(x => x.set !== region.set));
    plainly.block = region.header;
    const late = b.phis.filter(p => plainly.travels.get(p)).map(p => `v${p.id} = ${this.em.conv(travelling(p), this.wide(p) ? 'jv' : 'box')}; `).join('');
    plainly.leave = { set: region.set, to: b, text: late ? `{ ${late}goto Lo${b.id}; }` : `goto Lo${b.id};`, all: region.steady.all, asks: region.steady.asks };
    for (const { i, x, base, most, row, sure } of region.steady.own) {
      this.line('{');
      const from = out.length;
      if (x) this.asNumber(i, x);
        else if (base) { const view = region.list.get(base); if (view?.any) reaches(this, base, view, most, i); }
        else if (row) lookAt(this, row, sure);
      else {
        const type = this.ctype(i), had = i.b !== b && this.dominates(i.b, b) ? this.temp(type, 'v' + i.id) : null, bits = v => type === 'double' ? `BD(${v})` : type === 'jsval' ? v + '.b' : v;
        this.op(i);
        if (had) this.line(`if (UNLIKELY(${bits(had)} != ${bits('v' + i.id)})) { v${i.id} = ${had}; ${this.fall(i)} }`);
        for (const v of region.own.values()) if (v.after === i) this.line(this.plainView(v));
      }
      if (out.length === from) out.pop(); else this.line('}');
    }
    this.lines = lines; plainly.block = block; plainly.leave = leave;
    return out.join(' ');
  };
  // from the plain copy to what comes after the loop
  B.leavePlain = function (from, to) {
    const { kept, text } = usual(this, from, to), { region, headers } = this.plainly, name = region.header.id, rounds = this.roundsOf(region);
    return `{ ${kept}${rounds ? `if (${rounds.since} >= ${headers.length > 1 ? 2 : HELPED}) ` : ''}pw${name} = pl${name} = pt${name} = 0; ${text} }`;
  };
  // the jump of the general copy, and what has to be there for it
  const usual = (b, from, to) => {
    const { views, clean, tests, plainly } = b, k = to.preds.findIndex((p, n) => p === from && b.v.edges[to.first + n]), kept = b.alive(from, to) + lateOnes(b, new Set([ ...b.liveIn[to.id], ...to.phis.map(p => p.a[k]) ]));
    b.views = plainly.views; b.tests = plainly.tests; b.clean = b.plainly = null;
    const text = b.jump(from, to);
    b.views = views; b.clean = clean; b.tests = tests; b.plainly = plainly;
    return { kept, text };
  };
  const travelling = p => ({ av: NUMBER, rep: 'f64', i: p, code: 'nd' + p.id });
  // what the variable p of block to gets there, which may have been read before another loop. tests: what has to be done first
  B.plainMove = function (from, to, p, x) {
    const v = this.val(x);
    if (isNumber(v.av)) return { v, tests: '' };
    const t = this.variableOf('double', 'nt' + p.id);
    this.em.needs(NUMBERS);
    return { v: { av: NUMBER, rep: 'f64', i: x, code: t }, tests: `${t} = DB(${this.em.conv(v, 'box')}); PLAIN_NUMBER(${t}, goto ${wayOut(this, Object.values(usual(this, from, to)).join(''), from)};) ` };
  };
  // What tells how many rounds a loop did since the last try: a number that changes by the same in each of them
  B.roundsOf = function (region) {
    if (region.counter !== undefined) return region.counter;
    const { header: h, set } = region, bare = x => { while (isCopy(x)) x = x.a[0]; return x; }, name = 'pv' + h.id;
    for (const p of h.phis) if (this.used.has(p) && !this.isConst(p) && !this.homes?.has(p) && /^(i32|i64|f64)$/.test(this.rep(p))) {
      const [ by, ...more ] = new Set(h.preds.flatMap((q, k) => {
        if (!set.has(q) || !this.v.edges[h.first + k]) return [];
        const x = bare(p.a[k]), n = x.op === 'bin' && /^[-+]$/.test(x.x) && bare(x.a[0]) === p ? constOf(this.av(x.a[1]))?.v : null;
        return [ Number.isInteger(n) ? x.x === '-' ? -n : n : 0 ];
      }));
      if (!by || more.length) continue;
      const at = 'v' + p.id, whole = this.rep(p) !== 'f64', now = whole ? '(i64)' + at : at, size = Math.abs(by), sign = by > 0 ? '' : '-';
      return region.counter = { at, since: `(${by > 0 ? `${now} - ${name}` : `${name} - ${now}`})${size === 1 ? '' : ` / ${size}`}`, first: whole ? `i64 ${name} = ${sign}0xffffffffffll` : `double ${name} = ${sign}INFINITY` };
    }
    return region.counter = null;
  };
  // where a jump to the header of such a loop goes
  B.plainGo = function (to, go) {
    if (this.plainly) return `${this.before(this.plain.get(to), to)} ${go}`;
    let top = this.plain.get(to);
    while (top.around) top = top.around;
    return `if (!pt${top.header.id}) goto Lr${to.id}; pt${top.header.id}--; ${go}`;
  };
  // carries on with i in the general copy
  B.plainFall = function (i) {
    // what an iterator gives is looked up in the step before
    if (i.op === 'rt' && i.x.name === 'itervalue') i = i.a[0].uses.find(u => u.x.name === 'iterstep');
    const { leave, lives } = this.plainly;
    if (leave) { this.plainly.outs.add(leave.to); return leave.text; }
    this.falls.add(i);
    if (!lives.has(i)) {
      const live = new Set(this.liveAt(i, false));
      // what may be a text that grows is taken from where it was read
      for (const x of live) if (this.ropeCopy(x)) live.add(this.ropeOf(x));
      lives.set(i, live);
    }
    const go = `goto Lf${i.id};`, text = lateOnes(this, lives.get(i)) + takenOnes(this) + go;
    return text === go ? go : `goto ${wayOut(this, text, i)};`;
  };
  // the label of text, which is written behind the plain copy
  const wayOut = (b, text, { id }) => {
    const { ways } = b.plainly;
    if (!ways.has(text)) ways.set(text, `Ly${id}_${ways.size}`);
    return ways.get(text);
  };

  // What is known in the plain copy holds where every round comes by the block it was found in, or in a whole loop. What is
  // done before a loop only builds on the latter, that's the same for all ways into it
  const holds = (b, x) => { const { block, zones, leave } = b.plainly; return x.set ? x.set.has(block) : !leave && (x.at === block || zones.get(block).has(x.at)); };
  const recall = (b, facts, key) => b.plainly[facts].get(key)?.findLast(x => holds(b, x));
  const keep = (b, facts, key, fact) => {
    const { block, leave, [facts]: all } = b.plainly;
    if (!all.has(key)) all.set(key, []);
    all.get(key).push({ ...fact, at: leave ? null : block, set: leave?.set });
  };
  // the values that only are there as numbers so far. ways out of the general copy may start further up than where it goes on
  const lateOnes = (b, live) => {
    let s = '';
    for (const x of b.plainly.numbers.keys()) if (live.has(x) || b.handed.has(x)) { const known = recall(b, 'numbers', x); if (known?.late) s += `v${x.id} = ${b.em.conv(known.v, b.wide(x) ? 'jv' : 'box')}; `; }
    return s;
  };
  B.plainNumber = function (i) { return recall(this, 'numbers', i)?.v; };
  // whether the slow version may have to start between a step of g and where what it gave is taken. then that has to be there
  // on the way to the general copy as well
  const retakes = (b, g) => {
    const { retaken } = b.plainly;
    if (!retaken.has(g)) retaken.set(g, !!b.fast && [ ...b.starts.values() ].some(i => i && b.slow.untaken(g, { i, after: false })));
    return retaken.get(g);
  };
  const takenOnes = b => [ ...b.plainly.taken.keys() ].map(g => { const had = recall(b, 'taken', g); return had ? `${b.iterFor(g).val} = ${b.as(had.i, 'box')}; ` : ''; }).join('');
  // i is the number r
  const gives = (b, i, r) => {
    const grows = b.appendOf(i);
    if (b.spares.has(i)) b.line(`spare${i.id} = 0;`);
    if (grows?.get === i && b.measured(i)) b.line(`g${i.id} = 0;`);
    if (b.rep(i) !== 'box') return b.assign(i, r);
    if (b.plainly.leave || !/^n[di]\d+$/.test(r.code)) {
      const whole = r.rep === 'i32', own = b.variableOf(whole ? 'int' : 'double', `n${whole ? 'i' : 'd'}${i.id}`);
      if (r.code !== own) b.line(`${own} = ${whole ? r.code : b.f64(r)};`);
      r = { av: whole ? r.av : NUMBER, rep: whole ? 'i32' : 'f64', code: own };
    }
    const v = { av: r.av, rep: r.rep, i, code: r.code }, { leave, headers } = b.plainly, av = b.av(i);
    const late = !leave && !(b.fast && b.v.checks.has(i) && join(av, r.av) !== av) && !(grows?.get === i && grows.sum.b !== i.b) && !headers.some(h => b.liveIn[h.id].has(i) || b.handed.has(i) && b.slow.liveIn[h.id].has(i));
    if (!late) b.assign(i, v);
    keep(b, 'numbers', i, { v, late });
  };
  // x as a number, for i
  B.asNumber = function (i, x) {
    const v = this.val(x);
    if (v.rep !== 'box' && v.rep !== 'jv' || !isLoose(this, x)) return v;
    const d = this.variableOf('double', 'nd' + x.id), r = { av: NUMBER, rep: 'f64', i: x, code: d }, asked = recall(this, 'asked', x);
    this.em.needs(NUMBERS);
    this.line(asked ? `if (UNLIKELY(!${asked.is})) PLAIN_LOOK_NUMBER(${d}, ${this.fall(i)})` : `${d} = DB(${this.em.conv(v, 'box')}); PLAIN_NUMBER(${d}, ${this.fall(i)})`);
    keep(this, 'numbers', x, { v: r });
    return r;
  };

  // forgets what was read where i can have written
  const forget = (b, i, number) => {
    const write = { ...partsOf(b, i), number };
    for (const [ place, facts ] of b.plainly.places) b.plainly.places.set(place, facts.filter(x => x.set || !changes(write, x)));
  };
  // what i reads was read before, and nothing came between that could change it
  const again = (b, i, place) => {
    const had = recall(b, 'places', place);
    if (!had) return false;
    if (had.i === i) { if (had.number) gives(b, i, { av: NUMBER, rep: 'f64', code: 'nd' + i.id }); return true; }
    if (wants(b, i)) gives(b, i, b.asNumber(i, had.i)); else b.assign(i, b.val(had.i));
    b.same.set(i, baseOf(b, had.i, i));
    return true;
  };
  // i gives the word at code. entry: of a list, where holes aren't zeros and ropes have to be made a text. to: see entryOf
  const given = (b, i, code, entry, place, to = i) => {
    const number = wants(b, i);
    if (number) {
      const d = b.rep(i) === 'box' ? b.variableOf('double', 'nd' + i.id) : b.temp('double', `DB(${code})`);
      b.em.needs(NUMBERS);
      b.line(`${b.rep(i) === 'box' ? `${d} = DB(${code}); ` : ''}${recall(b, 'sures', place) ? '' : `PLAIN_${entry ? 'ENTRY' : 'NUMBER'}(${d}, ${b.fall(to)})`}`);
      gives(b, i, { av: NUMBER, rep: 'f64', code: d });
    } else {
      const x = b.temp('u64', code), list = onlyList(b, i), object = !list && onlyObject(b, i), fixed = entry && b.plainly.leave && b.steadies.get(b.plainly.region.header).lists > 0;
      // what the program asks for is found out first: most numbers say so with their square, and need none of the other questions
      const asked = !list && !object && !fixed && asksForNumber(b, i) ? { is: b.variableOf('int', 'nn' + i.id), d: b.variableOf('double', 'nd' + i.id) } : null;
      if (asked) { b.em.needs(NUMBERS); b.line(`${asked.d} = DB(${x}); ${asked.is} = !PLAIN_ODD(${asked.d});`); }
      if (list || object) b.line(`if (UNLIKELY((${x} >> 43) != (${list ? ARRAY_B : 'NULL_B'} >> 43))) ${b.fall(to)}`);
        else if (entry) b.line(`if (${asked ? `!${asked.is} && ` : ''}UNLIKELY(!${x} || (${x} & (JV_PATTERN | 1ull << 42)) == (JV_PATTERN | 1ull << 42)${fixed ? ` || ISNUM(${x})` : ''})) ${b.fall(to)}`);
      b.assign(i, { av: b.full(i), rep: 'box', code: x });
      if (list || object) keep(b, list ? 'lists' : 'objects', i, {});
      if (asked) keep(b, 'asked', i, asked);
    }
    keep(b, 'places', place, readBy(b, i));
  };
  // what several instructions look into is looked at once, when nothing is made in the loop: then it can't go away meanwhile
  const shared = (b, i) => {
    const { region, leave } = b.plainly, base = baseOf(b, i.a[0], i);
    if (region.keeps || base.variable && !b.steady(base, region.set)) return null;
    let counts = b.plainly.counts;
    if (!counts) {
      const names = new Map(), called = (x, i) => { const v = b.viewBase(x, i); return names.get(v) ?? (isFixed(b, v) ? `#${String(constOf(b.av(v))?.v)}` : nameOf(v)); };
      counts = b.plainly.counts = new Map();
      for (const x of b.c.ssa.blocks) if (region.set.has(x)) for (const i of x.ins) if (b.v.vals[i.id] && (element(b, i) || property(b, i)) && (/^set/.test(i.op) || b.used.has(i))) {
        const of = called(i.a[0], i), list = element(b, i) || i.x === 'length', place = list ? i.op === 'getprop' ? 'length' : `${of}[${called(i.a[1], i)}]` : `${of}.${i.x}`;
        names.set(i, place);
        const all = counts.get(of + list) ?? new Set();
        counts.set(of + list, all.add(list ? i : place)); counts.set(i, all);
      }
    }
    return counts.get(i)?.size > 1 || field(b, i) && (leave ? leave.asks.get(base)?.some(x => !b.steadies.get(region.header).all.has(x)) : recall(b, 'objects', base)?.of) ? base : null;
  };
  const tagOf = base => (base.variable ? 'v' : '') + base.id;
  // the list i looks into, with its length and its elements
  const listOf = (b, i, to = i) => {
    const base = baseOf(b, i.a[0], i), view = b.views.get(i.b).list.get(base);
    if (view?.any) return view;
    if (!shared(b, i)) return null;
    const had = recall(b, 'lists', base), all = [ ...b.plainly.counts.get(i) ];
    if (had?.n && (had.open || i.op !== 'setelem') && !(had.room && i.op === 'getprop')) return had;
    // what is above its length is empty like a hole, so the room it has does as well
    const open = all.some(x => x.op === 'setelem'), room = !all.some(x => x.op === 'getprop'), x = b.temp('u64', b.em.conv(b.baseVal(base), 'box')), at = `((u32)${x})`;
    const list = { base, n: b.variableOf('u32', 'nl' + tagOf(base)), p: b.variableOf('char*', 'ql' + tagOf(base)), open, room, tested: true };
    const tests = [ had ? '' : `(${x} >> 43) != (${ARRAY_B} >> 43)`, open ? `PORF_ARR_UNDERLYING${at} != 0` : '', room ? '' : `(u32)PORF_ARR_LEN${at} > (u32)PORF_ARR_CAP${at}` ].filter(x => x);
    if (tests.length) b.line(`if (UNLIKELY(${tests.join(' || ')})) ${b.fall(to)}`);
    b.line(`${list.n} = (u32)PORF_ARR_${room ? 'CAP' : 'LEN'}${at}; ${list.p} = P(PORF_ARR_ENT${at}, 0);`);
    keep(b, 'lists', base, list);
    return list;
  };
  // whether a list has the entry at the highest of the indexes that are known
  const reaches = (b, base, { n }, most, to) => {
    if (recall(b, 'rooms', base)?.most >= most) return;
    b.line(`if (UNLIKELY(${n} <= ${most}u)) ${b.fall(to)}`);
    keep(b, 'rooms', base, { most });
  };
  // where the entry i reads or writes is, once it's sure that the list has it. to: what goes on in the general copy otherwise
  const entryOf = (b, i, to = i) => {
    const view = listOf(b, i, to), base = baseOf(b, i.a[0], i), c = indexOf(b, i.a[1]);
    const at = c === null || !view ? b.temp('i64', b.index(b.asNumber(to, i.a[1]))) : String(c);
    if (view) {
      if (c === null) b.line(`if (UNLIKELY((u64)${at} >= ${view.n})) ${b.fall(to)}`);
        else {
          const { ins } = to.b;
          reaches(b, base, view, Math.max(c, ...ins.slice(ins.indexOf(to)).filter(x => b.v.vals[x.id] && element(b, x) && baseOf(b, x.a[0], x) === base).map(x => indexOf(b, x.a[1]) ?? 0)), to);
        }
      return { at: `((u64*)${view.p})[${at}]`, barrier: n => `WBG(${b.em.conv(b.baseVal(view.base), 'box')}, (u32)(${view.p} - (char*)MEM), (u32)${at} << 3, 8);` };
    }
    const x = b.temp('u64', b.em.conv(b.baseVal(base), 'box')), known = recall(b, 'lists', base), fixed = i.op === 'setelem' ? ` || PORF_ARR_UNDERLYING((u32)${x}) != 0` : '';
    b.line(`if (UNLIKELY(${known ? '' : `(${x} >> 43) != (${ARRAY_B} >> 43) || `}(u64)${at} >= (u32)PORF_ARR_CAP((u32)${x})${fixed})) ${b.fall(to)}`);
    return { at: `*(u64*)(MEM + PORF_ARR_ENT((u32)${x}) + ((u64)${at} << 3))`, barrier: () => `WBG((u32)${x}, PORF_ARR_ENT((u32)${x}), (u32)${at} << 3, 8);` };
  };
  const siteOf = (b, i) => {
    b.sites ??= new Map();
    if (!b.sites.has(i)) b.sites.set(i, b.link.site(b.f));
    return b.sites.get(i).text;
  };
  // the same for a property
  const fieldOf = (b, i, to = i) => {
    b.link.include('__Porffor_object_get_ic');
    const base = baseOf(b, i.a[0], i), had = recall(b, 'objects', base), barrier = of => x => `if (porf_jv_refers((jsval){ ${x} })) porf_gc_card_inline(${of});`;
    if (shared(b, i)) {
      let object = had;
      if (!had?.of) {
        const { of, isObject } = b.asObject(b.baseVal(base)), name = tagOf(base);
        object = { of: b.variableOf('u32', 'oa' + name), word: b.variableOf('u32', 'ow' + name), values: b.variableOf('char*', 'ov' + name) };
        if (!had) b.line(`if (UNLIKELY(!(${isObject}))) ${b.fall(to)}`);
        b.line(`${object.of} = ${of}; ${object.word} = *(const u32*)(MEM + ${object.of} + 4u); ${object.values} = P(*(const u32*)(MEM + ${object.of} + 12u), 0);`);
        keep(b, 'objects', base, object);
      }
      const known = rowAt(b, i, to, base, object);
      if (known) return { at: known, barrier: barrier(object.of) };
      const at = b.temp('u32', `((const u32*)(MEM + ${siteOf(b, i)}))[${object.word} >> 16u & 15u]`);
      b.line(`if (UNLIKELY((${object.word} ^ ${at}) < PORF_IC_OWN)) ${b.fall(to)}`);
      return { at: `((u64*)${object.values})[porf_ic_index(${at})]`, barrier: barrier(object.of) };
    }
    const { of, isObject } = b.asObject(b.baseVal(base)), at = b.temp('u32', '0u');
    b.line(`if (UNLIKELY(!(${had ? '' : isObject + ' && '}porf_ic_ask(${of}, ${siteOf(b, i)}, &${at}) >= PORF_IC_OWN))) ${b.fall(to)}`);
    return { at: `((u64*)(MEM + *(const u32*)(MEM + ${of} + 12u)))[porf_ic_index(${at})]`, barrier: barrier(of) };
  };
  // where the property i asks for is, when the same object is asked for others near it: a table has the places of all of them, by
  // shape. before a loop it's looked up for all that its rounds ask for
  const rowAt = (b, i, to, base, { word, values }) => {
    const { leave, rows } = b.plainly, { all } = leave ?? b.plain.get(i.b).steady, keyOf = x => (x.op === 'setprop' ? '=' : '.') + x.x;
    const had = rows.get(base)?.findLast(x => holds(b, x) && x.ways.has(keyOf(i)));
    if (had) return had.ways.get(keyOf(i));
    const near = leave ? leave.asks.get(base) ?? [] : to.b.ins.slice(to.b.ins.indexOf(to)).filter(x => b.v.vals[x.id] && !all.has(x) && field(b, x) && (x.op === 'setprop' || b.used.has(x)) && baseOf(b, x.a[0], x) === base);
    const names = [], ways = new Map(), sites = [], rest = [];
    for (const x of near) if (!ways.has(keyOf(x)) && (names.includes(x.x) || names.length < 15)) {
      if (names.includes(x.x)) rest.push(siteOf(b, x)); else { names.push(x.x); sites.push(siteOf(b, x)); }
      ways.set(keyOf(x), names.indexOf(x.x) + 1);
    }
    if (!ways.has(keyOf(i)) || names.length < 2 && !(leave && near.some(x => !all.has(x)))) return null;
    b.em.needs(ROWS);
    const e = leave ? 'e' : b.variableOf('u16*', 'er' + b.temps++), ptr = k => b.variableOf('u64*', `ep${b.plainly.region.header.id}_${tagOf(base)}_${k}`);
    b.line(`{ static u16 row[16][${names.length < 4 ? 4 : names.length < 8 ? 8 : 16}] = { { 65535 } }; ${leave ? 'u16* const ' : ''}${e} = row[${word} >> 16u & 15u]; if (UNLIKELY(${e}[0] != ${word} >> 16u) && !plain_learn(${e}, ${word}, (const u32[]){ ${[ ...sites, ...rest ].join(', ')} }, ${sites.length}, ${sites.length + rest.length})) ${b.fall(to)}${leave ? names.map((x, k) => ` ${ptr(k)} = (u64*)${values} + e[${k + 1}];`).join('') : ''} }`);
    for (const [ key, k ] of ways) ways.set(key, leave ? `*${ptr(k - 1)}` : `((u64*)${values})[${e}[${k}]]`);
    keep(b, 'rows', base, { ways });
    return ways.get(keyOf(i));
  };
  // before a loop: an object that its rounds ask for properties which change. sure: what is a number and stays one
  const lookAt = (b, row, sure) => {
    if (!shared(b, row[0])) return;
    fieldOf(b, row[0]);
    for (const x of sure) {
      const place = placeOf(b, x);
      if (recall(b, 'sures', place)) continue;
      b.em.needs(NUMBERS);
      const d = b.temp('double', `DB(${fieldOf(b, x).at})`);
      b.line(`PLAIN_NUMBER(${d}, ${b.fall(x)})`);
      keep(b, 'sures', place, {});
    }
  };

  // what is read from i on is read at once, as long as nothing before it can change it: lists and objects to look into, and the
  // numbers, which are tested with one jump. their product has no square above 0 when one of them needs a second look
  const ahead = (b, i) => {
    if (b.plainly.leave) return;
    const { ins } = i.b, { set, steady } = b.plain.get(i.b), start = ins.indexOf(i), later = new Set(), writes = [], had = new Map(), all = [], whole = x => b.isConst(x) || /^i(32|64)$/.test(b.rep(x));
    let count = 0;
    for (let n = start; n < ins.length && n < start + 128 && count < 16; n++) {
      const x = ins[n], list = element(b, x);
      if (!b.v.vals[x.id] || steady.all.has(x)) continue;
      // what indexes are made of goes along
      if (!list && !field(b, x)) { if (!b.isConst(x) && !((x.op === 'bin' || isCopy(x)) && [ x, ...x.a ].every(whole) && !x.a.some(y => later.has(y)) && !b.effect(x) && !(b.fast && b.v.checks.has(x)))) later.add(x); continue; }
      const place = placeOf(b, x);
      if (/^set/.test(x.op)) {
        const y = x.a[list ? 2 : 1], write = { ...partsOf(b, x), number: numeric(b, y) };
        writes.push(write);
        for (const [ place, x ] of had) if (changes(write, x)) had.delete(place);
        had.set(place, { ...write, i: y });
        continue;
      }
      if (!b.used.has(x)) continue;
      const base = baseOf(b, x.a[0], x), old = recall(b, 'places', place), known = had.get(place) ?? (old && !writes.some(w => changes(w, old)) ? old : null), own = readBy(b, x);
      if (known) b.same.set(x, baseOf(b, known.i, x)); else had.set(place, own);
      if (known || b.early.has(x) || later.has(base) || list && !b.isConst(x.a[1]) && later.has(x.a[1]) || base.variable && !b.steady(base, set) || writes.some(w => changes(w, own)) ||
        !own.number && (!own.apart || b.fast && b.v.checks.has(x))) { later.add(x); continue; }
      all.push({ x, list, place, own });
      if (own.number) { later.add(x); count++; }
    }
    if (count < 2 || all[0].x !== i) return;
    b.em.needs(NUMBERS);
    const numbers = [];
    const make = x => { if (x.b === i.b && ins.indexOf(x) > start && b.used.has(x) && !b.isConst(x) && !b.plainly.made.has(x)) { x.a.forEach(make); b.op(x); b.plainly.made.add(x); } };
    for (const { x, list, place, own } of all) {
      if (list && whole(x.a[1])) make(x.a[1]);
      const { at } = (list ? entryOf : fieldOf)(b, x, i);
      if (!own.number) { given(b, x, at, list, place, i); continue; }
      const d = b.variableOf('double', 'nd' + x.id);
      b.line(`${d} = DB(${at});`);
      if (!recall(b, 'sures', place)) numbers.push({ d, kind: list ? 'ENTRY' : 'NUMBER' });
    }
    b.at = i;
    const product = all => all.length === 1 ? all[0].d : `(${product(all.slice(0, all.length >> 1))} * ${product(all.slice(all.length >> 1))})`;
    if (numbers.length > 1) b.line(`if (PLAIN_ODD(${b.temp('double', product(numbers))})) { ${numbers.map(x => `PLAIN_LOOK_${x.kind}(${x.d}, ${b.fall(i)})`).join(' ')} }`);
      else if (numbers.length) b.line(`PLAIN_${numbers[0].kind}(${numbers[0].d}, ${b.fall(i)})`);
    for (const { place, own } of all) if (own.number) keep(b, 'places', place, own);
  };

  // whether i is written
  B.plainOp = function (i) {
    if (!this.plainly.leave && (this.plain.get(i.b).steady.all.has(i) || this.plainly.made.has(i))) return true;
    switch (i.op) {
      case 'getelem': {
        if (!element(this, i)) return false;
        const place = placeOf(this, i);
        if (!recall(this, 'places', place)) ahead(this, i);
        if (!again(this, i, place)) given(this, i, entryOf(this, i).at, true, place);
        return true;
      }
      case 'getprop': {
        if (!property(this, i)) return false;
        if (i.x === 'length') {
          const view = listOf(this, i), b = view ? null : this.temp('u64', this.em.conv(this.val(i.a[0]), 'box'));
          if (!view?.tested) this.line(`if (UNLIKELY(${view ? `!${view.p}` : `(${b} >> 43) != (${ARRAY_B} >> 43) || PORF_ARR_LEN((u32)${b}) < 0`})) ${this.fall(i)}`);
          gives(this, i, { av: LENGTH, rep: 'i32', code: view ? `(int)${view.n}` : `(int)PORF_ARR_LEN((u32)${b})` });
          return true;
        }
        const place = placeOf(this, i);
        if (!recall(this, 'places', place)) ahead(this, i);
        if (!again(this, i, place)) given(this, i, fieldOf(this, i).at, false, place);
        return true;
      }
      case 'setelem': case 'setprop': {
        const list = i.op === 'setelem', y = i.a[list ? 2 : 1];
        if (!(list ? element : property)(this, i)) return false;
        const number = numeric(this, y), v = number ? this.asNumber(i, y) : this.val(y), place = placeOf(this, i), known = recall(this, 'places', place)?.number, { at, barrier } = (list ? entryOf : fieldOf)(this, i);
        if (number) {
          this.em.needs(NUMBERS);
          // pointers read before have to stay what they are
          if (list && !known) { const old = this.temp('u64', at); this.line(`if (UNLIKELY(${old} - 1 >= JV_PATTERN - 1 && ${old} != JV_ZERO_BITS)) ${this.fall(i)}`); }
          this.line(`${list ? at.replace('u64*', 'plain_number*') : at} = ${list ? /^i(32|64)$/.test(v.rep) ? `PLAIN_WHOLE(${v.code})` : `plain_entry(${this.f64(v)})` : `BDC(${this.f64(v)})`};`);
        } else {
          if (list && !known) this.line(`if (UNLIKELY(!${at})) ${this.fall(i)}`);
          const x = this.temp('u64', this.em.conv(v, 'box'));
          this.line(`${at} = ${list ? `${x} ? ${x} : JV_ZERO_BITS` : `${x} == JV_ZERO_BITS ? 0 : ${x}`};`);
          if (this.heapValue(v)) this.line(barrier(x));
        }
        forget(this, i, number);
        keep(this, 'places', place, { i: y, number, ...partsOf(this, i) });
        return true;
      }
      case 'toprim': {
        if (isLoose(this, i.a[0]) && wants(this, i)) { gives(this, i, this.asNumber(i, i.a[0])); return true; }
        if (!isOdd(this, i.a[0])) return false;
        const v = this.val(i.a[0]), b = this.temp('u64', this.em.conv(v, 'box'));
        this.line(`if (UNLIKELY(ISOBJECT(${b}))) ${this.fall(i)}`);
        this.assign(i, { av: withFlags(v.av, ~O, []), rep: 'box', code: b });
        return true;
      }
      case 'rt': {
        const g = walk(this, i);
        if (!g) return false;
        const it = this.iterFor(g), view = this.views.get(i.b).list.get(g) ?? { base: g, n: this.variableOf('u32', 'nl' + g.id), p: this.variableOf('char*', 'ql' + g.id) };
        if (i.x.name === 'getiter') {
          const b = this.temp('u64', this.em.conv(this.val(i.a[0]), 'box'));
          this.line(`if (UNLIKELY((${b} >> 43) != (${ARRAY_B} >> 43)${it.k.bare.includes('Array') ? ` || PORF_ARR_UNDERLYING((u32)${b}) != 0` : ''})) ${this.fall(i)}`);
          for (const [ type, name ] of [ [ 'int', it.kind ], [ 'u64', it.of ], [ 'u32', it.at ] ]) this.variableOf(type, name);
          this.line(`${it.kind} = 1; ${it.of} = ${b}; ${it.at} = 0;`);
        } else if (i.x.name === 'iterstep') {
          // one without a second round isn't a loop
          if (!this.views.get(i.b).list.has(g)) this.line(this.plainView(view));
          const over = this.temp('int', `(u32)${this.val(i.a[1]).code} >= ${view.n}`);
          this.line(`if (UNLIKELY(${over} && !${view.p})) ${this.fall(i)}`);
          // also what nobody looks at can be a getter's
          const value = g.uses.find(u => u.x.name === 'itervalue');
          if (!value || !this.used.has(value)) {
            this.line(`if (UNLIKELY(!${over} && !((u64*)${view.p})[(u32)${this.val(i.a[1]).code}])) ${this.fall(i)}`);
            if (value && retakes(this, g)) this.line(`if (!${over}) ${it.val} = ((u64*)${view.p})[(u32)${this.val(i.a[1]).code}];`);
          }
          this.assign(i, { av: BOOLEAN, rep: 'b', code: over });
        } else if (i.x.name === 'itervalue') {
          given(this, i, `((u64*)${view.p})[(u32)${this.val(i.a[1]).code}]`, true, placeOf(this, i));
          if (retakes(this, g)) keep(this, 'taken', g, { i });
        }
        return true;
      }
      case 'refine': case 'tdz': {
        const v = recall(this, 'numbers', i.a[0])?.v, asked = i.op === 'refine' && this.rep(i) === 'f64' && isNumber(this.av(i)) && recall(this, 'asked', i.a[0]);
        if (asked) { this.assign(i, { av: this.av(i), rep: 'f64', code: `(${asked.is} ? ${asked.d} : UD(${this.em.conv(this.val(i.a[0]), 'box')}))` }); return true; }
        if (!v || this.rep(i) !== 'box' || !(this.av(i).f & NUM)) return false;
        gives(this, i, v);
        return true;
      }
      case 'bin': {
        const type = this.typeTest(i), asked = type?.name === 'number' && recall(this, 'asked', type.x);
        if (asked) { this.assign(i, { av: this.av(i), rep: 'b', code: `${i.x[0] === '!' ? '!' : ''}(${asked.is} || ISNUM(${this.em.conv(this.val(type.x), 'box')}))` }); return true; }
        if (!sums(this, i) || !i.a.some(x => isLoose(this, x))) return false;
        for (const x of i.a) this.asNumber(i, x);
        const r = this.binary(i);
        if (r) gives(this, i, /^(f64|i32|i64)$/.test(r.rep) && r.av.f & ~(NUM | NZ) ? { ...r, av: NUMBER } : r);
        return true;
      }
      case 'un': {
        if (i.x === '!' || !isOdd(this, i.a[0])) return false;
        const v = this.asNumber(i, i.a[0]);
        if (i.x === '~') return false;
        gives(this, i, i.x === '+' ? v : { av: NUMBER, rep: 'f64', code: `-${this.f64(v)}` });
        return true;
      }
      case 'callm': {
        if (!maths(this, i) || !i.a.slice(1).some(x => isLoose(this, x))) return false;
        for (const x of i.a.slice(1)) this.asNumber(i, x);
        gives(this, i, { ...emitNative(this, i, 'Math.' + i.x.key, this.val(i.a[0]), this.args(i, 1), false), av: NUMBER });
        return true;
      }
    }
    return false;
  };
};
