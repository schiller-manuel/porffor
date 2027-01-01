import { AV, U, N, T, F, S, I, D, NAN, NZ, NUM, BOOL, ARGS, O, SYM, BIG, NIL, UNDEF, STRING, NUMBER, BOOLEAN, BIGINT, LENGTH, TIME, ELEMENTS, TYPED, join, constOf, onlyBig, isBot, isTyped, int, withFlags, objOf, bigint, endsOf } from '../analyze/value.js';
import { hintOf, turns, regexOf, groupsAt, isDate, isPoint, asked, ASKS } from '../analyze/natives.js';
import { valueRep, isWord, SIZE, CTYPE } from './layout.js';
import { hex, boxBits } from './heap.js';
import { C, piece, num32 } from './c.js';
import { KIND, ARRAY_B } from './index.js';
import { RX_NONE, textOf, canMatch } from './regex.js';
import { TYPES } from '../types.js';

const ref = (av, code) => ({ av, rep: 'ref', code, effect: true });
const box = (av, code) => ({ av, rep: 'box', code, effect: true });
const string = code => box(STRING, code);
// left to the library
const NONE = { none: true };
const none = () => { throw NONE; };
const madeAt = (b, i, name) => {
  b.a.at = b.c;
  const c = b.a.arrayAt(i.x.node, name);
  return isTyped(c) && c.cid !== undefined ? c : none();
};
const dbl = (code, av = NUMBER) => ({ av, rep: 'f64', code, effect: true });
const i32 = (code, av = LENGTH) => ({ av, rep: 'i32', code, effect: true });
const bool = code => ({ av: BOOLEAN, rep: 'b', code, effect: true });
const big = code => ({ av: BIGINT, rep: 'big', code, effect: true });

const arg = (b, args, k) => args[k] ?? b.em.constV(undefined);
const missing = v => !v || (v.av.f === U && !v.av.o.length);
const position = (b, v) => {
  const x = v ? b.num(v) : b.em.constV(0);
  return x.rep === 'f64' && x.av.f & (D | NAN) ? `d2pos(${x.code})` : b.index(x);
};
const upTo = (b, v, end) => {
  if (missing(v)) return end;
  if (!(v.av.f & U)) return b.f64(v);
  const x = b.temp('u64', b.em.conv(v, 'box'));
  return `(${x} == JV_UNDEFINED_BITS ? ${end} : ${b.f64({ ...v, rep: 'box', code: x })})`;
};
const whole = v => v.rep === 'i32' || v.rep === 'i64' ? `(i64)${v.code}` : null;
const wholes = (b, args, end) => {
  if (missing(args[0])) return null;
  const from = whole(args[0]), to = missing(args[1]) ? `(i64)${end}` : whole(args[1]);
  return from !== null && to !== null ? `${from}, ${to}` : null;
};
const arr = (b, t) => {
  const classes = b.arrays(t.av), slot = classes[0].elem, rep = b.em.rep(slot);
  return { classes, slot, rep, code: b.em.conv(t, 'ref'), kind: KIND[rep], elem: classes.reduce((r, x) => join(r, x.elem.av), classes[0].elem.av) };
};
// a fast version that goes on only with an element
const wanted = (b, i, a) => b.fast && b.v.checks.has(i) && !(b.av(i).f & U) && !isBot(a.elem);

const math1 = { __proto__: null, 'Math.sin': 'sin', 'Math.cos': 'cos', 'Math.tan': 'tan', 'Math.asin': 'asin', 'Math.acos': 'acos', 'Math.atan': 'atan', 'Math.exp': 'exp', 'Math.log': 'log', 'Math.log2': 'log2', 'Math.log10': 'log10', 'Math.cbrt': 'cbrt', 'Math.sinh': 'sinh', 'Math.cosh': 'cosh', 'Math.tanh': 'tanh', 'Math.sqrt': 'js_sqrt' };

const onlyNumber = (b, args) => { const v = arg(b, args, 0); if (v.av.f & ~(NUM | NZ) || v.av.o.length) none(); return v; };
const rounding = (fn, round) => (b, i, t, args) => {
  const x = b.num(arg(b, args, 0));
  if (x.rep !== 'f64') return x;
  const out = new AV(x.av.f & ~D | I | NZ, round(x.av.lo), round(x.av.hi));
  if (!(x.av.f & NAN) && !b.c.nz?.[i.id] && x.av.lo > -(2 ** 52) && x.av.hi < 2 ** 52) {
    const rep = x.av.lo > -(2 ** 31) && x.av.hi < 2 ** 31 - 1 ? 'i32' : 'i64';
    return { av: out, rep, code: `${fn}_${rep}(${x.code})` };
  }
  return dbl(`${fn}_f64(${x.code})`, out);
};
// a number with so many digits. some: how many when nothing says so
const inDigits = (name, least, some) => (b, i, t, args, isNew, key) => {
  const [ n ] = args, number = v => !v.av.o.length && !(v.av.f & ~(NUM | NZ)), call = k => `porf_pack(porf_num_to_${name}(${b.f64(t)}, ${k}))`;
  if (!number(t)) none();
  if (missing(n)) return string(some === null ? b.str(t) : call(some));
  const known = constOf(n.av)?.v;
  if (known !== undefined) return Number.isInteger(known) && known >= least && known <= 100 ? string(call(known)) : none();
  if (!number(n) || n.rep !== 'i32') none();
  const r = b.temp('u64', '0');
  b.line(`if (LIKELY((u32)${n.code} - ${least} < ${101 - least})) ${r} = ${call(n.code)};`);
  b.line('else {');
  b.genericNative(i, key, t, args, false, v => b.line(`${r} = ${b.em.conv(v, 'box')};`));
  b.line('}');
  return string(r);
};
// BigInt.asIntN and asUintN
const wrapped = signed => (b, i, t, args) => {
  const [ n, v ] = args, bits = n && Math.trunc(constOf(n.av)?.v);
  if (!v || !onlyBig(v.av) || !(bits >= 0 && bits <= Number.MAX_SAFE_INTEGER)) none();
  if (!bits || bits > 64) return big(`porf_big_wrap(${bits}., ${b.em.conv(v, 'big')}, ${signed})`);
  const all = 1n << BigInt(bits), av = signed ? bigint(-all / 2n, all / 2n - 1n) : bigint(0n, all - 1n), [ lo, hi ] = endsOf(v.av), left = 64 - bits;
  if (lo !== null && hi !== null && lo >= av.lo && hi <= av.hi) return v;
  const x = b.em.conv(v, 'bu');
  if (signed) return { av, rep: 'bi', code: left ? `((i64)(${x} << ${left}) >> ${left})` : `(i64)${x}` };
  return left ? { av, rep: 'bi', code: `(i64)(${x} & ${hex(all - 1n)})` } : { av, rep: 'bu', code: x };
};

