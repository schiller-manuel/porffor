import { MEMBERS } from '../library/names.js';

export const U = 1, N = 2, T = 4, F = 8, S = 16, I = 32, D = 64, NAN = 128, NZ = 256, ARGS = 512, O = 1024, BIG = 2048, SYM = 4096, TDZ = 8192;
export const BOOL = T | F, NUM = I | D | NAN, NIL = U | N;
export const MAX_INT = 2 ** 53;

const NO_OBJS = [];
// larger sets are just some object
const MAX_CLASSES = 100;
export const MAX_TEXTS = 32;
// blurred: told of what is only something unknown from there on, mixed: of a known symbol that is no longer told from others.
// bigints: whether the program has the C for them, proxies: whether it makes some
export const hooks = { lost: null, blurred: null, room: null, mixed: null, bigints: false, proxies: false };

export class AV {
  constructor(f, lo = 0, hi = 0, s = null, o = NO_OBJS, inst = null, text = 0) {
    this.f = f;
    this.lo = lo === 0 ? 0 : lo; // with I or D. never -0, NZ says that. without them of a big integer, 0 when it has no end there
    this.hi = hi === 0 ? 0 : hi;
    this.s = s; // the possible strings, null for any
    this.o = o; // classes, by id
    this.inst = inst; // the one static object, with a single class
    this.text = text; // what is true of all the unknown strings, see factsOf
    this.sym = null; // the one symbol it is
    this.least = 0; // elements all typed arrays in there have
  }
}

// non-numbers in these keep engines from boxing each
new AV(0, null, null);
export const BOT = new AV(0);
export const UNDEF = new AV(U), NULL = new AV(N), TRUE = new AV(T), FALSE = new AV(F), BOOLEAN = new AV(BOOL);
export const STRING = new AV(S), ARGUMENTS = new AV(ARGS), OBJECT = new AV(O), BIGINT = new AV(BIG), SYMBOL = new AV(SYM), UNSET = new AV(TDZ);
export const onlyBig = v => v.f === BIG && !v.o.length && hooks.bigints;
const isBig = x => typeof x === 'bigint';
export const PRIMITIVE = new AV(U | N | T | F | S | I | D | NAN | NZ | BIG | SYM, -Infinity, Infinity);
export const ANY = new AV(PRIMITIVE.f | O, -Infinity, Infinity);
export const NUMBER = new AV(I | D | NAN | NZ, -Infinity, Infinity);
export const int = (lo, hi) => new AV(I, lo, hi);
export const INT32 = int(-(2 ** 31), 2 ** 31 - 1), UINT32 = int(0, 2 ** 32 - 1), LENGTH = int(0, 2 ** 30);
export const strings = list => list.length > 32 ? textOf(list.reduce((r, x) => r & textFacts(x), ALL_FACTS)) : new AV(S, 0, 0, [ ...new Set(list) ].sort());
// of a date
export const TIME = new AV(I | NAN, -8.64e15, 8.64e15);
// made with >>> 0
export const unsigned = av => av.hi > 2 ** 31 - 1 && av.hi <= 2 ** 32 - 1 && av.lo >= -(2 ** 31);

// what can be told about texts without knowing them: they end in a number, are what a number, boolean, null or undefined becomes,
// have a character that no name of the language has, are not the name of anything one of its objects has, or have one to four characters
export const ENDS = 1, SIMPLE = 2, ODD = 4;
const NUMBER_END = /(\d|NaN|Infinity)$/, SIMPLE_NAME = /(\d|NaN|Infinity)$|^(undefined|null|true|false)$/;
const homes = new Map(), named = new Map(), facts = new Map();
for (const path in MEMBERS) {
  const at = !path.endsWith('.prototype') ? 'statics' : /^(Object|Function|Array|String|Number|Boolean|Symbol|BigInt|RegExp|Date|(Weak)?(Map|Set)|Promise|Error)\./.test(path) ? path : 'others';
  if (!homes.has(at)) homes.set(at, 8 << homes.size);
  for (const x of MEMBERS[path].flatMap(x => x.split(' ')).concat(at === 'Function.prototype' ? [ 'name', 'length', 'prototype', 'caller', 'arguments' ] : [ 'length', 'constructor' ])) if (x) named.set(x, named.get(x) | homes.get(at));
}
const HOMES = [ ...homes.values() ].reduce((r, x) => r | x, 0), CHARS = new Set([ ...named.keys() ].join(''));
const LENGTHS = 4, LONG = (HOMES + 8) * (2 ** LENGTHS - 1);
export const ALL_FACTS = ENDS | SIMPLE | ODD | HOMES | LONG;
const ofLength = n => n > 0 && n <= LENGTHS ? HOMES + 8 << n - 1 : 0;
// of those whose names all pass
const homesWithout = is => { let r = HOMES; for (const [ x, at ] of named) if (is(x)) r &= ~at; return r; };
const ENDING = homesWithout(x => NUMBER_END.test(x));
// whole numbers, and what else arrays can have that isn't in the list
export const DIGITS = ENDS | SIMPLE | HOMES, NUMBERS = SIMPLE | ENDING;
export const homeOf = path => path === undefined || path === '' ? 0 : homes.get(!path.endsWith('.prototype') ? 'statics' : homes.has(path) ? path : 'others');
export const textFacts = x => {
  let r = facts.get(x);
  if (r === undefined) facts.set(x, r = (NUMBER_END.test(x) ? ENDS : 0) | (SIMPLE_NAME.test(x) ? SIMPLE : 0) | ([ ...x ].some(c => !CHARS.has(c)) ? ODD : 0) | HOMES & ~(named.get(x) ?? 0) | ofLength(x.length));
  return r;
};
// of the strings in there
export const factsOf = a => !(a.f & S) ? ALL_FACTS : a.s ? a.s.reduce((r, x) => r & textFacts(x), ALL_FACTS) : a.text;
// how many characters each of them has, 0 when that isn't known
export const lengthIn = a => {
  if (!(a.f & S)) return 0;
  if (a.s) return a.s.every(x => x.length === a.s[0].length) ? a.s[0]?.length ?? 0 : 0;
  for (let n = 1; n <= LENGTHS; n++) if (a.text & ofLength(n)) return n;
  return 0;
};
// of what it is as a key
export const keyFacts = k => k.o.length || k.f & (O | ARGS) ? 0 : factsOf(k) & (k.f & (NIL | BOOL) ? SIMPLE | HOMES : ALL_FACTS) & (k.f & (NUM | NZ | BIG) ? ENDS | SIMPLE | ENDING : ALL_FACTS) & (k.f & SYM ? 0 : ALL_FACTS);
// can one of them be key
export const canBe = (facts, key) => (facts & ~(typeof key === 'string' ? textFacts(key) : 0)) === 0;
export const textOf = facts => facts ? new AV(S, 0, 0, null, NO_OBJS, null, facts) : STRING;
export const CHARACTER = textOf(ofLength(1) | homesWithout(x => x.length === 1));
export const numberedKey = k => !k.o.length && !(k.f & (O | SYM | BIG)) && (!(k.f & S) || (factsOf(k) & SIMPLE) !== 0);
const starts = new Map(), ends = new Map();
const cached = (map, x, make) => { let r = map.get(x); if (r === undefined) map.set(x, r = make()); return r; };
// a + b as text
export const concat = (a, b) => {
  const only = x => !x.o.length && !(x.f & ~(NUM | NZ | S)), fa = keyFacts(a), fb = keyFacts(b);
  let r = only(b) && fb & ENDS ? ENDS | SIMPLE | ENDING : 0;
  if ((a.f === S && fa & ODD) || (b.f === S && fb & ODD)) r |= ODD | HOMES;
  if (a.f === S && a.s) r |= a.s.reduce((r, x) => r & (x ? cached(starts, x, () => homesWithout(y => y.startsWith(x))) : fb & HOMES), HOMES);
  if (b.f === S && b.s) r |= b.s.reduce((r, x) => r & (x ? cached(ends, x, () => homesWithout(y => y.endsWith(x))) : fa & HOMES), HOMES);
  if (a.f === S && b.f === S && lengthIn(a) && lengthIn(b)) r |= ofLength(lengthIn(a) + lengthIn(b));
  return textOf(r);
};
export const objOf = (cls, inst = null) => new AV(0, 0, 0, null, [ cls ], inst);
const isBuffer = c => c.kind === 'host' && c.type in ELEMENTS;
export const atLeast = (a, n) => {
  if (a.least === n) return a;
  const r = new AV(a.f, a.lo, a.hi, a.s, a.o, a.inst, a.text);
  r.least = n;
  return r;
};
const leastOf = a => a.least || (a.o.some(isBuffer) ? 0 : Infinity);
// whether the typed arrays in o have an element k
export const within = (o, k) => k.hi < o.least && k.lo >= 0 && !(k.f & ~(I | NZ)) && !k.o.length;
export const isBot = a => a.f === 0 && a.o.length === 0;

export const num = x => {
  const v = +x;
  if (v !== v) return new AV(NAN);
  if (Object.is(v, -0)) return new AV(I | NZ, 0, 0);
  return new AV(Number.isInteger(v) && Math.abs(v) <= 2 ** 52 ? I : D, v, v);
};

const constCache = new Map();
export const constAV = v => {
  if (v === undefined) return UNDEF;
  if (v === null) return NULL;
  if (v === true) return TRUE;
  if (v === false) return FALSE;
  if (typeof v === 'number' && Object.is(v, -0)) return num(v);
  let a = constCache.get(v);
  if (!a) {
    constCache.set(v, a = typeof v === 'string' ? strings([ v ]) : typeof v === 'symbol' ? new AV(SYM) : typeof v === 'bigint' ? new AV(BIG, v, v) : num(v));
    if (typeof v === 'symbol') a.sym = v;
  }
  return a;
};

const IS_UNDEFINED = { v: undefined }, IS_NULL = { v: null }, IS_TRUE = { v: true }, IS_FALSE = { v: false };
// null when it varies
export const constOf = a => {
  if (a.o.length) return null;
  switch (a.f) {
    case U: return IS_UNDEFINED;
    case N: return IS_NULL;
    case T: return IS_TRUE;
    case F: return IS_FALSE;
    case S: return a.s?.length === 1 ? { v: a.s[0] } : null;
    case I: case D: return a.lo === a.hi ? { v: a.lo } : null;
    case NAN: return { v: NaN };
    case BIG: return typeof a.lo === 'bigint' && a.lo === a.hi ? { v: a.lo } : null;
  }
  return null;
};

export const isStatic = a => !isBot(a) && (constOf(a) !== null || a.sym !== null || a.f === 0 && a.o.length === 1 && (a.inst ?? a.o[0].single) != null);

// names of private elements start with \0, a program's can too
export const isPrivate = key => typeof key === 'string' && key[0] === '\0' && key[1] !== '@' && /^\0\d+#/.test(key);
const symbolNames = new Map(), namedSymbols = new Map();
export const symbolName = s => {
  let k = symbolNames.get(s);
  if (!k) {
    symbolNames.set(s, k = `\0@${symbolNames.size} ${s.description ?? ''}`);
    namedSymbols.set(k, s);
  }
  return k;
};
export const isSymbolName = key => typeof key === 'string' && key[0] === '\0' && key[1] === '@' && namedSymbols.has(key);
export const keyText = key => isSymbolName(key) ? `Symbol(${symbolOf(key).description ?? ''})` : isPrivate(key) ? key.slice(key.indexOf('#')) : key;
export const nameOf = key => !isSymbolName(key) ? key : symbolOf(key).description ? `[${symbolOf(key).description}]` : '';
export const symbolOf = key => namedSymbols.get(key);
export const isTyped = c => !c.loose && !c.realm && c.kind !== 'native' && c.kind !== 'host' && c.kind !== 'error';
// functions that come with a prototype for what they make
export const hasPrototype = x => x.kind === 'func' && !!(x.fn?.prototyped || x.fn?.generator);
// general objects of none of the language's own kinds, nearly always plain ones
export const isPlain = av => !av.f && av.o.length > 0 && av.o.every(x => x.kind === 'object' && !isTyped(x));
const unseen = c => !c.leaked && (!c.realm || c.kind !== 'native');
const apart = o => o.every(unseen) ? o : (hooks.blurred?.(o), o.filter(unseen));