const nil = (b, v) => `if (UNLIKELY(${v.rep === 'ref' ? `${v.code} < 2` : v.rep === 'box' ? `ISNIL(${v.code})` : '1'})) ${b.throwText('TypeError', 'Cannot convert undefined or null to object')}`;
// an array of what objects have, by class. item: what for each value, just the names without
const listed = (own, item, held) => (b, i, t, [ v ]) => {
  b.a.at = b.c;
  const c = b.a.arrayAt(i.x.node, 'listed'), typed = isTyped(c), to = 'x' + b.temps++, av = objOf(c);
  if (v.av.f) b.line(nil(b, v));
  b.line(`${typed ? 'u32' : 'u64'} ${to};`);
  b.split({ ...v, av: withFlags(v.av, 0) }, o => b.dispatch(o.av.o, o.code, c => {
    if (item) return b.ownOf(c, o, own);
    const names = b.a.keysOf(c, [], own);
    return { text: JSON.stringify(names), v: names };
  }, (list, classes) => {
    let all = list;
    if (item && list.some(([ , x ]) => x.getter)) all = list.map(([ k, x ]) => {
      // getters run before anything is made
      if (!x.getter) return [ k, keep(b, x) ];
      const t = 'x' + b.temps++;
      b.line(`u64 ${t};`);
      b.found(i, x, classes, o, x => b.line(`${t} = ${b.em.conv(x, 'box')};`));
      return [ k, { av: b.a.arrayAt(i.x.node, held).elem.av, rep: 'box', code: t } ];
    });
    all = all.map(k => item ? item(b, i, b.em.constV(k[0]), k[1]) : b.em.constV(k));
    if (typed) b.literalArray(c, all, to); else b.line(`${to} = ${general(b, all)};`);
  }), () => {});
  return { av, rep: typed ? 'ref' : 'box', code: to };
};
const general = (b, values) => b.em.conv(b.gen({ type: 'ArrayExpression', elements: b.operands(values) }), 'box');
const keep = (b, x) => b.layout.isConst(x.av) ? x : { ...x, code: b.temp(CTYPE[x.rep], x.code) };
const owns = (b, o, k) => {
  if (o.av.f) b.line(nil(b, o));
  o = { ...o, av: withFlags(o.av, 0) };
  if (k.index && o.av.o.every(x => x.kind === 'array')) {
    const out = b.temp('int', 0);
    b.hasIndex({ ...o, rep: 'ref', code: b.em.conv(o, 'ref') }, k, r => b.line(`${out} = ${r.code};`));
    return bool(out);
  }
  const name = constOf(k.av), own = c => { const v = name ? b.a.ownsAlways(c, String(name.v)) : null; return { text: String(v), v }; };
  if (o.av.o.some(c => own(c).v === null)) return bool(`${b.em.typedHas(o.av)}(${b.em.conv(o, 'box')}, ${b.str(k)})`);
  const out = b.temp('int', 0);
  b.dispatch(o.av.o, b.em.conv(o, 'ref'), own, v => { if (v) b.line(`${out} = 1;`); });
  return bool(out);
};
const extra = (b, text) => { if (!b.em.extra.some(x => x.text === text)) b.em.extra.push({ text }); };
// Array(…) for a list without a layout, as the library makes it
const anyArray = (b, args) => {
  const [ n ] = args;
  if (args.length !== 1 || !(n.av.f & NUM)) return general(b, args);
  extra(b, `
static NOINLINE u32 any_array(jsval n) {
  if (!porf_jv_is_num(n)) return porf_arr_of(1, &n);
  if (UNLIKELY(!(porf_jv_val(n) >= 0 && porf_jv_val(n) <= 4294967295.0 && trunc_f64(porf_jv_val(n)) == porf_jv_val(n)))) ${b.throwText('RangeError', 'Invalid array length')}
  const u32 a = porf_arr_new(0, porf_jv_val(n) <= (PORF_HEAP_LIMIT >> 3) ? (i32)porf_jv_val(n) : 4);
  porf_arr_set_len(a, (u32)porf_jv_num(n));
  return a;
}`);
  return `(${ARRAY_B} | (u64)${b.temp('u32', `any_array(${b.em.conv(n, 'jv')})`)})`;
};
// 1 for the start, 2 for the end
const TRIM = `
static u64 str_trim(u64 s, int ends) {
  u32 a = 0, b = SLEN(s);
  if (ends & 1) while (a < b && is_space(str_unit(s, a))) a++;
  if (ends & 2) while (b > a && is_space(str_unit(s, b - 1))) b--;
  return str_sub(s, a, b);
}`;
const READS = `
static NOINLINE double str_int_far(u64 s, u32 at, u32 n, int radix) { return porf_parse_int(porf_unpack(str_sub(s, at, at + n)), radix); }
static NOINLINE double str_int(u64 s, u32 at, u32 n, int radix) {
  if (LIKELY(!SWIDE(s))) {
    const u8 *p = SCHARS(s) + at, *const end = p + n;
    u64 v;
    if (radix == 10 || radix == 0) {
      const u32 k = porf_read_digits_to(p, end, &v);
      if (k && (k == n || (k < 8 && (p[k] | 32) != 'x'))) return (double)v;
    }
    while (p < end && is_space(*p)) p++;
    const int minus = p < end && *p == '-';
    if (p < end && (*p == '-' || *p == '+')) p++;
    if ((radix | 16) == 16 && end - p > 1 && *p == '0' && (p[1] | 32) == 'x') { p += 2; radix = 16; }
    const u32 by = radix ? radix : 10;
    if (by - 2 > 34) return NAN;
    const u8 *const from = p;
    v = 0;
    if (by == 10) p = porf_read_all(p, end, &v);
    else for (; p < end; p++) {
      const u32 c = *p, d = c - '0' < 10 ? c - '0' : (c | 32) - 'a' < 26 ? (c | 32) - 'a' + 10 : 36;
      if (d >= by) break;
      v = v * by + d;
    }
    if (p == from) return NAN;
    // as many as 64 bits or a double hold exactly
    if (by == 10 ? p - from < 20 : p - from < (by > 10 ? 13 : 19) && v <= 1ull << 53) return minus ? -(double)v : (double)v;
  }
  return str_int_far(s, at, n, radix);
}
static NOINLINE double str_float(u64 s, u32 at, u32 n) {
  double d;
  if (LIKELY(n - 1 < 8 && !SWIDE(s)) && porf_read_short(SCHARS(s) + at, n, &d)) return d;
  const u32 end = at + n;
  while (at < end && is_space(str_unit(s, at))) at++;
  if (!SWIDE(s) && porf_dec(SCHARS(s) + at, SCHARS(s) + end, 0, &d)) return d;
  return porf_str_to_num(porf_unpack(str_sub(s, at, end)), 0);
}`;
// these give 0 for what the library does: other characters than ascii, errors
const CASED = `
static NOINLINE u64 str_cased(u64 s, int upper) {
  const u64 ones = ~0ull / 255, high = ones << 7, from = ones * (upper ? 31 : 63), to = ones * (upper ? 5 : 37);
  const u32 n = SLEN(s);
  if (SWIDE(s)) return 0;
  u64 x, letters;
  for (u32 i = 0;; i += 8) {
    if (i >= n) return s;
    x = str_word(s, i);
    if (n - i < 8) x &= (1ull << (n - i) * 8) - 1;
    if (x & high) return 0;
    letters = (x + from) & ~(x + to) & high;
    if (letters) break;
  }
  const u32 r = str_new(n, 0);
  u8 *const out = MEM + r + 4;
  u64 seen = 0;
  for (u32 i = 0; n > 8 && i < n - 8; i += 8) {
    x = str_word(s, i);
    seen |= x;
    x ^= ((x + from) & ~(x + to) & high) >> 2;
    memcpy(out + i, &x, 8);
  }
  // the last ones once more
  if (n > 8) {
    x = str_word(s, n - 8);
    seen |= x;
    letters = (x + from) & ~(x + to) & high;
  }
  x ^= letters >> 2;
  memcpy(out + (n > 8 ? n - 8 : 0), &x, 8);
  return seen & high ? 0 : STR_B(r, 0);
}`;
const FILLED = `
// times this, up to eight bytes are there as often as eight bytes hold
static const u64 put_again[] = { 0, ${[ 1, 2, 3, 4, 5, 6, 7, 8 ].map(m => `0x${Array.from({ length: Math.ceil(8 / m) }, (_, i) => 1n << BigInt(i * m * 8)).reduce((a, x) => a | x).toString(16)}ull`).join(', ')} };
// n bytes: m of them again and again. 16 more are written
static u8 *put_times(u8 *o, const u8 *from, u32 m, u32 n) {
  u8 *const end = o + n;
  // later on twice as many each time
  const u32 first = UNLIKELY(n > 512) && m <= 128 ? 512 - 512 % m : n;
  u8 *const near = o + first;
  u8 *at = o;
  if (m <= 8) {
    u64 x;
    memcpy(&x, from, 8);
    x = (x & ~0ull >> (64 - m * 8)) * put_again[m];
    if (!(m & (m - 1))) for (; at < near; at += 16) { memcpy(at, &x, 8); memcpy(at + 8, &x, 8); }
    else for (const u32 step = m == 3 ? 6 : m; at < near; at += step * 2) { memcpy(at, &x, 8); memcpy(at + step, &x, 8); }
  } else {
    for (; near - at > m; at += m) put_chars(at, from, m);
    put_chars(at, from, (u32)(near - at));
  }
  for (u32 i = first; i < n; i *= 2) memcpy(o + i, o, n - i < i ? n - i : i);
  return end;
}
// a text again and again, up to n characters
static u8 *put_filling(u8 *o, u64 by, u32 n, int wide) {
  const u32 m = SLEN(by);
  if (!wide || SWIDE(by)) return put_times(o, SCHARS(by), m << wide, n << wide);
  put_wider(o, SCHARS(by), n < m ? n : m);
  return n > m ? put_times(o + m * 2, o, m * 2, (n - m) * 2) : o + n * 2;
}
static NOINLINE u64 str_pad(u64 s, double to, u64 by, int start) {
  const u32 n = SLEN(s);
  if (!(to >= n + 1.0) || !SLEN(by)) return s;
  if (to > PORF_STR_MOST) return 0;
  const u32 all = (u32)to, wide = SWIDE(s & by);
  u8 *o;
  u32 p = str_some(all, wide, &o);
  if (start) o = put_filling(o, by, all - n, wide);
  o = wide ? put_wide(o, s) : put_short(o, s);
  if (!start) put_filling(o, by, all - n, wide);
  if (UNLIKELY(!p)) p = str_kept(all, wide);
  return STR_B(p, wide);
}
static NOINLINE u64 str_repeat(u64 s, double by) {
  const u32 m = SLEN(s), wide = SWIDE(s);
  if (!(by >= 2 && by * m <= PORF_STR_MOST && m)) {
    if (by >= 1 && by < (m ? 2 : 1.0 / 0)) return s;
    return by != by || (by > -1 && by < 1) ? EMPTY_B : 0;
  }
  const u32 n = m * (u32)by;
  u8 *o;
  u32 p = str_some(n, wide, &o);
  put_times(o, SCHARS(s), m << wide, n << wide);
  if (UNLIKELY(!p)) p = str_kept(n, wide);
  return STR_B(p, wide);
}`;
// whether t is in s at a place where there is room for it
const THERE = `
static NOINLINE int str_there_slow(u64 s, u32 at, u64 t) {
  const u32 m = SLEN(t);
  if (SWIDE(s) == SWIDE(t)) return !memcmp(SCHARS(s) + ((size_t)at << SWIDE(s)), SCHARS(t), (size_t)m << SWIDE(s));
  for (u32 i = 0; i < m; i++) if (str_unit(s, at + i) != str_unit(t, i)) return 0;
  return 1;
}
static inline __attribute__((always_inline)) int str_there(u64 s, u32 at, u64 t) {
  const u32 m = SLEN(t);
  if (UNLIKELY(SWIDE(s & t))) return str_there_slow(s, at, t);
  if ((str_word(s, at) ^ str_word(t, 0)) & (m < 8 ? (1ull << m * 8) - 1 : ~0ull)) return 0;
  return m <= 8 || str_there_slow(s, at, t);
}
// up to 16 characters: the first and the last eight of t
static inline __attribute__((always_inline)) int str_there_known(u64 s, u32 at, u64 t, u32 m, u64 first, u64 last) {
  if (UNLIKELY(SWIDE(s))) return str_there_slow(s, at, t);
  if (m <= 8) return ((str_word(s, at) ^ first) << (64 - m * 8)) == 0;
  return ((str_word(s, at) ^ first) | (str_word(s, at + m - 8) ^ last)) == 0;
}`;
const LAST = `
static inline __attribute__((always_inline)) int str_look_back(u64 s, u64 t, u32 i, int wide) {
  const u32 c = str_unit(t, 0), one = SLEN(t) == 1, step = wide ? 4 : BYTES, bits = 64 / step;
  if (!wide && c > 255) return -1;
  for (;; i -= step) {
    const u32 at = i < step ? 0 : i + 1 - step;
    const u8 *p = SCHARS(s) + ((size_t)at << wide);
    for (u64 x = (wide ? unit_marks(p, c, 1) : byte_marks(p, c) & FIRSTS) & (~0ull >> (64 - (i + 1 - at) * bits)); x;) {
      const u32 bit = 63 - __builtin_clzll(x), k = at + bit / bits;
      if (one || str_has(s, t, k)) return k;
      x ^= 1ull << bit;
    }
    if (!at) return -1;
  }
}
static NOINLINE int str_last(u64 s, u64 t, u32 from) {
  const u32 n = SLEN(s), m = SLEN(t);
  if (m > n) return -1;
  if (from > n - m) from = n - m;
  if (!m) return from;
  return SWIDE(s) ? str_look_back(s, t, from, 1) : str_look_back(s, t, from, 0);
}`;
// what a text is looked for with: not an object that may be a regex
const sought = (b, args) => args[0] && !(args[0].av.f & (O | SYM | BIG)) && args[0].av.o.every(isTyped) ? args[0] : none();
const between = (b, v, n) => { const at = whole(v); return at ? `clampw(${at}, ${n})` : `clampi(${b.f64(v)}, ${n})`; };
const found = (b, t, args) => {
  const v = t.slice, s = v ?? b.temp('u64', b.str(t)), k = args[0] && constOf(args[0].av)?.v, one = typeof k === 'string' && k.length === 1;
  const text = one ? k.charCodeAt(0) : b.str(arg(b, args, 0)), from = missing(args[1]) ? 0 : between(b, args[1], v ? `${v}.n` : `SLEN(${s})`);
  if (v) return b.indexIn(v, one ? text : null, text, from);
  return `str_index${one ? '_unit' : ''}(${s}, ${text}, ${from})`;
};
const beside = end => (b, i, t, args) => {
  const x = sought(b, args), k = constOf(x.av)?.v, m = typeof k === 'string' && k.length < 17 && !/[^\0-\xff]/.test(k) ? k.length : null;
  const v = t.slice, s = v ? `${v}.s` : b.temp('u64', b.str(t)), n = v ? `${v}.n` : `SLEN(${s})`, text = m === null ? b.temp('u64', b.str(x)) : b.str(x), size = m ?? `SLEN(${text})`;
  const word = at => `0x${[ ...k.slice(at, at + 8) ].reverse().map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('') || 0}ull`;
  let at = '0';
  if (end) at = missing(args[1]) ? n : b.temp('u32', `clampi(${upTo(b, args[1], n)}, ${n})`); else if (!missing(args[1])) at = b.temp('u32', between(b, args[1], n));
  if (m === 0) return bool('1');
  extra(b, THERE);
  const place = `${v ? `${v}.at + ` : ''}${end ? `${at} - ${size}` : at}`;
  return bool(`(${end ? `${at} >= ${size}` : at === '0' ? `${n} >= ${size}` : `${n} - ${at} >= ${size}`} && ${m === null ? `str_there(${s}, ${place}, ${text})` : `str_there_known(${s}, ${place}, ${text}, ${m}, ${word(0)}, ${m > 8 ? word(m - 8) : 0})`})`);
};
const cased = upper => (b, i, t, args, isNew, name) => {
  if (args.length) none();
  extra(b, CASED);
  return orLibrary(b, i, name, x => `str_cased(${x}, ${upper})`, t, args);
};
const padded = start => (b, i, t, args, isNew, name) => {
  const by = args[1], space = b.em.str(' ');
  if (args[0] === undefined || by && (by.av.o.length || by.av.f & (O | SYM | BIG))) none();
  extra(b, FILLED);
  return orLibrary(b, i, name, (x, to, by) => {
    const text = missing(by) ? space : !(by.av.f & U) ? b.str(by) : `${by.code} == JV_UNDEFINED_BITS ? ${space} : ${b.str({ ...by, av: withFlags(by.av, ~U) })}`;
    return `str_pad(${x}, ${b.f64(to)}, ${text}, ${start})`;
  }, t, args.slice(0, 2));
};
// code gives 0 when the library has to do it
const orLibrary = (b, i, name, code, t, args) => {
  const s = string(b.temp('u64', b.str(t)));
  args = args.map(x => b.layout.isConst(x.av) ? x : x.av.f & U ? box(x.av, b.temp('u64', b.em.conv(x, 'box'))) : keep(b, x));
  const r = b.temp('u64', code(s.code, ...args));
  b.line(`if (UNLIKELY(!${r})) {`);
  b.genericNative(i, name, s, args, false, v => b.line(`${r} = ${b.em.conv(v, 'box')};`));
  b.line('}');
  return string(r);
};
const reads = (b, v) => {
  extra(b, READS);
  if (v.slice) return `${v.slice}.s, ${v.slice}.at, ${v.slice}.n`;
  const s = b.temp('u64', b.str(v));
  return `${s}, 0, SLEN(${s})`;
};
const trimmed = ends => (b, i, t) => {
  if (t.slice || b.sliced(i)) return string(b.withSlices(`slice_text(slice_trim(${t.slice ?? b.sliceOf(b.str(t))}, ${ends}))`));
  extra(b, TRIM);
  return string(`str_trim(${b.str(t)}, ${ends})`);
};