const joinObjs = (a, b) => {
  if (a === b || b.length === 0) return a;
  if (a.length === 0) return b;
  const out = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (j >= b.length || (i < a.length && a[i].id < b[j].id)) out.push(a[i++]);
      else if (i >= a.length || b[j].id < a[i].id) out.push(b[j++]);
      else { out.push(a[i++]); j++; }
  }
  return out.length === a.length ? a : out.length === b.length ? b : out;
};

// least upper bound, a itself when it covers b
export const join = (a, b) => {
  if (a === b || isBot(b)) return a;
  if (isBot(a)) return b;
  if (a.sym) { hooks.mixed?.(a.sym); a = SYMBOL; }
  if (b.sym) { hooks.mixed?.(b.sym); b = SYMBOL; }
  let f = a.f | b.f;
  let lo = 0, hi = 0;
  const an = a.f & (I | D), bn = b.f & (I | D);
  if (an && bn) { lo = Math.min(a.lo, b.lo); hi = Math.max(a.hi, b.hi); }
    else if (an) { lo = a.lo; hi = a.hi; }
    else if (bn) { lo = b.lo; hi = b.hi; }
    else if (f & BIG) {
      const x = a.f & BIG ? a : b, y = b.f & BIG ? b : a;
      if (isBig(x.lo) && isBig(y.lo)) lo = x.lo < y.lo ? x.lo : y.lo;
      if (isBig(x.hi) && isBig(y.hi)) hi = x.hi > y.hi ? x.hi : y.hi;
    }
  let s = null;
  if (a.f & S && b.f & S) {
    if (a.s && b.s) {
      if (a.s === b.s) s = a.s;
      else {
        const all = new Set(a.s);
        for (const x of b.s) all.add(x);
        s = all.size === a.s.length ? a.s : all.size > MAX_TEXTS ? null : [ ...all ].sort();
      }
    }
  } else s = a.f & S ? a.s : b.s;
  const text = s === null && f & S ? factsOf(a) & factsOf(b) : 0;
  let o = f & O ? joinObjs(apart(a.o), apart(b.o)) : joinObjs(a.o, b.o);
  if (o.length > MAX_CLASSES && !hooks.room(o, MAX_CLASSES)) {
    const rest = o.filter(x => x.kind !== 'error');
    if (rest.length < o.length - 1 && rest.length <= MAX_CLASSES) {
      hooks.lost(o.filter(x => x.kind === 'error'));
      o = rest;
    } else {
      // others met later can still be told apart
      hooks.lost(o);
      o = NO_OBJS;
    }
    f |= O;
  }
  const inst = o.length !== 1 ? null : a.o.length === 0 ? b.inst : b.o.length === 0 ? a.inst : a.inst === b.inst ? a.inst : null;
  const least = !(f & O) && (a.least || b.least) ? Math.min(leastOf(a), leastOf(b)) : 0;
  if (f === a.f && lo === a.lo && hi === a.hi && s === a.s && o === a.o && inst === a.inst && text === a.text && least === a.least) return a;
  return atLeast(new AV(f, lo, hi, s, o, inst, text), least);
};

const HIGH = [ 0, 1, 2 ** 8, 2 ** 16, 2 ** 28, 2 ** 30, 2 ** 31 - 1, 2 ** 32 - 1, MAX_INT, Infinity ];
const LOW = [ 0, -1, -(2 ** 16), -(2 ** 31), -MAX_INT, -Infinity ];
const BIG_HIGH = [ 0n, 1n, 2n ** 8n, 2n ** 16n, 2n ** 31n - 1n, 2n ** 32n - 1n, 2n ** 53n, 2n ** 62n - 1n, 2n ** 63n - 1n, 2n ** 64n - 1n ];
const BIG_LOW = [ 0n, -1n, -(2n ** 31n), -(2n ** 53n), -(2n ** 62n), -(2n ** 63n) ];
// jumps to the next of these, so fixpoints end
export const widen = (old, a) => {
  if (a.least < old.least) a = atLeast(a, 0);
  const big = isBig(a.lo) || isBig(a.hi);
  if (!big && !(old.f & a.f & (I | D))) return a;
  const lo = a.lo < old.lo && (!big || isBig(old.lo) && isBig(a.lo)) ? (big ? BIG_LOW : LOW).find(x => x <= a.lo) ?? 0 : a.lo;
  const hi = a.hi > old.hi && (!big || isBig(old.hi) && isBig(a.hi)) ? (big ? BIG_HIGH : HIGH).find(x => x >= a.hi) ?? 0 : a.hi;
  return lo === a.lo && hi === a.hi ? a : atLeast(new AV(a.f, lo, hi, a.s, a.o, a.inst, a.text), a.least);
};

export const withFlags = (a, keep, objs = a.o) => {
  const f = a.f & keep;
  if (f === a.f && objs === a.o) return a;
  if (f === 0 && objs.length === 0) return BOT;
  const n = f & (a.f & (I | D) || BIG);
  return atLeast(new AV(f, n ? a.lo : 0, n ? a.hi : 0, f & S ? a.s : null, objs, objs.length === 1 ? a.inst : null, f & S ? a.text : 0), a.least && objs.some(isBuffer) ? a.least : 0);
};
const ALL = -1;
export const without = (a, flags) => withFlags(a, ALL & ~flags);
// whether it covers b. some object can be any that is known everywhere
export const covers = (a, b) => {
  if (a.f & O) a = withFlags(a, ALL, apart(a.o));
  if (a.inst && a.inst === a.o[0].single) a = join(a, objOf(a.o[0])); // says no more than the class
  return join(a, b) === a;
};

const notZero = a => isBig(a.lo) && a.lo > 0n || isBig(a.hi) && a.hi < 0n;
export const mayTrue = a => a.o.length > 0 || (a.f & (T | ARGS | O | SYM)) !== 0 || (a.f & BIG) !== 0 && !(a.lo === 0n && a.hi === 0n) ||
  ((a.f & (I | D)) !== 0 && (a.lo !== 0 || a.hi !== 0)) || ((a.f & S) !== 0 && (!a.s || a.s.some(x => x !== '')));
export const mayFalse = a => (a.f & (NIL | F | NAN)) !== 0 || (a.f & BIG) !== 0 && !notZero(a) || ((a.f & (I | D)) !== 0 && a.lo <= 0 && a.hi >= 0) || ((a.f & S) !== 0 && (!a.s || a.s.includes('')));

export const toNumber = a => {
  let out = withFlags(a, NUM | NZ, NO_OBJS);
  if (a.f & U || a.f & ARGS) out = join(out, num(NaN));
  if (a.f & (N | F)) out = join(out, num(0));
  if (a.f & T) out = join(out, num(1));
  if (a.f & S) {
    if (a.s) for (const x of a.s) out = join(out, num(Number(x)));
      else out = join(out, NUMBER);
  }
  if (a.o.length || a.f & O) out = join(out, NUMBER);
  return out;
};

const range = (lo, hi, f) => {
  if (lo !== lo || hi !== hi) { lo = -Infinity; hi = Infinity; }
  return new AV(f, lo, hi);
};
const isInt = a => (a.f & D) === 0;
const PRACTICAL = 16;
// keeps counting away from 2^53
const NEAR = MAX_INT - 2 ** 48;
const near = (lo, hi) => hi > NEAR && hi <= MAX_INT || lo < -NEAR && lo >= -MAX_INT ? D : 0;
const nextMask = x => 2 ** (32 - Math.clz32(x)) - 1;
const toInt32 = a => {
  if (a.f & (I | D) && a.lo >= -(2 ** 31) && a.hi <= 2 ** 31 - 1) {
    const r = int(Math.trunc(a.lo) + 0, Math.trunc(a.hi) + 0);
    return a.f & NAN ? join(r, num(0)) : r;
  }
  return a.f & (I | D) ? INT32 : num(0);
};

export const arith = (op, a, b) => {
  const ca = constOf(a), cb = constOf(b);
  if (ca && cb) return constAV(fold(op, ca.v, cb.v));
  const nan = (a.f | b.f) & NAN;
  switch (op) {
    case '&': case '|': case '^': case '<<': case '>>': case '>>>': {
      const x = toInt32(a), y = toInt32(b);
      const cx = constOf(x), cy = constOf(y);
      if (cx && cy) return constAV(fold(op, cx.v, cy.v));
      switch (op) {
        case '&':
          if (x.lo >= 0 && y.lo >= 0) return int(0, Math.min(x.hi, y.hi));
          if (x.lo >= 0) return int(0, x.hi);
          if (y.lo >= 0) return int(0, y.hi);
          return INT32;
        case '|': case '^':
          return x.lo >= 0 && y.lo >= 0 ? int(0, nextMask(x.hi | y.hi)) : INT32;
        case '<<': {
          if (!cy) return INT32;
          const m = 2 ** (cy.v & 31), lo = x.lo * m, hi = x.hi * m;
          return lo >= -(2 ** 31) && hi <= 2 ** 31 - 1 ? int(lo, hi) : INT32;
        }
        case '>>':
          if (cy) return int(x.lo >> cy.v, x.hi >> cy.v);
          return x.lo >= 0 ? int(0, x.hi) : INT32;
        case '>>>':
          if (x.lo >= 0) return cy ? int(x.lo >>> cy.v, x.hi >>> cy.v) : int(0, x.hi);
          return cy && (cy.v & 31) ? int(0, (2 ** 32 - 1) / 2 ** (cy.v & 31) | 0) : UINT32;
      }
    }
  }
  // NaN ** 0 is 1
  if (op === '**' && b.f & (I | D)) return NUMBER;
  if (!(a.f & (I | D)) || !(b.f & (I | D))) return num(NaN);
  const ints = isInt(a) && isInt(b);
  const kind = ints ? I : I | D;
  const inf = !Number.isFinite(a.lo) || !Number.isFinite(a.hi) || !Number.isFinite(b.lo) || !Number.isFinite(b.hi);
  switch (op) {
    case '+': case '-': {
      let lo = op === '+' ? a.lo + b.lo : a.lo - b.hi, hi = op === '+' ? a.hi + b.hi : a.hi - b.lo;
      // counting past 2^53 takes days
      const steps = ints && (Math.max(Math.abs(b.lo), Math.abs(b.hi)) <= PRACTICAL || Math.max(Math.abs(a.lo), Math.abs(a.hi)) <= PRACTICAL);
      if (steps) {
        if (lo >= -MAX_INT - PRACTICAL && hi > -MAX_INT) lo = Math.max(lo, -MAX_INT);
        if (hi <= MAX_INT + PRACTICAL && lo < MAX_INT) hi = Math.min(hi, MAX_INT);
      }
      return range(lo, hi, kind | (steps ? 0 : near(lo, hi)) | nan | (inf ? NAN : 0) | (a.f & NZ && (op === '-' || b.f & NZ) ? NZ : 0));
    }
    case '*': {
      const c = [ a.lo * b.lo, a.lo * b.hi, a.hi * b.lo, a.hi * b.hi ];
      const zero = x => x.lo <= 0 && x.hi >= 0;
      const nz = (a.f | b.f) & NZ || zero(a) && b.lo < 0 || zero(b) && a.lo < 0;
      const lo = Math.min(...c), hi = Math.max(...c);
      return range(lo, hi, kind | near(lo, hi) | nan | (inf ? NAN : 0) | (nz || !ints ? NZ : 0));
    }
    case '/': {
      const z = b.lo <= 0 && b.hi >= 0;
      if (!z && !inf) {
        const c = [ a.lo / b.lo, a.lo / b.hi, a.hi / b.lo, a.hi / b.hi ];
        return range(Math.min(...c), Math.max(...c), I | D | nan | NZ);
      }
      return range(-Infinity, Infinity, I | D | NAN | NZ);
    }
    case '%': {
      const m = Math.max(Math.abs(b.lo), Math.abs(b.hi)) - (ints ? 1 : 0);
      const z = (b.lo <= 0 && b.hi >= 0) || !Number.isFinite(a.lo) || !Number.isFinite(a.hi);
      return range(a.lo < 0 ? Math.max(a.lo, -m) : 0, a.hi > 0 ? Math.min(a.hi, m) : 0, kind | nan | (z ? NAN : 0) | (a.lo < 0 || a.f & NZ ? NZ : 0));
    }
  }
  throw new Error(op);
};