const replaced = (b, i, t, args, isNew, name) => {
  const s = b.temp('u64', b.str(t)), k = constOf(arg(b, args, 1).av), expand = !k || String(k.v).includes('$');
  if (!args[0]?.av.o.length) return string(`str_replace(${s}, ${b.str(arg(b, args, 0))}, ${b.str(arg(b, args, 1))}, ${+name.endsWith('All')})`);
  if (expand && args[0].av.o.some(o => b.em.regexps.named(regexOf(o).source, regexOf(o).flags))) none();
  const used = b.used.has(i), re = regex(b, args[0], used && expand, 'undefined');
  if (re.state) re.last('0');
  if (re.text) return string(`str_replace(${s}, ${b.str(re.text)}, ${b.str(arg(b, args, 1))}, ${re.global})`);
  if (!used) { b.line(`rx_each(${re.fn}, ${s}, ${re.global});`); return b.em.constV(''); }
  return string(`rx_replace(${re.fn}, ${re.global === '0' || k && expand && re.groups !== '1' ? RX_NONE : re.every}, ${s}, ${b.str(arg(b, args, 1))}, ${re.global}, ${expand ? re.groups : 0})`);
};

const table = {
  __proto__: null,
  'Object.keys': listed(true),
  'Object.getOwnPropertyNames': listed('all'),
  'Object.values': listed(true, (b, i, k, x) => x, 'listed'),
  'Object.entries': listed(true, (b, i, k, x) => {
    b.a.at = b.c;
    const c = b.a.arrayAt(i.x.node, 'pair'), av = objOf(c);
    if (!isTyped(c)) return { av, rep: 'box', code: b.temp('u64', general(b, [ k, x ])) };
    const to = 'x' + b.temps++;
    b.line(`u32 ${to};`);
    b.literalArray(c, [ k, x ], to);
    return { av, rep: 'ref', code: to };
  }, 'pair'),
  'Object.assign': (b, i, t, [ to, ...from ]) => {
    to = keep(b, to);
    if (to.av.f & NIL) b.line(nil(b, to));
    const own = { ...to, av: withFlags(to.av, ~NIL) }, { strict } = b.f;
    b.f.strict = true;
    for (const v of from) b.eachOwn(i, v, (k, x) => b.setprop(i, k, x, own));
    b.f.strict = strict;
    return own;
  },
  'Object.getPrototypeOf': (b, i, t, [ x ]) => {
    const { o } = x.av, one = !x.av.f && o.every(isTyped) && new Set(o.map(c => b.parent(c, '').text)).size === 1;
    if (one) return b.parent(o[0], b.em.conv(x, 'ref')).v;
    const out = b.temp('u64', '0'), give = v => b.line(`${out} = ${b.em.conv(v, 'box')};`);
    b.split(keep(b, x), y => b.dispatch(y.av.o, y.code, c => b.parent(c, y.code), give), y => give(b.builtin('__Object_getPrototypeOf', [ y ])));
    return { av: b.full(i), rep: 'box', code: out };
  },
  'Reflect.getPrototypeOf': (...x) => table['Object.getPrototypeOf'](...x),
  'Object.hasOwn': (b, i, t, args) => owns(b, args[0], arg(b, args, 1)),
  'Object.prototype.hasOwnProperty': (b, i, t, args) => owns(b, t, arg(b, args, 0)),
  'Math.floor': rounding('floor', x => Math.floor(x)), 'Math.ceil': rounding('ceil', x => Math.ceil(x)), 'Math.round': rounding('round', x => Math.round(x)), 'Math.trunc': rounding('trunc', x => Math.trunc(x)),
  'Math.abs': (b, i, t, args) => {
    const x = b.num(arg(b, args, 0));
    return x.rep === 'f64' ? dbl(`fabs(${x.code})`) : { av: NUMBER, rep: 'i64', code: `llabs((i64)${x.code})` };
  },
  'Math.pow': (b, i, t, args) => dbl(b.power(arg(b, args, 0), arg(b, args, 1))),
  'Math.hypot': (b, i, t, args) => {
    if (!args.length) return b.em.constV(0);
    const l = args.map(x => b.f64(x));
    if (l.length === 1) return dbl(`fabs(${l[0]})`);
    extra(b, HYPOT);
    return dbl(l.length === 2 ? `js_hypot(${l.join(', ')})` : `js_hypot_of((double[]){ ${l.join(', ')} }, ${l.length})`);
  },
  'Math.atan2': (b, i, t, args) => dbl(`atan2(${b.f64(arg(b, args, 0))}, ${b.f64(arg(b, args, 1))})`),
  'Math.clz32': (b, i, t, args) => { const x = b.temp('u32', `(u32)${b.int32(arg(b, args, 0))}`); return i32(`(${x} ? __builtin_clz(${x}) : 32)`, int(0, 32)); },
  'Math.fround': (b, i, t, args) => dbl(`(double)(float)${b.f64(arg(b, args, 0))}`),
  'Math.imul': (b, i, t, args) => i32(`(int)((u32)${b.int32(arg(b, args, 0))} * (u32)${b.int32(arg(b, args, 1))})`),

  'String.prototype.charCodeAt': (b, i, t, args) => {
    const first = missing(args[0]) || constOf(args[0].av)?.v === 0;
    const c = t.char && first && !t.pairs ? t.char : b.temp('int', t.char && first ? `chr_unit(${t.char})` : t.slice ? `slice_unit(${t.slice}, ${position(b, args[0])}, -1)` : `str_code(${b.str(t)}, ${position(b, args[0])})`);
    if (b.fast && b.v.checks.has(i)) {
      b.line(`if (UNLIKELY(${c} < 0)) ${b.exit(i, dbl('NAN', new AV(NAN)))}`);
      return i32(c, int(0, 65535));
    }
    return dbl(`(${c} < 0 ? NAN : (double)${c})`, new AV(I | NAN, 0, 65535));
  },
  'String.prototype.codePointAt': (b, i, t, args) => {
    const c = t.char && (missing(args[0]) || constOf(args[0].av)?.v === 0) ? t.char : b.temp('int', t.slice ? `slice_point(${t.slice}, ${position(b, args[0])})` : b.withChars(`chr_code(${b.str(t)}, ${position(b, args[0])})`));
    if (b.fast && b.v.checks.has(i)) {
      b.line(`if (UNLIKELY(${c} < 0)) ${b.exit(i, dbl('UNDEF_D', UNDEF))}`);
      return i32(c, int(0, 0x10ffff));
    }
    return dbl(`(${c} < 0 ? UNDEF_D : (double)${c})`, join(UNDEF, int(0, 0x10ffff)));
  },
  'String.prototype.charAt': (b, i, t, args) => string(b.char(i) || t.slice ? b.charAt(t, position(b, args[0]), -2) : `str_charAt(${b.str(t)}, ${position(b, args[0])})`),
  'String.prototype.trim': trimmed(3),
  'String.prototype.trimStart': trimmed(1),
  'String.prototype.trimEnd': trimmed(2),
  'String.prototype.at': (b, i, t, args) => {
    if (args[0]?.av.f & (BIG | SYM)) none(); // the conversion throws
    const x = args[0] ? b.num(args[0]) : b.em.constV(0), k = constOf(x.av)?.v;
    if (!t.slice) t = string(b.temp('u64', b.str(t)));
    const n = t.slice ? `${t.slice}.n` : `SLEN(${t.code})`;
    let at = k < 0 ? `(i64)${n} - ${-k}` : String(k);
    if (!Number.isInteger(k) || Math.abs(k) > 2 ** 31) {
      const d = whole(x) ? null : b.temp('double', b.f64(x)), p = b.temp('i64', whole(x) ?? `${d} != ${d} ? 0 : fabs(${d}) < 0x1p40 ? (i64)${d} : 1ll << 40`);
      at = !d && x.av.lo >= 0 ? p : `${p} < 0 ? ${p} + ${n} : ${p}`;
    }
    return box(join(UNDEF, STRING), b.char(i) || t.slice ? b.charAt(t, at, -1) : `str_at(${t.code}, ${at})`);
  },
  'String.prototype.indexOf': (b, i, t, args) => i32(found(b, t, args), int(-1, 2 ** 30)),
  'String.prototype.includes': (b, i, t, args) => { sought(b, args); return bool(`(${found(b, t, args)} >= 0)`); },
  'String.prototype.lastIndexOf': (b, i, t, args) => {
    extra(b, LAST);
    const s = b.temp('u64', b.str(t)), x = b.temp('u64', b.str(arg(b, args, 0))), at = missing(args[1]) ? null : whole(args[1]) ?? b.temp('double', b.f64(args[1]));
    return i32(`str_last(${s}, ${x}, ${!at ? `SLEN(${s})` : whole(args[1]) ? `clampw(${at}, SLEN(${s}))` : `${at} != ${at} ? SLEN(${s}) : clampi(${at}, SLEN(${s}))`})`, int(-1, 2 ** 30));
  },
  'String.prototype.startsWith': beside(false),
  'String.prototype.endsWith': beside(true),
  'String.prototype.toUpperCase': cased(1),
  'String.prototype.toLowerCase': cased(0),
  'String.prototype.padStart': (b, i, t, args, isNew, name) => {
    const d = b.filled(i), fill = padded(1);
    if (!d) return fill(b, i, t, args, isNew, name);
    if (d.sure) return string(b.numeralText(d));
    const r = b.temp('u64', b.numeralText(d));
    b.line(`if (UNLIKELY(!${r})) {`);
    b.line(`${r} = ${fill(b, i, t, args, isNew, name).code};`);
    b.line('}');
    return string(r);
  },
  'String.prototype.padEnd': padded(0),
  'String.prototype.repeat': (b, i, t, args, isNew, name) => {
    extra(b, FILLED);
    return orLibrary(b, i, name, (s, by) => `str_repeat(${s}, ${b.f64(by)})`, t, [ arg(b, args, 0) ]);
  },
  'String.prototype.localeCompare': (b, i, t, args, isNew, name) => {
    const locale = args.length > 1 ? constOf(args[1].av) : { v: undefined };
    if (!args.length || args[0].av.o.length || args[0].av.f & (O | SYM | BIG) || !missing(args[2]) || !locale || !/^(undefined|en(-[A-Z]{2})?)$/.test(String(locale.v))) none();
    const x = string(b.temp('u64', b.str(t))), y = string(b.temp('u64', b.str(args[0])));
    const r = b.temp('int', b.em.conv(b.builtin('__Porffor_string_localeOrder', [ ...[ x, y ].map(s => i32(`(int)(u32)${s.code}`)), ...[ x, y ].map(s => i32(`SWIDE(${s.code})`)) ]), 'i32'));
    b.line(`if (UNLIKELY(${r} == 2)) {`);
    b.genericNative(i, name, x, [ y, ...args.slice(1) ], isNew, v => b.line(`${r} = ${b.em.conv(v, 'i32')};`));
    b.line('}');
    return i32(r, int(-1, 1));
  },
  'String.prototype.concat': (b, i, t, args) => {
    const some = [ t, ...args ].filter(x => constOf(x.av)?.v !== '');
    return string(some.length > 1 ? b.textFrom(i, some) : b.str(some[0] ?? t));
  },
  'String.fromCharCode': (b, i, t, args) => {
    if (args.length === 1) return string(`${b.char(i) ? b.withChars('chr_box') : 'str_char'}((u16)${b.int32(args[0])})`);
    if (!args.length) return string('EMPTY_B');
    return string(b.textOfParts(args.map(x => { const c = b.temp('const int', `(u16)${b.int32(x)}`); return { chr: c, unit: true, box: `str_char(${c})` }; })));
  },
  'String.fromCodePoint': (b, i, t, args) => {
    const texts = args.map(x => {
      const n = b.num(x), pairs = n.av.hi > 0xffff, c = b.temp('const int', isPoint(n.av) ? b.int32(n) : `${n.rep[0] === 'i' ? 'chr_int' : 'chr_num'}(${n.rep[0] === 'i' ? n.code : b.f64(n)})`);
      if (!isPoint(n.av)) extra(b, `
static NOINLINE int chr_bad(double x) { ${b.throwCode('RangeError', `(u32)str_cat(${b.em.str('Invalid code point ')}, num_str(x))`)} return 0; }
static inline __attribute__((always_inline)) int chr_int(i64 x) { return LIKELY((u64)x <= 0x10ffff) ? (int)x : chr_bad((double)x); }
static inline __attribute__((always_inline)) int chr_num(double x) { const int c = d2x(x); return LIKELY((u32)c <= 0x10ffff && (double)c == x) ? c : chr_bad(x); }`);
      return pairs || b.char(i) ? b.withChars(`chr_${pairs ? 'text' : 'box'}(${c})`) : `str_char((u32)${c})`;
    });
    return string(texts.length === 1 ? texts[0] : texts.reduce((r, x) => `str_cat(${r}, ${x})`, 'EMPTY_B'));
  },
  'String': () => string('EMPTY_B'),
  'Number': (b, i, t, args) => {
    const [ v ] = args, { em } = b;
    if (!v) return em.constV(0);
    if (!onlyBig(v.av)) return v.av.f & BIG ? none() : b.num(v);
    const rep = valueRep(v.av);
    if (rep === 'big') return dbl(`porf_big_num(${em.conv(v, 'big')})`);
    const [ lo, hi ] = endsOf(v.av).map(Number), x = em.conv(v, rep);
    return Math.max(-lo, hi) <= Number.MAX_SAFE_INTEGER ? { av: int(lo, hi), rep: 'i64', code: `(i64)${x}` } : { av: NUMBER, rep: 'f64', code: `(double)${x}` };
  },
  'Boolean': (b, i, t, args) => bool(args.length ? `(${b.truth(args[0])})` : '0'),
  'parseInt': (b, i, t, args) => args[0]?.index && (missing(args[1]) || constOf(args[1].av)?.v === 10) ? b.num(args[0]) : dbl(`str_int(${reads(b, arg(b, args, 0))}, ${missing(args[1]) ? '0' : b.int32(args[1])})`),
  'parseFloat': (b, i, t, args) => dbl(`str_float(${reads(b, arg(b, args, 0))})`),
  'isNaN': (b, i, t, args) => { const x = b.f64(arg(b, args, 0)); return bool(`isnan(${x})`); },
  'isFinite': (b, i, t, args) => bool(`isfinite(${b.f64(arg(b, args, 0))})`),
  'Number.isNaN': (b, i, t, args) => bool(`isnan(${b.f64(onlyNumber(b, args))})`),
  'Number.isFinite': (b, i, t, args) => bool(`isfinite(${b.f64(onlyNumber(b, args))})`),
  'Number.isInteger': (b, i, t, args) => { const x = b.temp('double', b.f64(onlyNumber(b, args))); return bool(`(isfinite(${x}) && trunc_f64(${x}) == ${x})`); },
  'BigInt': (b, i, t, args, isNew, name) => {
    const [ v ] = args;
    if (!v || !b.link.bigints() || v.av.o.length || v.av.f & (NIL | O | SYM)) none();
    if (onlyBig(v.av)) return v;
    if (!(v.av.f & ~(BOOL | NUM | NZ))) {
      const x = b.num(v);
      if (x.rep !== 'f64') return { av: bigint(BigInt(x.av.lo), BigInt(x.av.hi)), rep: 'bi', code: `(i64)${x.code}` };
      const av = b.av(i);
      return valueRep(av) === 'bi' ? { av, rep: 'bi', code: `porf_big_whole(${x.code})`, effect: true } : big(`porf_big_from_num(${x.code})`);
    }
    if (v.av.f !== S) none();
    const s = b.temp('u64', b.str(v)), n = b.temp('u64', `porf_big_parse(up_obj(${s}))`);
    b.line(`if (UNLIKELY(${n} == 1)) {`);
    b.genericNative(i, name, t, [ string(s) ], isNew, v => b.line(`${n} = ${b.em.conv(v, 'big')};`));
    b.line('}');
    return big(n);
  },
  'BigInt.asIntN': wrapped(1),
  'BigInt.asUintN': wrapped(0),
  'BigInt.prototype.toString': (b, i, t, [ radix ]) => {
    const r = missing(radix) ? 10 : constOf(radix.av)?.v;
    return onlyBig(t.av) && r >= 2 && r <= 36 ? string(`porf_pack(porf_big_text(${b.em.conv(t, 'big')}, ${Math.trunc(r)}))`) : none();
  },
  'BigInt.prototype.valueOf': (b, i, t) => onlyBig(t.av) ? t : none(),
  'Number.prototype.toString': (b, i, t, args, isNew, name) => {
    const [ radix ] = args, number = v => !v.av.o.length && !(v.av.f & ~(NUM | NZ));
    if (!number(t)) none();
    if (missing(radix)) return string(b.str(t));
    const x = number(radix) && b.inBase(t, radix) || none();
    if (x.sure) return string(x.code);
    const r = b.temp('u64', x.code);
    b.line(`if (UNLIKELY(!${r})) {`);
    b.genericNative(i, name, t, args, false, v => b.line(`${r} = ${b.em.conv(v, 'box')};`));
    b.line('}');
    return string(r);
  },
  'Number.prototype.toFixed': inDigits('fixed', 0, 0),
  'Number.prototype.toExponential': inDigits('exponential', 0, -1),
  'Number.prototype.toPrecision': inDigits('precision', 1, null),
  'Array.isArray': (b, i, t, args, isNew, name) => {
    const v = arg(b, args, 0), arrays = b.arrays(v.av);
    if (!v.av.o.some(isTyped) && (v.av.o.length || v.av.f & O)) none();
    const r = b.temp('int', '0');
    b.split(v, o => b.line(`${r} = ${b.among(`CID(${o.code})`, arrays, o.av.o)};`), o => { if (o.av.o.length || o.av.f & O) b.genericNative(i, name, t, [ o ], false, x => b.line(`${r} = ${b.em.conv(x, 'b')};`)); });
    return bool(r);
  },
  'Function.prototype.toString': (b, i, t) => {
    if (!t.av.o.every(isTyped)) none();
    const r = b.temp('u64', 'EMPTY_B');
    b.dispatch(t.av.o, b.em.conv(t, 'ref'), c => { const v = c.fn.bound ? '' : String(c.fn.jsName); return { text: v, v }; }, name => b.line(`${r} = ${b.em.str(`function ${name}() { [native code] }`)};`));
    return string(r);
  },
  'Object.prototype.toString': (b, i, t, args, isNew, name) => {
    if (!t.av.o.some(isTyped)) none();
    const r = b.temp('u64', 'EMPTY_B'), names = { array: 'Array', func: 'Function', regexp: 'RegExp', object: 'Object' };
    b.split(t, o => b.dispatch(o.av.o, o.code, c => ({ text: c.kind, v: c.kind }), k => b.line(`${r} = ${b.em.str(`[object ${names[k]}]`)};`)), o => b.genericNative(i, name, o, args, isNew, x => b.line(`${r} = ${b.em.conv(x, 'box')};`)));
    return string(r);
  },
  'console.log': (b, i, t, args, isNew, name) => {
    b.genericNative(i, name, b.em.constV(undefined), args.map(x => b.copied(x)), false, () => {});
    return b.em.constV(undefined);
  },

  'Array': (b, i, t, args) => {
    const c = madeAt(b, i), rep = b.em.rep(c.elem), n = args.length;
    if (n === 1 && args[0].av.f & NUM) {
      if (args[0].av.f & ~(NUM | NZ) || args[0].av.o.length) {
        const x = b.temp('u64', b.em.conv(args[0], 'box')), a = b.temp('u32', `ISNUM(${x}) ? arr_sized(${c.cid}, ${c.size}, ${KIND[rep]}, UD(${x})) : arr_new(${c.cid}, ${c.size}, ${KIND[rep]}, 1, 4)`);
        b.initMore(c, a);
        b.line(`if (!ISNUM(${x})) {`);
        b.store(c.elem, `ELS(${a})`, 8, { av: withFlags(args[0].av, ~(NUM | NZ)), rep: 'box', code: x }, false, a);
        b.line('}');
        return ref(objOf(c), a);
      }
      const known = constOf(args[0].av)?.v, length = Number.isSafeInteger(known) ? `${known}ll` : whole(args[0]);
      const a = b.temp('u32', length !== null ? `arr_room(${c.cid}, ${c.size}, ${KIND[rep]}, ${length})` : `arr_sized(${c.cid}, ${c.size}, ${KIND[rep]}, ${b.f64(args[0])})`);
      b.initMore(c, a);
      return ref(objOf(c), a);
    }
    return ref(objOf(c), b.typedArray(c, args));
  },
  'Object': (b, i, t, args) => {
    if (args.length && !args[0].av.f) return args[0];
    b.a.at = b.c;
    const c = b.a.siteCls('object', i.x.node, b.a.realm.ObjectPrototype);
    if (!args.length || !args[0].av.o.length) return ref(objOf(c), `${b.em.allocator(c)}()`);
    if (args[0].rep !== 'ref') none();
    const x = b.temp('u32', args[0].code);
    return ref(b.av(i), `(${x} > 1 ? ${x} : ${b.em.allocator(c)}())`);
  },
  'Object.create': (b, i, t, [ p ]) => {
    const o = b.temps++, box = p.av.f && b.temp('u64', b.em.conv(p, 'box'));
    if (box) b.line(`if (UNLIKELY(!ISTYPED(${box}))) ${b.throwText('TypeError', 'Prototype should be an object or null')}`);
    const from = b.temp('u32', box ? `(u32)${box}` : b.em.conv(p, 'ref'));
    b.line(`u32 x${o};`);
    b.dispatch(p.av.o, from, x => ({ text: String(x.id), v: x }), x => {
      b.a.at = b.c;
      const c = b.a.heirAt(i.x.node, x);
      b.line(`x${o} = ${b.em.allocator(c)}();`);
      if (c.up) b.store(c.up, `x${o}`, b.layout.group(c.up).off, { av: objOf(x), rep: 'ref', code: from }, 'only');
    });
    return ref(b.av(i), `x${o}`);
  },
  'Array.prototype.push': (b, i, t, args) => {
    const a = arr(b, t);
    let n = `LEN(${a.code})`;
    for (const x of args) n = b.pushelem(a.code, a.classes, x, i);
    return i32(`(int)${n}`);
  },
  'Array.prototype.pop': (b, i, t) => {
    const a = arr(b, t), av = join(a.elem, UNDEF), rep = valueRep(av), view = b.resizing(i), again = b.resize(i);
    const n = b.temp('u32', view ? view.n : `LEN(${a.code})`), G = b.em.struct(a.slot), size = SIZE[a.rep];
    const at = view ? `(${view.p} + (i64)((i32)${n} - 1) * ${size})` : b.temp('u32', `ELS(${a.code}) + (${n} - 1) * ${size}`);
    const last = { av: a.elem, rep: a.rep, code: view ? `((struct ${G}*)${at})->v` : `M(${G}, ${at}, 8)` };
    const less = `LEN(${a.code}) = ${view ? `${view.n} = ` : ''}${n} - 1;${a.rep === 'ref' || a.rep === 'box' ? ` ${last.code} = ${b.em.conv(b.em.constV(undefined), a.rep)};` : ''}${again}`;
    if (wanted(b, i, a)) {
      b.line(`if (UNLIKELY(!${n})) ${b.exit(i)}`);
      const v = b.temp(CTYPE[a.rep], last.code);
      b.line(less);
      return { ...last, code: v };
    }
    const v = b.temp(CTYPE[rep], `${n} ? ${b.em.conv(last, rep, b.told(i))} : ${b.em.conv(b.em.constV(undefined), rep, av)}`);
    b.line(`if (${n}) { ${less} }`);
    return { av, rep, code: v };
  },
  'Array.prototype.shift': (b, i, t) => {
    const a = arr(b, t), av = join(a.elem, UNDEF), rep = valueRep(av), view = b.resizing(i), again = b.resize(i, true), n = b.temp('u32', view ? view.n : `LEN(${a.code})`);
    (b.em.main ?? b.em).shifts = true;
    const first = { av: a.elem, rep: a.rep, code: `M(${b.em.struct(a.slot)}, ELS(${a.code}), 8)` };
    if (wanted(b, i, a)) {
      b.line(`if (UNLIKELY(!${n})) ${b.exit(i)}`);
      const v = b.temp(CTYPE[a.rep], first.code);
      b.line(`arr_shift(${a.code}, ${a.kind});${again}`);
      return { ...first, code: v };
    }
    const v = b.temp(CTYPE[rep], `${n} ? ${b.em.conv(first, rep, b.told(i))} : ${b.em.conv(b.em.constV(undefined), rep, av)}`);
    b.line(`if (${n}) ${again ? '{ ' : ''}arr_shift(${a.code}, ${a.kind});${again && `${again} }`}`);
    return { av, rep, code: v };
  },
  'Array.prototype.slice': (b, i, t, args) => {
    const a = arr(b, t), c = madeAt(b, i, 'slice');
    const r = b.temp('u32', `arr_slice(${a.code}, ${c.cid}, ${c.size}, ${a.kind}, ${missing(args[0]) ? '0' : b.f64(args[0])}, ${upTo(b, args[1], `LEN(${a.code})`)})`);
    b.initMore(c, r);
    return ref(objOf(c), r);
  },
  'Array.prototype.join': (b, i, t, args) => {
    const a = arr(b, t);

    const s = b.temp('u64', 'EMPTY_B'), k = 'x' + b.temps++, sep = missing(args[0]) ? b.em.str(',') : args[0].av.f & U ? (x => b.temp('u64', `${x} == JV_UNDEFINED_BITS ? ${b.em.str(',')} : ${b.str({ ...args[0], rep: 'box', code: x })}`))(b.temp('u64', b.em.conv(args[0], 'box'))) : b.temp('u64', b.str(args[0]));
    if (isBot(a.elem)) return string(s);
    if (a.rep === 'box') b.line(`${s} = arr_join(${a.code}, ${sep});\nif (UNLIKELY(${s} == 0)) { ${s} = EMPTY_B;`);
    const codes = a.elem.o.length > 0, nested = codes || (a.elem.f & O) !== 0;
    if (nested) b.line(`if (porf_join_enter(${a.code})) {`);
    const n = b.temp('u32', `LEN(${a.code})`);
    b.line(`for (u32 ${k} = 0; ${k} < ${n}; ${k}++) {`);
    b.line(`if (${k}) ${s} = str_append(${s}, ${sep});`);
    if (codes) b.line(`if (${k} >= LEN(${a.code})) continue;`);
    const x = b.temp('u64', b.em.conv({ av: a.elem, rep: a.rep, code: `M(${b.em.struct(a.slot)}, ELS(${a.code}), 8 + ${k} * ${SIZE[a.rep]})` }, 'box'));
    b.line(`if (!ISNIL(${x})) ${s} = str_append(${s}, ${a.elem.o.length || a.elem.f & (O | BIG | SYM) ? `${b.em.typedStr()}(${x})` : `box_str(${x})`});`);
    b.line('}');
    if (nested) b.line('porf_join_leave(); }');
    if (a.rep === 'box') b.line(`${s} = str_seal(${s}); }`);
    return string(a.rep === 'box' ? s : `str_seal(${s})`);
  },
  'RegExp.prototype.exec': (b, i, t, args) => {
    const on = arg(b, args, 0);
    return matchResult(b, i, regex(b, t, groupsAsked(b, i)), on);
  },
  'RegExp.prototype.test': (b, i, t, args) => {
    const on = arg(b, args, 0), re = regex(b, t, false);
    return bool(match(b, re, lookedAt(b, on, re)));
  },
  'String.prototype.match': (b, i, t, args) => {
    const re = regex(b, args[0], groupsAsked(b, i), '(?:)');
    if (!re.state) return matchResult(b, i, re, t);
    if (re.global !== '1') none();
    const c = madeAt(b, i, 'matches'), s = b.temp('u64', b.str(t));
    re.last('0');
    return ref(b.av(i), `rx_all(${re.fn}, ${re.every}, ${s}, ${c.cid}, ${c.size})`);
  },
  'String.prototype.matchAll': (b, i, t, args) => b.startFinding(i, t, args[0]),
  'String.prototype.search': (b, i, t, args) => {
    const re = regex(b, args[0], false, '(?:)');
    return i32(`(${ran(re, lookedAt(b, t, re), 0)} ? rx_cap[0] : -1)`, int(-1, 2 ** 30));
  },
  'String.prototype.replace': replaced,
  'String.prototype.replaceAll': replaced,
  'String.prototype.split': (b, i, t, args) => {
    if (b.used.has(i) && b.hit(i)) return b.madeParts(i, t, args[0]);
    const c = madeAt(b, i, 'split'), s = b.temp('u64', b.str(t));
    const whole = () => b.typedArray(c, [ string(s) ]);
    const by = v => {
      const k = constOf(v.av)?.v, n = k?.length, made = `${c.cid}, ${c.size}`;
      if (n === 1 || n === 2 && k[0] !== k[1]) return `str_split_at(${s}, ${k.charCodeAt(0)}, ${k.charCodeAt(n - 1)}, ${n}, ${made})`;
      return n === 0 ? `str_split_chars(${s}, ${made})` : `str_split(${s}, ${b.str(v)}, ${made})`;
    };
    if (missing(args[0])) return ref(objOf(c), whole());
    if (!args[0].av.o.length) {
      if (!(args[0].av.f & U)) return ref(objOf(c), by(args[0]));
      const x = b.temp('u64', b.em.conv(args[0], 'box')), r = b.temp('u32', '0');
      b.line(`if (${x} == JV_UNDEFINED_BITS) {`);
      b.line(`${r} = ${whole()};`);
      b.line(`} else ${r} = ${by({ av: withFlags(args[0].av, ~U), rep: 'box', code: x })};`);
      return ref(objOf(c), r);
    }
    const re = regex(b, args[0], true, 'null', true);
    if (re.text) return ref(b.av(i), by(re.text));
    if (args[0].av.f & U) {
      const r = b.temp('u32', '0');
      b.line(`if (${re.code} == 1) {`);
      b.line(`${r} = ${whole()};`);
      b.line(`} else ${r} = rx_split(${re.fn}, ${re.every}, ${s}, ${c.cid}, ${c.size}, ${re.groups});`);
      return ref(objOf(c), r);
    }
    return ref(b.av(i), `rx_split(${re.fn}, ${re.every}, ${s}, ${c.cid}, ${c.size}, ${re.groups})`);
  }
};
for (const x of [ 'slice', 'substring', 'substr' ]) table['String.prototype.' + x] = (b, i, t, args) => {
  const part = t.slice || b.sliced(i), s = t.slice ?? (part ? b.temp('slice', b.withSlices(b.sliceOf(b.str(t)))) : b.temp('u64', b.str(t)));
  const n = part ? s + '.n' : `SLEN(${s})`, at = x !== 'substr' && wholes(b, args, n), name = `${part ? 'slice' : 'str'}_${x}`;
  const code = at ? `${name}_at(${s}, ${at})` : `${name}(${s}, ${missing(args[0]) ? '0' : b.f64(args[0])}, ${upTo(b, args[1], n)})`;
  return string(part ? `slice_text(${code})` : code);
};
table['Array.prototype.toString'] = (b, i, t) => table['Array.prototype.join'](b, i, t, []);

// none: what undefined and null are as a pattern. split looks everywhere, also with y
export const regex = (b, v, caps, none_ = null, split = false) => {
  const code = b.temp('u32', b.em.conv(v, 'ref')), list = v.av.o;
  if (v.av.f & ~(U | N) || !list.every(isTyped)) none();
  const nil = v.av.f !== 0;
  if (nil && !none_) b.line(`if (UNLIKELY(${code} < 8)) ${b.throwText('TypeError', 'value is not a regular expression')}`);
  const sel = (f, empty) => {
    const all = list.map(f), r = all.every(x => x === all[0]) ? String(all[0]) : list.slice(1).reduce((r, o, k) => `(CID(${code}) == ${o.cid} ? ${all[k + 1]} : ${r})`, all[0]);
    return nil && none_ ? `(UNLIKELY(${code} < 8) ? ${empty} : ${r})` : r;
  };
  const { regexps } = b.em, of = list.map(regexOf).map(({ source, flags }) => ({ source, flags: split ? flags.replace('y', '') : flags }));
  const all = compiled => sel((o, k) => compiled(of[k].source, of[k].flags), nil && none_ && `(${code} == 1 ? ${compiled(none_, '')} : ${compiled('null', '')})`);
  const re = {
    code, list, nil,
    get fn() { return all((source, flags) => regexps.compile(source, flags, caps)); },
    get part() { return all((source, flags) => regexps.compilePart(source, flags, caps)); },
    get every() { return all((source, flags) => split && regexps.groups(source, flags) > 1 ? RX_NONE : regexps.every(source, flags)); },
    global: sel(o => regexOf(o).flags.includes('g') ? 1 : 0, 0),
    groups: sel(o => regexps.groups(regexOf(o).source, regexOf(o).flags), nil && none_ && regexps.groups(none_, '')),
    get counts() { return [ ...of.map(r => regexps.groups(r.source, r.flags)), ...nil && none_ ? [ regexps.groups(none_, '') ] : [] ]; },
    state: of.some(r => /[gy]/.test(r.flags)), mixed: of.some(r => /[gy]/.test(r.flags)) && of.some(r => !/[gy]/.test(r.flags)),
    last(set) {
      const fields = list.filter(o => /[gy]/.test(regexOf(o).flags)).map(o => ({ o, f: b.a.field(o, 'lastIndex') })).filter(x => x.f.stored)
        .map(x => ({ ...x, g: b.layout.group(x.f) }));
      if (set === undefined) {
        const read = ({ f, g }) => b.f64({ av: f.av, rep: b.layout.repOf(g), code: `M(G${g.id}, ${code}, ${g.off})` });
        const r = `clampi(${fields.slice(1).reduce((r, x) => read(x) === r ? r : `(CID(${code}) == ${x.o.cid} ? ${read(x)} : ${r})`, read(fields[0]))}, 0x7FFFFFFF)`;
        return nil && none_ ? `(${code} < 8 ? 0 : ${r})` : r;
      }
      if (nil && none_) b.line(`if (${code} >= 8) {`);
      for (const { o, f, g } of fields) {
        if (list.length > 1) b.line(`if (CID(${code}) == ${o.cid}) {`);
        b.store(f, code, g.off, { av: LENGTH, rep: 'i32', code: set });
        if (list.length > 1) b.line('}');
      }
      if (nil && none_) b.line('}');
    }
  };
  if (re.mixed) none();
  const text = nil || of.some(r => r.source !== of[0].source || r.flags.includes('y')) ? null : textOf(of[0].source, of[0].flags);
  if (text !== null) re.text = b.em.constV(text);
  return re;
};
// o, or a copy with room for more, with a part of t behind it. nothing but the caller knows o, its block always has the size said here
const TEXT = `
static inline u32 tx_room(u64 s, u32 n) { const u32 k = SLEN(s) + (SLEN(s) >> 3) + 8; return n <= k ? k : 1u << (32 - __builtin_clz(n - 1)); }
static inline void tx_put(u32 p, int wide, u32 at, u64 t, u32 from, u32 to) {
  if (!wide) porf_copy(MEM + p + 4 + at, SCHARS(t) + from, to - from);
    else if (SWIDE(t)) memcpy(MEM + p + 4 + at * 2, SCHARS(t) + from * 2, (to - from) * 2);
    else for (u32 i = from; i < to; i++) ((u16*)(MEM + p + 4))[at + i - from] = SCHARS(t)[i];
}
static NOINLINE u64 tx_more(u64 s, u64 o, u32 n, int wide) {
  if (n > 0x1FFFFFE8) BAD_TEXT();
  const u32 p = str_new(tx_room(s, n), wide);
  tx_put(p, wide, 0, o, 0, SLEN(o));
  return STR_B(p, wide);
}
static u64 tx_add(u64 o, u64 s, u64 t, u32 from, u32 to) {
  if (from >= to) return o;
  const u32 k = SLEN(o), n = k + to - from;
  const int wide = SWIDE(o) | SWIDE(t);
  if (UNLIKELY(!k || wide != SWIDE(o) || n > tx_room(s, k))) o = tx_more(s, o, n, wide);
  tx_put((u32)o, wide, k, t, from, to);
  *(u32*)(MEM + (u32)o) = n;
  return o;
}
// v instead of from..to
static NOINLINE u64 tx_swap(u64 s, u32 from, u32 to, u64 v) {
  const u32 n = SLEN(s), k = SLEN(v), all = n - (to - from) + k;
  const int wide = SWIDE(s) | SWIDE(v);
  if (all > 0x1FFFFFE8) BAD_TEXT();
  if (!all) return EMPTY_B;
  const u32 p = str_new(all, wide);
  tx_put(p, wide, 0, s, 0, from);
  tx_put(p, wide, from, v, 0, k);
  tx_put(p, wide, from + k, s, to, n);
  return STR_B(p, wide);
}`;
// the character at i, and how many units that has
const POINT = `static inline u64 tx_point(u64 s, u32 i) { return LIKELY(!SWIDE(s)) ? STR_B(porf_char_str(SCHARS(s)[i]), 0) : str_point_at(s, i); }
static inline i32 tx_points(u64 s, u32 i) { return LIKELY(!SWIDE(s)) ? 1 : (i32)str_points(s, i); }`;
const text = b => { if (!b.em.extra.some(x => x.text === TEXT)) b.em.extra.push({ text: TEXT }); };
export const finding = {
  __proto__: null,
  'regex.find': (b, [ r, s, at ]) => ({ rep: 'b', code: `(${regex(b, r, 1).fn}(${b.str(s)}, ${b.index(at)}) != 0)`, effect: true }),
  'regex.capture': (b, [ k ]) => ({ rep: 'i32', code: `rx_cap[${constOf(k.av).v}]`, effect: true }),
  'regex.group': (b, [ , s, k ], av) => { const n = constOf(k.av).v; return { rep: 'box', code: av.f === S ? `str_sub(${b.str(s)}, rx_cap[${n * 2}], rx_cap[${n * 2 + 1}])` : `rx_group(${b.str(s)}, ${n})`, effect: true }; },
  'text.index': (b, [ s, t, from ]) => ({ rep: 'i32', code: `str_index(${b.str(s)}, ${b.str(t)}, ${b.index(from)})`, effect: true }),
  'text.sub': (b, [ s, from, to ]) => ({ rep: 'box', code: `str_sub(${b.str(s)}, ${b.index(from)}, ${b.index(to)})`, effect: true }),
  'text.point': (b, [ s, at ]) => { b.em.needs(POINT); return { rep: 'box', code: `tx_point(${b.str(s)}, ${b.index(at)})`, effect: true }; },
  'text.points': (b, [ s, at ]) => { b.em.needs(POINT); return { rep: 'i32', code: `tx_points(${b.str(s)}, ${b.index(at)})`, effect: true }; },
  'text.add': (b, [ o, s, t, from, to ]) => { text(b); return { rep: 'box', code: `tx_add(${b.str(o)}, ${b.str(s)}, ${b.str(t)}, ${b.index(from)}, ${b.index(to)})`, effect: true }; },
  'text.put': (b, [ s, from, to, v ]) => { text(b); return { rep: 'box', code: `tx_swap(${b.str(s)}, ${b.index(from)}, ${b.index(to)}, ${b.str(v)})`, effect: true }; }
};
// where it looks: a text or a part of one
export const byPoint = re => re.state && re.list.some(o => regexOf(o).flags.includes('u'));
const lookedAt = (b, v, re, whole) => {
  if (v.slice && !whole && !byPoint(re)) return { slice: v.slice, n: v.slice + '.n' };
  const s = b.temp('u64', b.str(v));
  return { s, n: `SLEN(${s})` };
};
const ran = (re, { slice, s }, from) => slice ? `${re.part}(${slice}.s, ${slice}.at, ${slice}.n, ${from})` : `${re.fn}(${s}, ${from})`;
const match = (b, re, on) => {
  if (!re.state) return b.temp('int', ran(re, on, 0));
  const last = re.last(), from = b.temp('u32', byPoint(re) ? `rx_whole(${on.s}, ${last})` : last), ok = b.temp('int', `${from} <= ${on.n} && ${ran(re, on, from)}`);
  re.last(`(${ok} ? rx_cap[1] : 0)`);
  return ok;
};
export const groupsAsked = (b, i) => b.used.has(i) && (!b.hit(i) || b.hit(i).groups.some(k => k));
const PART = `
static NOINLINE u32 rx_array_at(slice v, u32 cid, u32 size, u32 kind, u32 n) {
  const int first = rx_cap[0];
  for (u32 k = 0; k < n * 2; k++) if (rx_cap[k] >= 0) rx_cap[k] += v.at;
  const u32 a = rx_array(v.s, cid, size, kind, n);
  if (size > 24) M(Any_int, a, 16) = first;
  return a;
}`;
const matchResult = (b, i, re, v) => {
  const on = lookedAt(b, v, re, b.used.has(i) && b.keepsInput(i)), ok = match(b, re, on);
  if (!b.used.has(i)) return b.em.constV(null);
  if (b.hit(i)) return b.madeHit(i, ok, on, re);
  if (on.slice) extra(b, PART);
  return foundArray(b, i, b.av(i), re, rest => `(${ok} ? ${on.slice ? `rx_array_at(${on.slice}, ${rest})` : `rx_array(${on.s}, ${rest})`} : 0u)`);
};
// what the call i just found as an array, or 0. make: calls what makes it
export const foundArray = (b, i, av, re, make) => {
  const c = madeAt(b, i, 'match'), made = make(`${c.cid}, ${c.size}, ${KIND[b.em.rep(c.elem)]}, ${re.groups}`);
  if (!c.groups.stored) return ref(av, made);
  const a = b.temp('u32', made), of = re.list.map(o => { const { source, flags } = regexOf(o), { names } = canMatch(source, flags); return names.size ? groupsAt(b.a, i, names) : null; });
  b.line(`if (${a}) {`);
  for (const g of new Set(of)) if (g) {
    const those = re.list.filter((_, k) => of[k] === g), only = those.length < of.length || re.nil;
    if (only) b.line(`if (${re.nil ? `${re.code} >= 8 && ` : ''}(${b.among(`CID(${re.code})`, those, re.list)})) {`);
    const o = b.temp('u32', `${b.em.allocator(g)}()`), e = b.temp('u32', `ELS(${a})`);
    for (const [ k, n ] of g.names) {
      const f = b.a.field(g, k);
      if (f.stored) b.store(f, o, b.layout.group(f).off, { av: f.av, rep: 'box', code: `M(Raw8, ${e}, ${8 + n * 8})` }, 'only');
    }
    b.store(c.groups, a, b.layout.group(c.groups).off, { av: objOf(g), rep: 'ref', code: o });
    if (only) b.line('}');
  }
  b.line('}');
  return ref(av, a);
};
for (const x in math1) table[x] = (b, i, t, args) => dbl(`${math1[x]}(${b.f64(arg(b, args, 0))})`);
for (const [ name, op ] of [ [ 'Math.max', '>' ], [ 'Math.min', '<' ] ]) table[name] = (b, i, t, args) => {
  if (!args.length) return b.em.constV(name === 'Math.max' ? -Infinity : Infinity);
  const v = args.map(x => b.num(x));
  if (v.every(x => x.rep === 'i32' || x.rep === 'i64')) {
    let r = b.temp('i64', v[0].code);
    for (const x of v.slice(1)) { const y = b.temp('i64', x.code); r = b.temp('i64', `${y} ${op} ${r} ? ${y} : ${r}`); }
    return { av: v.reduce((r, x) => join(r, x.av), v[0].av), rep: 'i64', code: r };
  }
  return dbl(v.slice(1).reduce((r, x) => `js_${name.slice(5)}(${r}, ${b.f64(x)})`, b.f64(v[0])));
};
table['JSON.stringify'] = (b, i, t, args, isNew, name) => b.json(i, name, t, args) ?? none();
table['Object.prototype.valueOf'] = (b, i, t) => t;
// maps and sets, see porf_table in render.js
const boxed = (b, v) => b.temp('u64', b.em.conv(v, 'box'));
// as it is kept, its hash and what finds it. look: what to find it by, as keeping it can need memory
const keyOf = (b, v) => {
  const { f, o } = v.av, find = 'porf_table_find';
  if (!o.length && !(f & ~(NUM | NZ))) {
    const x = b.num(v);
    if (x.rep === 'i32') { const k = b.temp('int', x.code); return { key: `porf_key_int(${k})`, hash: b.temp('u32', `porf_hash_word((u32)${k})`), find }; }
    const k = b.temp('double', b.f64(v));
    return { key: `porf_key_num(${k})`, hash: b.temp('u32', `porf_hash_num(${k})`), find };
  }
  if (onlyBig(v.av) && (v.rep === 'big' || isWord(v.rep)) && !constOf(v.av)) {
    const kind = v.rep === 'big' ? 'big_word' : v.rep === 'bi' ? 's64' : 'u64', look = b.temp(CTYPE[v.rep], v.code);
    return { key: b.em.conv({ ...v, code: look }, 'box'), hash: b.temp('u32', v.rep === 'big' ? `porf_hash_big_word(${look})` : `porf_hash_low((u64)${look})`), find: `porf_table_find_${kind}`, look };
  }
  const key = boxed(b, v);
  if (f === S && !o.length) {
    if (!constOf(v.av)) return { key, text: true };
    const hash = b.temp('u32', '0');
    b.line(`{ static u32 h; if (UNLIKELY(!h)) h = porf_hash_text(${key}); ${hash} = h; }`);
    return { key, hash, find: 'porf_table_find_text' };
  }
  if (onlyBig(v.av)) return { key, hash: b.temp('u32', `porf_hash_big(${key})`), find: 'porf_table_find_big' };
  return f & (S | NUM | NZ | BIG) ? { key } : { key, hash: b.temp('u32', `porf_hash_word((u32)${key})`), find };
};
for (const type of [ 'Map', 'Set', 'WeakMap', 'WeakSet' ]) {
  const map = type.endsWith('Map'), weak = type.startsWith('Weak'), id = TYPES[type.toLowerCase()];
  // from: another one, list: what it will be filled with
  table[type] = (b, i, t, [ from, list ]) => {
    b.link.include('__Porffor_hashtableNew');
    b.link.uses(id);
    const x = from?.av.o.length ? from : list, at = x?.av.o.some(y => y.kind !== 'object' || !isTyped(y)) ? boxed(b, x) : null;
    const typed = at && !(x.av.f & ~NIL) && x.av.o.every(y => y.kind === 'array' && isTyped(y)), few = `PORF_TABLE_FEW(LEN((u32)${at}))`;
    const made = !at ? `new(${id})` : x === from ? `copied(${id}, (u32)${at})` : typed ? `new_for(${id}, ${x.av.f ? `ISOBJECT(${at}) ? ${few} : 0` : few})` : `new_from(${id}, ${at})`;
    return box(b.av(i), `(${hex(boxBits(id))} | (u64)porf_table_${made})`);
  };
  const on = (name, f) => { table[`${type}.prototype.${name}`] = (b, i, t, args) => {
    const k = arg(b, args, 0), v = arg(b, args, 1);
    if (t.av.f || !t.av.o.length || t.av.o.some(o => o.kind !== 'host' || o.type !== type) || [ k, v ].some(x => x.av.f & ARGS)) none();
    b.link.include('__Porffor_hashtableNew');
    // others can't be held weakly
    if (weak && /^[sa]/.test(name) && k.av.f & ~(O | SYM)) {
      const x = boxed(b, k);
      b.line(`if (UNLIKELY(!ISOBJECT(${x})${k.av.f & SYM ? ` && (${x} >> 43) != (JV_PATTERN >> 43 | ${TYPES.symbol})` : ''})) ${b.throwText('TypeError', `Value in ${type} needs to be an object or symbol`)}`);
    }
    return f(b, b.temp('u32', `(u32)${b.em.conv(t, 'box')}`), k, v, t, b.spotOf(i));
  }; };
  const found = (b, m, v) => {
    const { key, hash, find, look, text } = keyOf(b, v);
    return find ? `${find}(${m}, ${look ?? key}, ${hash})` : `porf_table_find_${text ? 'string' : 'any'}(${m}, ${key})`;
  };
  // kept for the next call with the same key, see spots.js
  const spotted = (b, m, k, spot) => {
    if (spot.had && spot.sure) return;
    if (spot.had) b.line(`if (UNLIKELY(${spot.at} == 0)) {`);
    b.line(`${spot.at} = (u32)${found(b, m, k)} + 2;`);
    if (spot.had) b.line('}');
  };
  on('has', (b, m, k, v, t, spot) => {
    if (!spot) return bool(`(${b.temp('i32', found(b, m, k))} >= 0)`);
    spotted(b, m, k, spot);
    return bool(`(${spot.at} > 1)`);
  });
  if (map) on('get', (b, m, k, v, t, spot) => {
    const av = t.av.o.reduce((r, x) => join(r, x.kept.av), UNDEF), value = at => `*(jsbits*)(MEM + PORF_TABLE(${m})->val + (${at} << 3))`;
    if (!spot) { const at = b.temp('i32', found(b, m, k)); return box(av, `(${at} < 0 ? JV_UNDEFINED_BITS : ${value(`(u32)${at}`)})`); }
    spotted(b, m, k, spot);
    return box(av, `(${spot.at} < 2 ? JV_UNDEFINED_BITS : ${value(`(${spot.at} - 2)`)})`);
  });
  on('delete', (b, m, k, v, t, spot) => {
    if (!spot) {
      const at = b.temp('i32', found(b, m, k));
      b.line(`if (${at} >= 0) porf_table_drop(${m}, (u32)${at});`);
      return bool(`(${at} >= 0)`);
    }
    spotted(b, m, k, spot);
    const had = b.temp('int', `${spot.at} > 1`);
    b.line(`if (${had}) porf_table_drop(${m}, ${spot.at} - 2);`);
    if (spot.told) b.line(`${spot.at} = 1;`);
    return bool(had);
  });
  on(map ? 'set' : 'add', (b, m, k, v, t, spot) => {
    if (spot) spotted(b, m, k, spot);
    const { key, hash, find, look, text } = spot ? {} : keyOf(b, k), x = map ? boxed(b, v) : 'JV_UNDEFINED_BITS';
    // entries of 0 are holes
    const value = map && v.av.f & NUM ? `(${x} ? ${x} : JV_ZERO_BITS)` : x;
    if (spot) {
      if (map) b.line(`if (${spot.at} > 1) porf_table_put(${m}, ${spot.at} - 2, ${value});`);
      b.line(map ? 'else {' : `if (${spot.at} < 2) {`);
      let { key, hash, text } = keyOf(b, k);
      if (text) hash = `porf_hash_text(${key})`;
        else if (!hash) { key = b.temp('u64', `porf_key_any(${key})`); hash = `porf_hash_any(${key})`; }
      b.line(`${spot.told ? `${spot.at} = 2 + ` : ''}porf_table_append(${m}, ${key}, ${hash}, ${value});`);
      b.line('}');
    } else if (weak || !find) b.line(`porf_table_set_${weak ? 'weak' : text ? 'string' : 'any'}(${m}, ${key}, ${value});`);
      else if (look) {
        const at = b.temp('i32', `${find}(${m}, ${look}, ${hash})`);
        b.line(`if (${at} < 0) (void)porf_table_append(${m}, ${key}, ${hash}, ${value});`);
        if (map) b.line(`else porf_table_put(${m}, (u32)${at}, ${value});`);
      }
      else if (find === 'porf_table_find') b.line(`porf_table_set_same(${m}, ${key}, ${hash}, ${value});`);
      else b.line(`porf_table_set(${m}, ${find}(${m}, ${key}, ${hash}), ${key}, ${hash}, ${value});`);
    return t;
  });
}
// dates, see DATE_RUNTIME in render.js
for (const x of [ 'getTime', 'valueOf', 'getFullYear', 'getMonth', 'getDate', 'getDay', 'getHours', 'getMinutes', 'getSeconds', 'getMilliseconds' ]) for (const utc of [ '', 'UTC' ]) {
  table['Date.prototype.' + x.replace('get', 'get' + utc)] = (b, i, d) => {
    if (!isDate(d.av)) none();
    const t = b.timeOf(d);
    return dbl(x === 'getTime' || x === 'valueOf' ? t : `porf_${x.replace('get', 'get_').toLowerCase()}(${t}, ${+!utc})`, b.full(i));
  };
}
const made = (b, args) => {
  if (!args.length || args.some(x => x.av.o.length || x.av.f & (O | BIG | SYM | ARGS))) none();
  b.dates();
  return `porf_make_date(${[ 0, 0, 1, 0, 0, 0, 0 ].map((x, k) => args[k] ? b.f64(args[k]) : x).join(', ')})`;
};
table['Date.UTC'] = (b, i, t, args) => dbl(`porf_time_clip(${made(b, args)})`, TIME);
table.Date = (b, i, t, args, isNew) => {
  const x = args[0], date = t => { b.link.uses(TYPES.date); return box(b.av(i), `porf_date_new(${t})`); };
  if (!isNew) none();
  if (args.length > 1) return date(`porf_time_clip(porf_utc_time(${made(b, args)}))`);
  if (x && isDate(x.av)) return date(b.timeOf(x));
  if (x && (x.av.o.length || x.av.f & ~(NUM | NZ | T | F | NIL) && x.av.f & ~S)) none();
  b.dates();
  return date(!x ? 'porf_date_now()' : x.av.f === S ? b.f64(b.builtin('__Date_parse', [ x ], TIME)) : `porf_time_clip(${b.f64(x)})`);
};
for (const [ x, f ] of [ [ 'String.prototype.toString', S ], [ 'String.prototype.valueOf', S ], [ 'Number.prototype.valueOf', I | D | NAN | NZ ], [ 'Boolean.prototype.valueOf', T | F ] ]) table[x] = (b, i, t) => t.av.o.length || t.av.f & ~f ? none() : t;
for (const x of [ 'error', 'warn', 'info', 'debug' ]) table['console.' + x] = table['console.log'];
// made by the library, filled here
for (const x of TYPED) table[x] = (b, i, t, [ list ]) => {
  if (!(x in ELEMENTS) || list.av.o.some(y => b.a.goneOver(y))) none();
  const a = arr(b, list), { c, size } = ELEMENTS[x], n = b.temp('u32', `LEN(${a.code})`), k = 'x' + b.temps++;
  let r = b.em.constV(undefined);
  b.genericNative(i, x, r, [ i32(n) ], true, v => { r = box(v.av, b.temp('u64', b.em.conv(v, 'box'))); });
  if (r.rep !== 'box') return r;
  const from = b.temp('u32', `ELS(${a.code})`), to = b.temp('u32', `BUFELS((u32)${r.code})`);
  b.line(`for (u32 ${k} = 0; ${k} < ${n}; ${k}++) {`);
  b.line(`M(El_${c}, ${to}, (i64)${k} * ${size}) = ${b.stored(x, { av: a.elem, rep: a.rep, code: `M(${b.em.struct(a.slot)}, ${from}, 8 + (i64)${k} * ${SIZE[a.rep]})` })};`);
  b.line('}');
  return r;
};