// a / b where nothing is left, see exactly in build.js. When there is a from, that's only sure for whole numbers from there on that aren't divided by 0
export const quotient = (a, b, from) => {
  if (!(a.f & (I | D)) || b.f & ~(I | NZ) || constOf(a) && constOf(b)) return null;
  if (from !== null && (a.f & ~(I | NZ) || a.lo < from || a.hi > MAX_INT || b.lo <= 0 && b.hi >= 0)) return null;
  const most = Math.max(-a.lo, a.hi), least = b.lo || 1, top = b.hi || -1;
  const c = least > 0 || top < 0 ? [ a.lo / least, a.lo / top, a.hi / least, a.hi / top ] : [ -most, most ];
  const lo = Math.ceil(Math.min(...c)) + 0, hi = Math.floor(Math.max(...c)) + 0;
  return lo > hi ? null : range(lo, hi, I | (a.f & NZ || b.lo < 0 && a.lo <= 0 && a.hi >= 0 ? NZ : 0));
};

export const fold = (op, a, b) => {
  switch (op) {
    case '+': return a + b;
    case '-': return a - b;
    case '*': return a * b;
    case '/': return a / b;
    case '%': return a % b;
    case '**': return a ** b;
    case '&': return a & b;
    case '|': return a | b;
    case '^': return a ^ b;
    case '<<': return a << b;
    case '>>': return a >> b;
    case '>>>': return a >>> b;
    case '<': return a < b;
    case '>': return a > b;
    case '<=': return a <= b;
    case '>=': return a >= b;
    case '===': return a === b;
    case '!==': return a !== b;
    case '==': return a == b;
    case '!=': return a != b;
  }
  throw new Error(op);
};

const bits = x => x.toString(16).length * 4;
const LARGEST = 4096;
// null for what throws or takes long
export const foldBig = (op, a, b) => {
  if (op === '>>>' || (op === '/' || op === '%') && b === 0n) return null;
  if (op === '**' ? b < 0n || b > LARGEST || bits(a) * Number(b) > 2 * LARGEST : (op === '<<' || op === '>>') && (b > LARGEST || b < -LARGEST)) return null;
  const r = fold(op, a, b);
  return bits(r) > LARGEST ? null : r;
};
const FAR = 2n ** 130n;
// null for no end, further out they are of no use
export const bigint = (lo, hi) => {
  if (lo !== null && lo === hi) return constAV(lo);
  const from = lo === null || lo < -FAR ? 0 : lo > FAR ? FAR : lo, to = hi === null || hi > FAR ? 0 : hi < -FAR ? -FAR : hi;
  return isBig(from) || isBig(to) ? new AV(BIG, from, to) : BIGINT;
};
// where the range of a big integer ends, null when nobody knows
export const endsOf = a => [ isBig(a.lo) ? a.lo : null, isBig(a.hi) ? a.hi : null ];
const least = (a, b) => a < b ? a : b, most = (a, b) => a > b ? a : b;
// of two ends the one that says more
const lower = (x, y) => isBig(x) && isBig(y) ? least(x, y) : isBig(x) ? x : y, higher = (x, y) => isBig(x) && isBig(y) ? most(x, y) : isBig(x) ? x : y;
const under = (x, y) => isBig(x) && isBig(y) && x < y, upTo = (x, y) => isBig(x) && isBig(y) && x <= y;
// all bits up to the highest one of it
const maskOf = x => x > 0n ? (1n << BigInt(x.toString(2).length)) - 1n : 0n;
// -(2 ** n), at most x
const maskBelow = x => -maskOf(-x - 1n) - 1n;
const bigEnds = (op, [ a, b ], [ c, d ]) => {
  const has = x => x !== null, up = has(a) && a >= 0n, right = has(c) && c >= 0n;
  switch (op) {
    case '+': return [ has(a) && has(c) ? a + c : null, has(b) && has(d) ? b + d : null ];
    case '-': return [ has(a) && has(d) ? a - d : null, has(b) && has(c) ? b - c : null ];
    case '*':
      if (has(a) && has(b) && has(c) && has(d)) return [ [ a * d, b * c, b * d ].reduce(least, a * c), [ a * d, b * c, b * d ].reduce(most, a * c) ];
      return [ up && right ? a * c : null, null ];
    case '/':
      if (right) {
        const x = most(c, 1n), y = has(d) ? most(d, 1n) : null;
        return [ up ? y ? a / y : 0n : has(a) ? a / x : null, !has(b) ? null : b >= 0n ? b / x : y ? b / y : 0n ];
      }
      return has(a) && has(b) ? [ -most(-a, b), most(-a, b) ] : [ null, null ];
    case '%': {
      const m = has(c) && has(d) ? most(most(-c, d) - 1n, 0n) : null;
      return [ up ? 0n : has(a) ? has(m) ? most(a, -m) : a : has(m) ? -m : null, !has(b) ? m : b <= 0n ? 0n : has(m) ? least(b, m) : b ];
    }
    case '**': return [ up ? least(a, 1n) : null, up && has(b) && right && has(d) && d <= 128n && BigInt(b.toString(2).length) * d <= 130n ? most(b ** d, 1n) : null ];
    case '&': return [ up || right ? 0n : has(a) && has(c) ? maskBelow(least(a, c)) : null, up && right ? has(b) && has(d) ? least(b, d) : b ?? d : up ? b : right ? d : has(b) && has(d) ? most(b, d) : null ];
    case '|': return [ up && right ? most(a, c) : has(a) && has(c) ? least(a, c) : null, has(b) && b < 0n || has(d) && d < 0n ? -1n : has(b) && has(d) ? maskOf(most(b, d)) : null ];
    case '^': {
      const top = has(b) && has(d) ? maskOf(most(b, d)) : null;
      if (up && right) return [ 0n, top ];
      if (!has(top) || !has(a) || !has(c)) return [ null, null ];
      const m = most(top, -maskBelow(least(least(a, c), -1n)) - 1n);
      return [ -m - 1n, m ];
    }
    case '<<':
      if (right && has(d) && d <= 1024n) return [ has(a) ? up ? a << c : a << d : null, has(b) ? b >= 0n ? b << d : b << c : null ];
      break;
    case '>>':
      if (right) return [ up ? has(d) ? a >> d : 0n : has(a) ? a >> c : null, !has(b) ? null : b >= 0n ? b >> c : has(d) ? b >> d : -1n ];
      break;
    default: return [ null, null ];
  }
  // in whatever direction
  return [ up ? 0n : null, has(b) && b <= 0n ? 0n : null ];
};
export const bigArith = (op, a, b) => {
  a = withFlags(a, BIG, NO_OBJS);
  b = withFlags(b, BIG, NO_OBJS);
  const x = constOf(a), y = constOf(b), r = x && y ? foldBig(op, x.v, y.v) : null;
  return r === null ? bigint(...bigEnds(op, endsOf(a), endsOf(b))) : constAV(r);
};
// no big integer is both of them
const neverSame = (a, b) => !((a.f | b.f) & (I | D)) && (under(a.hi, b.lo) || under(b.hi, a.lo));