// what the runtime does for promises when their functions are known, whatever the analysis says about the call
const promises = { __proto__: null }, PROMISE = hex(boxBits(TYPES.promise));
const onPromise = (name, given) => {
  promises['Promise.prototype.' + name] = (b, i, t, args) => {
    if (t.av.f || !t.av.o.length || t.av.o.some(x => x.type !== 'Promise')) none();
    for (const { av: { f, o } } of args) if (f & O && b.link.definesKey('Proxy') || o.some(x => isTyped(x) || x.kind !== 'func' && x.kind !== 'native' && x.type !== 'bound')) none();
    const all = given(b, args);
    b.link.include('__Promise_prototype_' + name);
    return box(b.av(i), `porf_promise_${name}_of((u32)${b.em.conv(t, 'box')}, ${all.join(', ')})`);
  };
};
// the function a promise will call, 0 for none
const handler = (b, v) => {
  if (!v || !(v.av.f & ~NIL) && !v.av.o.length) return '0';
  const x = b.temp('u64', b.em.conv(v, 'box'));
  return v.av.f ? `(ISFUNC(${x}) ? (u32)${x} : 0)` : `(u32)${x}`;
};
promises.Promise = (b, i, t, [ f ]) => {
  if (!f || f.av.f || !f.av.o.length || f.av.o.some(x => x.kind !== 'func' && x.kind !== 'native' && x.type !== 'bound')) none();
  const own = name => `\x01I${b.link.include('__Porffor_promise_own' + name).index}\x01`;
  b.link.include('Promise');
  return box(b.av(i), `porf_pack(porf_promise_made(${b.em.conv(f, 'jv')}, ${own('Resolve')}, ${own('Reject')}))`);
};
onPromise('then', (b, [ ok, error ]) => [ handler(b, ok), handler(b, error) ]);
onPromise('catch', (b, args) => [ b.em.conv(arg(b, args, 0), 'box') ]); // a then of the program gets it as it is
const ofPromise = f => (b, i, t, args) => {
  if (t.av.f || !t.av.o.length || t.av.o.some(x => x.native !== 'Promise')) none();
  b.link.include('__Porffor_promise_resolve');
  return box(b.av(i), f(b, arg(b, args, 0)));
};
promises['Promise.resolve'] = ofPromise((b, v) => b.a.thenless(v.av) ? `(${PROMISE} | porf_promise_new(${b.em.conv(v, 'box')}, 1))` : none());
promises['Promise.reject'] = ofPromise((b, v) => `pk_obj(porf_promise_of_error(porf_unpack(${b.em.conv(v, 'box')})))`);

// all of b goes into a of the same kind, 0 when the library has more to ask
const VIEW_SET = `
static inline __attribute__((always_inline)) int view_set(u32 a, u32 b, double at, u32 size) {
  const i32 n = BUFLEN(b);
  if (UNLIKELY(n < 0 || !(at >= 0 && at + n <= BUFLEN(a)) || PORF_VIEW_GONE(a) || PORF_VIEW_GONE(b))) return 0;
  u8* const to = MEM + BUFELS(a) + (size_t)at * size;
  const u8* const from = MEM + BUFELS(b);
  const size_t bytes = (size_t)n * size;
  // copes with overlap when small
  if (bytes <= 32) porf_copy(to, from, bytes); else memmove(to, from, bytes);
  return 1;
}`;
for (const x of TYPED) {
  const type = TYPES[x.toLowerCase()], is = o => o.kind === 'host' && o.type === x;
  const only = av => !av.f && av.o.length > 0 && av.o.every(is), numeric = v => v && !v.av.o.length && v.av.f && !(v.av.f & ~(NUM | NZ));
  table[x + '.prototype.set'] = (b, i, t, args, isNew, name) => {
    const [ list, at ] = args, { size } = ELEMENTS[x] ?? none();
    if (!only(t.av) || !list || !list.av.o.some(is) && !(list.av.f & O) || list.av.o.some(isTyped) || !missing(at) && !numeric(at)) none();
    extra(b, VIEW_SET);
    const a = b.temp('u32', b.em.conv(t, 'box')), from = b.temp('u64', b.em.conv(list, 'box'));
    b.line(`if (UNLIKELY(!(${only(list.av) ? '' : `ISTAG(${from}, ${type}) && `}${b.link.hidesMethod('set') ? `*(const u32*)(MEM + ${a} + 12) == 0 && ` : ''}view_set(${a}, (u32)${from}, ${missing(at) ? '0.0' : b.f64(at)}, ${size})))) {`);
    b.genericNative(i, name, t, [ box(list.av, from), ...args.slice(1) ], false, () => {});
    b.line('}');
    return b.em.constV(undefined);
  };
  table[x + '.prototype.subarray'] = (b, i, t, args, isNew, name) => {
    const [ start, end ] = args, { size } = ELEMENTS[x] ?? none();
    if (!only(t.av) || !missing(start) && !numeric(start) || !missing(end) && !numeric(end)) none();
    const a = b.temp('u32', b.em.conv(t, 'box')), at = v => piece(C.f64, v);
    const part = b.temp('u32', `(u32)${b.link.call('__Porffor_typedArray_part', [ num32(type), num32(size), piece(C.i32, `(i32)${a}`), at(missing(start) ? '0.0' : b.f64(start)), at(missing(end) ? `(double)BUFLEN(${a})` : b.f64(end)) ]).text}`);
    const out = b.temp('u64', `${hex(boxBits(type))} | ${part}`);
    b.line(`if (UNLIKELY(!${part})) {`);
    b.genericNative(i, name, t, args, false, v => b.line(`${out} = ${b.em.conv(v, 'box')};`));
    b.line('}');
    return box(b.full(i), out);
  };
  for (const k of [ 'set', 'subarray' ]) table[`${x}.prototype.${k}`].anyway = true;
}