// null for either
// functions of the language that were found under a name only known at runtime
const mayBe = (x, v) => x.kind === 'native' && v.o.some(y => y.kind === 'native' && (x.some || y.some || oneFunction(x.native, y.native)));
// typed arrays have their methods from one place
const shared = name => name?.replace(/^\w+Array\./, '');
export const oneFunction = (x, y) => x !== y && shared(x) !== x && shared(y) !== y && shared(x) === shared(y);
// the objects that can be in a and in b. An unknown one can only be one that others know as well
const common = (a, b) => {
  if (b.f & O) return a.o;
  if (a.f & O) return b.o.filter(x => x.realm || x.leaked || a.o.includes(x));
  const some = v => v.o.some(x => x.some), r = a.o.filter(x => b.o.includes(x) || x.kind === 'native' && (some(b) || mayBe(x, b)));
  return joinObjs(r.length === a.o.length ? a.o : r, some(a) ? b.o.filter(x => x.kind === 'native' && !x.some) : NO_OBJS);
};
export const compare = (op, a, b) => {
  const ca = constOf(a), cb = constOf(b);
  if (ca && cb) return fold(op, ca.v, cb.v);
  if (op === '===' || op === '!==' || op === '==' || op === '!=') {
    const r = equal(op.length === 2, a, b);
    return r === null ? null : r === (op[0] === '=');
  }
  let r = null;
  if ((a.f | b.f) & BIG && !((a.f | b.f) & ~(BIG | U)) && !a.o.length && !b.o.length) {
    if (!(a.f & b.f & BIG)) return false;
    switch (op) {
      case '<': r = under(a.hi, b.lo) ? true : upTo(b.hi, a.lo) ? false : null; break;
      case '>': r = under(b.hi, a.lo) ? true : upTo(a.hi, b.lo) ? false : null; break;
      case '<=': r = upTo(a.hi, b.lo) ? true : under(b.hi, a.lo) ? false : null; break;
      case '>=': r = upTo(b.hi, a.lo) ? true : under(a.hi, b.lo) ? false : null; break;
    }
    return r === true && (a.f | b.f) & U ? null : r;
  }
  if ((a.f | b.f) & (S | O | BIG | SYM) || a.o.length || b.o.length) return null;
  const x = toNumber(a), y = toNumber(b);
  if (!(x.f & (I | D)) || !(y.f & (I | D))) return false;
  switch (op) {
    case '<': r = x.hi < y.lo ? true : x.lo >= y.hi ? false : null; break;
    case '>': r = x.lo > y.hi ? true : x.hi <= y.lo ? false : null; break;
    case '<=': r = x.hi <= y.lo ? true : x.lo > y.hi ? false : null; break;
    case '>=': r = x.lo >= y.hi ? true : x.hi < y.lo ? false : null; break;
  }
  return r === true && (x.f | y.f) & NAN ? null : r;
};
const equal = (loose, a, b) => {
  if (a.sym && b.sym) return a.sym === b.sym;
  const f = a.f | b.f;
  if (onlyBig(a) && onlyBig(b)) return neverSame(a, b) ? false : null;
  if (f & (O | BIG | SYM)) {
    if (loose) return null;
    const obj = x => x.f & O || x.o.length;
    if (f & O && obj(a) && obj(b) || a.f & b.f & SYM || a.f & b.f & BIG && !neverSame(a, b)) return null;
  }
  if (a.o.length === 1 && b.o.length === 1 && !a.f && !b.f && a.inst && a.inst === b.inst) return true;
  if (!a.o.length && !b.o.length && a.f === b.f && (a.f === U || a.f === N || a.f === T || a.f === F)) return true;
  if (loose) {
    if ((a.f & ~NIL) === 0 && !a.o.length && (b.f & ~NIL) === 0 && !b.o.length) return true;
    if (a.f & NIL && b.f & NIL) return null;
    if ((a.f & ~NIL) === 0 && !a.o.length) return false; // null against no null
    if ((b.f & ~NIL) === 0 && !b.o.length) return false;
    const prims = f => f & (NUM | BOOL | S);
    if (prims(a.f) || prims(b.f)) {
      if (prims(a.f) & (NUM) && prims(b.f) & NUM && prims(a.f) === (prims(a.f) & NUM) && prims(b.f) === (prims(b.f) & NUM) && !a.o.length && !b.o.length) return a.hi < b.lo || a.lo > b.hi ? false : null;
      if (prims(a.f) === S && prims(b.f) === S && !a.o.length && !b.o.length && a.s && b.s && !a.s.some(x => b.s.includes(x))) return false;
      return null;
    }
  } else {
    if (a.f & b.f & (NIL | BOOL)) return null;
    if (a.f & (I | D) && b.f & (I | D) && !(a.hi < b.lo || a.lo > b.hi)) return null;
    if (a.f & b.f & S && !(a.s && b.s && !a.s.some(x => b.s.includes(x)))) return null;
  }
  if (a.o.length && b.o.length) {
    const ids = new Set(a.o);
    if (b.o.some(x => ids.has(x))) return a.inst && b.inst && a.inst !== b.inst ? false : null;
    if (a.o.some(x => mayBe(x, b))) return null;
  }
  return false;
};