// see __Math_hypot
const HYPOT = `
static NOINLINE double js_hypot_of(const double* l, int n) {
  double most = 0, sum = 0, rest = 0;
  int nan = 0;
  for (int i = 0; i < n; i++) {
    const double x = fabs(l[i]);
    if (x > most) most = x;
    nan |= x != x;
  }
  if (most == INFINITY) return INFINITY;
  if (nan) return NAN;
  if (most == 0) return 0;
  for (int i = 0; i < n; i++) {
    const double part = fabs(l[i]) / most, more = part * part - rest, next = sum + more;
    rest = next - sum - more;
    sum = next;
  }
  return sqrt(sum) * most;
}
static inline double js_hypot(double x, double y) {
  x = fabs(x); y = fabs(y);
  const double all = x + y, most = x > y ? x : y;
  if (UNLIKELY(!(all > 0 && all < INFINITY))) return js_hypot_of((double[]){ x, y }, 2);
  x /= most; y /= most;
  return sqrt(x * x + y * y) * most;
}`;
const REJOIN = `
// the parts between one text with another one between them
static NOINLINE u64 str_rejoin(u64 s, u64 from, u64 to) {
  const u32 n = SLEN(s), m = SLEN(from);
  if (m == 1 && SLEN(to) == 1) return str_replace(s, from, to, 1);
  const u32 count = m ? str_finds(s, from, 0, -1) : n > 1 ? str_finds(s, from, 1, n - 1) : 0;
  return count ? str_fill(s, to, count, 2, 0) : s;
}
static NOINLINE u64 str_reversed(u64 s) {
  const u32 n = SLEN(s), wide = SWIDE(s);
  if (n < 2) return s;
  const u32 r = str_new(n, wide);
  if (wide) for (u32 i = 0; i < n; i++) ((u16*)(MEM + r + 4))[i] = ((const u16*)SCHARS(s))[n - 1 - i];
    else for (u32 i = 0; i < n; i++) MEM[r + 4 + i] = SCHARS(s)[n - 1 - i];
  return STR_B(r, wide);
}`, RX_REJOIN = `
static NOINLINE u64 rx_rejoin(rx_fn f, rx_every every, u64 s, u64 to) {
  const u32 count = SLEN(s) ? rx_spots(f, every, s, 0, -1, 1, 1) : 0;
  return count ? str_fill(s, to, count, 2, 0) : s;
}`;
// see unsplit in strings.js
export const rejoin = (b, i) => {
  const back = i.a[0].x.key === 'reverse', x = back ? i.a[0].a[0] : i.a[0], [ s, by ] = x.a.map(x => b.val(x));
  if (s.av.f & NIL) b.throwNil(s, x);
  const text = b.temp('u64', b.str({ ...s, av: withFlags(s.av, S) }));
  extra(b, REJOIN);
  if (back) return string(`str_reversed(${text})`);
  const to = b.str(i.a[1] ? b.val(i.a[1]) : b.em.constV(',')), re = by.av.o.length ? regex(b, by, true, null, true) : { text: by };
  if (re.text) return string(`str_rejoin(${text}, ${b.str(re.text)}, ${to})`);
  extra(b, RX_REJOIN);
  return string(`rx_rejoin(${re.fn}, ${re.every}, ${text}, ${to})`);
};

// arguments that have to be a text or a number, for typed code and for the library
const primitives = (b, i, args, hint) => args.map((x, k) => { const h = hint(x, k); return h ? b.primitive(i, x, h) : x; });
const forTyped = (b, i, name, args) => primitives(b, i, args, (x, k) => (x.av.o.length || x.av.f & O) && hintOf(name, k));
const forLibrary = (b, i, name, thisv, args) => { const avs = args.map(x => x.av); return primitives(b, i, args, (x, k) => x.av.o.some(isTyped) && turns(name, k, thisv.av, avs)); };
const apart = (b, i, name, f, thisv, args) => {
  const own = /hasOwn/.test(name), out = b.temp(own ? 'int' : 'u64', '0'), give = v => b.line(`${out} = ${b.em.conv(v, own ? 'b' : 'box')};`);
  const of = v => asked(name, thisv, args, () => v), { x } = asked(name, thisv, args, x => keep(b, x));
  const go = (args, call) => args.some(x => isBot(x.av)) ? b.line('__builtin_unreachable();') : call(args);
  b.split(x,
    o => { const v = of(o); go(forTyped(b, i, name, v.args), args => give(f(b, i, v.thisv, args, false, name))); },
    o => { const v = of(o); go(forLibrary(b, i, name, v.thisv, v.args), args => b.genericNative(i, name, v.thisv, args, false, give)); });
  return own ? bool(out) : box(b.full(i), out);
};
// only symbols themselves have a text, objects that become one don't
const described = (b, i, v) => {
  const text = (v, set) => { const x = b.primitive(i, v, 'string'); if (isBot(x.av)) b.line('__builtin_unreachable();'); else set(b.str(x)); };
  let out = null;
  if (!(v.av.f & (SYM | O))) { text(v, code => { out = code; }); return out === null ? b.em.constV(undefined) : string(out); }
  const any = (v, set) => b.genericNative(i, 'String', b.em.constV(undefined), [ v ], false, r => set(b.em.conv(r, 'box')));
  if (!v.av.o.some(isTyped)) { any(v, code => { out = code; }); return string(out); }
  out = b.temp('u64', '0');
  b.split(keep(b, v), o => text(o, code => b.line(`${out} = ${code};`)), o => any(o, code => b.line(`${out} = ${code};`)));
  return string(out);
};
export const emitNative = (b, i, name, thisv, args, isNew) => {
  const how = b.howCalled(i), f = how.general && !table[name]?.anyway || (name.startsWith('String.prototype.') ? b.odd(thisv) : name.startsWith('Number.prototype.') && (thisv.av.o.length || thisv.av.f & ~(NUM | NZ))) || isNew && !/^(Array|Object|Date|(Weak)?(Map|Set))$/.test(name) && !(name in ELEMENTS) ? null : table[name];
  if (f && how.apart && name in ASKS && !isNew) return apart(b, i, name, f, thisv, args);
  if (f && name === 'String' && args.length) return described(b, i, args[0]);
  const mapped = f ? forTyped(b, i, name, args) : args;
  if (mapped.some(x => isBot(x.av))) { b.line('__builtin_unreachable();'); return b.em.constV(undefined); }
  if (name in promises && isNew === (name === 'Promise')) try { return promises[name](b, i, thisv, args); } catch (e) { if (e !== NONE) throw e; }
  if (name === 'Array' && how.general) return box(b.full(i), anyArray(b, args));
  if (f) {
    try { return f(b, i, thisv, mapped, isNew, name); } catch (e) { if (e !== NONE) throw e; }
    args = mapped;
  }
  let out = b.em.constV(undefined);
  b.genericNative(i, name, thisv, isNew ? args : forLibrary(b, i, name, thisv, args), isNew, r => { out = r; });
  return out;
};