const NOT = { __proto__: null, '!<': '>=', '!<=': '>', '!>': '<=', '!>=': '<' };
export const refine = (how, a, b) => {
  switch (how) {
    case 'truthy': {
      let r = without(a, NIL | F | NAN | NZ);
      if (r.f & S && r.s?.includes('')) r = new AV(r.f, r.lo, r.hi, r.s.filter(x => x !== ''), r.o, r.inst);
      if (r.f & (I | D) && r.f & I && !(r.f & D)) {
        if (r.lo === 0 && r.hi === 0) return without(r, I | D);
        if (r.lo === 0) r = new AV(r.f, 1, r.hi, r.s, r.o, r.inst);
          else if (r.hi === 0) r = new AV(r.f, r.lo, -1, r.s, r.o, r.inst);
      }
      if (r.lo === 0n) return r.hi === 0n ? without(r, BIG) : new AV(r.f, 1n, r.hi, r.s, r.o, r.inst);
      return r.hi === 0n ? new AV(r.f, r.lo, -1n, r.s, r.o, r.inst) : r;
    }
    case 'falsy': {
      let r = withFlags(a, ~(T | O | SYM | ARGS), NO_OBJS);
      if (r.f & S) r = r.s && !r.s.includes('') ? without(r, S) : new AV(r.f, r.lo, r.hi, [ '' ], NO_OBJS);
      if (r.f & (I | D)) r = r.lo > 0 || r.hi < 0 ? without(r, I | D) : new AV(r.f & ~D | I, 0, 0, r.s, NO_OBJS);
        else if (r.f & BIG) r = notZero(r) ? without(r, BIG) : new AV(r.f, 0n, 0n, r.s, NO_OBJS);
      return r;
    }
    case '===': case '==': {
      const loose = how === '==';
      if ((b.f & ~NIL) === 0 && !b.o.length) return withFlags(a, loose ? NIL : b.f, NO_OBJS);
      if (a.sym && b.sym) return a.sym === b.sym ? a : BOT;
      if (loose) return a;
      if (b.sym) return a.f & SYM ? b : BOT;
      let r = withFlags(a, (b.f & NUM ? b.f | NUM | NZ : b.f) & ~NAN, common(a, b));
      if (r.f & (I | D) && !(b.f & (I | D))) r = without(r, I | D | NZ);
      if (r.f & (I | D)) {
        const lo = Math.max(r.lo, b.lo), hi = Math.min(r.hi, b.hi);
        r = lo > hi ? without(r, I | D | NZ) : new AV(r.f, lo, hi, r.s, r.o, r.inst);
      }
      if (r.f & BIG && !((r.f | b.f) & (I | D)) && (isBig(b.lo) || isBig(b.hi))) {
        const lo = higher(r.lo, b.lo), hi = lower(r.hi, b.hi);
        r = under(hi, lo) ? without(r, BIG) : new AV(r.f, lo, hi, r.s, r.o, r.inst);
      }
      if (r.f & S && b.s) {
        const s = r.s ? r.s.filter(x => b.s.includes(x)) : b.s;
        r = s.length ? new AV(r.f, r.lo, r.hi, s, r.o, r.inst) : without(r, S);
      }
      if (r.o.length === 1) {
        const inst = b.inst ?? (r.o[0] === a.o[0] ? a.inst : null);
        if (inst !== r.inst) r = new AV(r.f, r.lo, r.hi, r.s, r.o, inst);
      }
      return r;
    }
    case '!==': case '!=': {
      if ((b.f & ~NIL) === 0 && !b.o.length) return without(a, how === '!=' ? NIL : b.f === U || b.f === N ? b.f : 0);
      if (how === '!==' && !b.o.length && (b.f === T || b.f === F)) return without(a, b.f);
      if (a.sym && a.sym === b.sym) return BOT;
      const c = constOf(b);
      if (c && typeof c.v === 'number' && a.f & I && !(a.f & D) && a.lo < a.hi) {
        if (a.lo === c.v) return new AV(a.f, a.lo + 1, a.hi, a.s, a.o, a.inst);
        if (a.hi === c.v) return new AV(a.f, a.lo, a.hi - 1, a.s, a.o, a.inst);
      }
      if (c && isBig(c.v) && (a.lo === c.v || a.hi === c.v)) return a.lo === a.hi ? without(a, BIG) : a.lo === c.v ? new AV(a.f, a.lo + 1n, a.hi, a.s, a.o, a.inst) : new AV(a.f, a.lo, a.hi - 1n, a.s, a.o, a.inst);
      if (c && typeof c.v === 'string' && a.f & S && a.s?.includes(c.v)) return a.s.length === 1 ? without(a, S) : new AV(a.f, a.lo, a.hi, a.s.filter(x => x !== c.v), a.o, a.inst);
      return a;
    }
    case '<': case '<=': case '>': case '>=': case '!<': case '!<=': case '!>': case '!>=': {
      const other = toNumber(b), neg = how[0] === '!';
      if (a.f & b.f & BIG && !((a.f | b.f) & ~(neg ? BIG : BIG | U)) && !a.o.length && !b.o.length) {
        const op = neg ? NOT[how] : how;
        let { lo, hi } = a;
        if (op[0] === '<' && isBig(b.hi)) hi = lower(hi, op === '<' ? b.hi - 1n : b.hi);
        if (op[0] === '>' && isBig(b.lo)) lo = higher(lo, op === '>' ? b.lo + 1n : b.lo);
        return under(hi, lo) ? BOT : new AV(BIG, lo, hi);
      }
      if (b.f & (S | BIG) || b.o.length || !(other.f & (I | D))) return a;
      let r = a;
      if (!neg) {
        if (a.f & (S | ARGS | O | BIG | SYM) || a.o.length) return a;
        r = without(a, U | NAN);
      } else if ((a.f & ~(I | D | NZ)) !== 0 || other.f & NAN || a.o.length) return a;
      if (!(r.f & (I | D))) return r;
      let op = neg ? NOT[how] : how;
      const one = isInt(r) && isInt(other) ? 1 : 0;
      let { lo, hi } = r;
      if (op === '<') hi = Math.min(hi, other.hi - one);
      if (op === '<=') hi = Math.min(hi, other.hi);
      if (op === '>') lo = Math.max(lo, other.lo + one);
      if (op === '>=') lo = Math.max(lo, other.lo);
      if (lo > hi) return without(r, I | D | NZ);
      return new AV(lo > 0 || hi < 0 ? r.f & ~NZ : r.f, lo, hi, r.s, r.o, r.inst);
    }
    case 'typeof': case '!typeof': {
      const c = constOf(b);
      if (!c) return a;
      const is = { undefined: U, boolean: BOOL, number: NUM | NZ, string: S, bigint: BIG, symbol: SYM, object: N | O | ARGS, function: O }[c.v] ?? 0;
      const fn = x => x.kind === 'func' || x.kind === 'native' || x.kind === 'host' && x.callable;
      const objs = c.v === 'object' ? a.o.filter(x => !fn(x)) : c.v === 'function' ? a.o.filter(fn) : NO_OBJS;
      if (how === 'typeof') return withFlags(a, is, objs.length === a.o.length ? a.o : objs);
      const rest = a.o.filter(x => !objs.includes(x));
      return withFlags(a, ~is | O, rest.length === a.o.length ? a.o : rest);
    }
  }
  return a;
};

// the C type and size, what it can be and how it is kept
const element = (c, size, lo, hi, rep = 'i32') => ({ c, size, av: lo === undefined ? NUMBER : new AV(I, lo, hi), rep });
export const C_TYPES = { __proto__: null, u8: 'unsigned char', i8: 'signed char', u16: 'unsigned short', i16: 'short', u32: 'u32', i32: 'i32', f32: 'float', f64: 'double', i64: 'i64', u64: 'u64' };
export const MAX_LENGTH = 4e8;
export const ELEMENTS = {
  __proto__: null,
  Uint8Array: element('u8', 1, 0, 255), Uint8ClampedArray: element('u8', 1, 0, 255), Int8Array: element('i8', 1, -128, 127),
  Uint16Array: element('u16', 2, 0, 65535), Int16Array: element('i16', 2, -32768, 32767),
  Int32Array: element('i32', 4, -(2 ** 31), 2 ** 31 - 1), Uint32Array: element('u32', 4, 0, 2 ** 32 - 1, 'i64'),
  Float32Array: element('f32', 4, undefined, undefined, 'f64'), Float64Array: element('f64', 8, undefined, undefined, 'f64')
};
const BIG_ELEMENTS = {
  __proto__: null,
  BigInt64Array: { c: 'i64', size: 8, av: new AV(BIG, -(2n ** 63n), 2n ** 63n - 1n), rep: 'bi' }, BigUint64Array: { c: 'u64', size: 8, av: new AV(BIG, 0n, 2n ** 64n - 1n), rep: 'bu' }
};
export const TYPED = [ ...Object.keys(ELEMENTS), ...Object.keys(BIG_ELEMENTS) ];
export const holdsBigs = type => type in BIG_ELEMENTS;
// whether these typed arrays take v without converting it
export const keeps = (types, v) => !v.o.length && types.every(x => !(v.f & ~(holdsBigs(x) ? BIG : NUM | NZ)));
// only programs that name big integers have the C for them
export const setBigints = on => {
  hooks.bigints = on;
  for (const x in BIG_ELEMENTS) if (on) ELEMENTS[x] = BIG_ELEMENTS[x]; else delete ELEMENTS[x];
};
// gone over in place
export const isWalked = c => c.kind === 'array' || c.kind === 'host' && (c.type === 'Map' || c.type === 'Set' || c.type in ELEMENTS);
export const buffers = av => av.f & ~NIL || !av.o.length || !av.o.every(x => x.kind === 'host' && x.type in ELEMENTS) ? null : [ ...new Set(av.o.map(x => x.type)) ];
