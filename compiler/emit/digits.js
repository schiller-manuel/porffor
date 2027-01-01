// the text of a number that is only filled up in front or gets into a longer text stays the number until then,
// so n.toString(16).padStart(2, '0') makes one text and `#${n.toString(16)}` none of its own
import { AV, S, NUM, NZ, constOf } from '../analyze/value.js';
import { valueRep } from './layout.js';

// n characters of a whole number, zeros come in front when it has less
const DIGITS = `
static const char BASE_DIGITS[] = "0123456789abcdefghijklmnopqrstuvwxyz";
static inline __attribute__((always_inline)) u32 base_len(i64 v, u32 radix) {
  u64 a = v < 0 ? 0 - (u64)v : (u64)v;
  u32 n = v < 0;
  if (radix == 10) {
    for (; a >> 32; a /= 1000000000) n += 9;
    return n + porf_digits((u32)a);
  }
  if (!(radix & (radix - 1))) return n + (63 - (u32)__builtin_clzll(a | 1)) / (u32)__builtin_ctz(radix) + 1;
  do n++; while (a /= radix);
  return n;
}
static inline __attribute__((always_inline)) u8 *put_base(u8 *o, i64 v, u32 n, u32 radix) {
  u64 a = v < 0 ? 0 - (u64)v : (u64)v;
  const u32 first = v < 0;
  u32 k = n;
  if (radix == 10) {
    for (; k - first > 1; a /= 100) memcpy(o + (k -= 2), &PORF_TWO_DIGITS[a % 100 * 2], 2);
    if (k > first) o[first] = (u8)('0' + a);
  } else if (radix & (radix - 1)) for (; k > first; a /= radix) o[--k] = (u8)BASE_DIGITS[a % radix];
  else for (; k > first; a >>= __builtin_ctz(radix)) o[--k] = (u8)BASE_DIGITS[a & (radix - 1)];
  if (first) *o = '-';
  return o + n;
}
// at least to characters
static inline __attribute__((always_inline)) u8 *put_padded(u8 *o, i64 v, u32 n, u32 radix, u32 by) {
  const u32 m = base_len(v, radix);
  for (u32 i = 0; i < n - m; i++) o[i] = (u8)by;
  return put_base(o + (n - m), v, m, radix);
}
static inline __attribute__((always_inline)) u32 pad_len(i64 v, u32 to, u32 radix) { const u32 n = base_len(v, radix); return n < to ? to : n; }
// how many characters to fill up to, more than anyone has is for the library
static inline u32 pad_to(double to) { return !(to >= 1) ? 0 : to > 65536 ? 65537 : (u32)to; }
static inline __attribute__((always_inline)) u64 base_text_in(i64 v, u32 radix, u32 to, u32 by) {
  const u32 m = base_len(v, radix), n = m < to ? to : m;
  if (n == 1) return str_char((u8)BASE_DIGITS[v]);
  if (UNLIKELY(n > 65536)) return 0;
  const u32 p = str_new(n, 0);
  u8 *const o = MEM + p + 4;
  if (radix == 16 && n <= 8 && v >= 0 && (n == m || by == '0')) {
    u64 x = (u64)v;
    x = (x | x << 16) & 0x0000ffff0000ffffull;
    x = (x | x << 8) & 0x00ff00ff00ff00ffull;
    x = (x | x << 4) & 0x0f0f0f0f0f0f0f0full;
    x += 0x3030303030303030ull + ((x + 0x0606060606060606ull) >> 4 & 0x0101010101010101ull) * 39;
    x = __builtin_bswap64(x) >> (8 - n) * 8;
    memcpy(o, &x, 8);
  } else {
    if (n > m) memset(o, (int)by, n - m);
    put_base(o + (n - m), v, m, radix);
  }
  return STR_B(p, 0);
}
static inline __attribute__((always_inline)) u64 num_text_in(double d, u32 radix, u32 to, u32 by) {
  if (LIKELY(fabs(d) <= 9007199254740991.0) && (double)(i64)d == d) return base_text_in((i64)d, radix, to, by);
  return to ? 0 : porf_pack(porf_num_to_radix(d, (i32)radix));
}`;
// any base from 2 to 36, 0 for others
const ANY_BASE = `
static NOINLINE u64 num_text_any(double d, double radix) { return radix >= 2 && radix < 37 ? num_text_in(d, (u32)radix, 0, 0) : 0; }`;
const only = (av, f) => av instanceof AV && !(av.f & ~f) && !av.o.length;
const isNumber = av => only(av, NUM | NZ) && (av.f & NUM) !== 0;
const isWhole = av => valueRep(av, false) !== 'f64';
const copies = i => i.op === 'toprim' || i.op === 'refine';
const WIDEST = 64; // characters a part of a sum is filled up to

export default B => {
  const add = (b, text) => { if (!b.em.extra.some(x => x.text === text)) b.em.extra.push({ text }); };
  const calls = (b, i, name) => {
    if (b.isGeneral(i) || (b.c.general ?? b.c).nodes[i.id]?.outside) return false;
    const list = b.a.methods(b.v, b.av(i.a[0]), i.x.key), f = list[0]?.[1];
    return list.length === 1 && !f.f && f.o.length === 1 && f.o[0].native === name;
  };
  // the number a text is made of, and in which base
  const madeOf = (b, i) => {
    if (i.op === 'bin') {
      const at = i.x === '+' ? i.a.findIndex(x => constOf(b.av(x))?.v === '') : -1;
      if (at === -1 || b.folded.has(i) || b.extended.has(i) || b.spares.has(i) || b.tabled.has(i) || b.c.appends?.has(i)) return null;
      return isNumber(b.av(i.a[1 - at])) ? { of: i.a[1 - at], radix: 10 } : null;
    }
    if (i.op === 'call') {
      const f = b.av(i.a[0]);
      return i.a.length === 3 && !f.f && f.o.length === 1 && f.o[0].native === 'String' && isNumber(b.av(i.a[2])) && !b.isGeneral(i) ? { of: i.a[2], radix: 10 } : null;
    }
    if (i.x.key !== 'toString' || i.a.length > 2 || !isNumber(b.av(i.a[0])) || !calls(b, i, 'Number.prototype.toString')) return null;
    const k = i.a.length < 2 ? { v: undefined } : constOf(b.av(i.a[1])), radix = k && (k.v === undefined ? 10 : k.v);
    return Number.isInteger(radix) && radix >= 2 && radix <= 36 ? { of: i.a[0], radix } : null;
  };
  // fills it up in front with one character
  const fills = (b, i) => {
    if (i.op !== 'callm' || i.x.key !== 'padStart' || i.a.length < 2 || i.a.length > 3 || !only(b.av(i.a[0]), S) || !isNumber(b.av(i.a[1])) || !calls(b, i, 'String.prototype.padStart')) return null;
    const k = i.a.length < 3 ? { v: undefined } : constOf(b.av(i.a[2])), by = k && (k.v === undefined ? ' ' : String(k.v));
    return by?.length === 1 && by < '\u0100' ? { by: by.charCodeAt(0), to: i.a[1] } : null;
  };
  const upTo = (b, d) => { const k = d.to && constOf(b.av(d.to)); return k ? k.v >= 1 ? Math.trunc(k.v) : 0 : null; };
  // whether the number is enough for what uses the text
  const suits = (b, i, d) => i.uses.every(u => !b.used.has(u) || takes(b, u, i, d));
  const takes = (b, u, i, d) => {
    if (u.b !== i.b || b.isConst(u) || u.a.filter(x => x === i).length !== 1) return false;
    if (copies(u)) return u.a[0] === i && !b.checked(u) && suits(b, u, d);
    if (u.op === 'callm') return !d.to && u.a[0] === i && fills(b, u) !== null;
    if (u.op !== 'bin' || u.x !== '+' || !b.looksIn(u, i)) return false;
    return d.radix === 10 && !d.to || isWhole(b.av(d.of)) && (!d.to || upTo(b, d) !== null && upTo(b, d) <= WIDEST);
  };
  B.digits = function (i) {
    if (!this.spares || !(i.op === 'callm' ? i.x.key === 'toString' || i.x.key === 'padStart' : i.op === 'call' || i.op === 'bin' || copies(i))) return null;
    let d = this.numerals.get(i);
    if (d !== undefined) return d;
    this.numerals.set(i, null);
    const { fn } = this.c;
    if (i.t || !i.uses.length || !this.used.has(i) || this.isConst(i) || this.checked(i) || fn.async || fn.generator || this.inPieces() || this.entries?.some(e => e.i.b === i.b)) return null;
    d = copies(i) ? this.digits(i.a[0]) : i.op === 'callm' && i.x.key === 'padStart' ? this.filled(i) : madeOf(this, i);
    if (d && !copies(i) && !suits(this, i, d)) d = null;
    this.numerals.set(i, d);
    return d;
  };
  // what fills up the text of such a number
  B.filled = function (i) {
    const of = i.op === 'callm' && this.digits(i.a[0]), by = of && fills(this, i);
    return by ? { ...of, ...by, sure: isWhole(this.av(of.of)) && upTo(this, by) !== null && upTo(this, by) <= 65536 } : null;
  };
  const inBase = (b, radix, whole) => {
    const name = `${whole ? 'base' : 'num'}_text${radix}`;
    add(b, DIGITS);
    add(b, `
static NOINLINE u64 ${name}(${whole ? 'i64' : 'double'} v, u32 to, u32 by) { return ${whole ? 'base' : 'num'}_text_in(v, ${radix}, to, by); }`);
    return name;
  };
  const wholeOf = (b, v) => v.rep === 'i64' ? v.code : v.rep === 'i32' ? b.int32(v) : `(i64)${b.f64(v)}`;
  // 0 when the library has to fill it up
  B.numeralText = function (d) {
    const v = this.val(d.of), whole = isWhole(v.av), to = upTo(this, d);
    if (d.radix === 10 && !d.to) return this.str(v);
    return `${inBase(this, d.radix, whole)}(${whole ? wholeOf(this, v) : this.f64(v)}, ${!d.to ? 0 : to === null ? `pad_to(${this.f64(this.val(d.to))})` : Math.min(to, 65537)}, ${d.by ?? 0})`;
  };
  // sure: otherwise 0 for a base there isn't
  B.inBase = function (v, radix) {
    const k = constOf(radix.av)?.v;
    if (k === undefined) { add(this, DIGITS); add(this, ANY_BASE); return { code: `num_text_any(${this.f64(v)}, ${this.f64(radix)})`, sure: false }; }
    return k >= 2 && k < 37 ? { code: `${inBase(this, Math.trunc(k), isWhole(v.av))}(${isWhole(v.av) ? wholeOf(this, v) : this.f64(v)}, 0, 0)`, sure: true } : null;
  };
  // see partsOf in strings.js. n: as long as it always is, otherwise the most it can be
  B.numeralPart = function (v) {
    const { of, radix, by } = v.digits, { lo, hi } = this.av(of), to = upTo(this, v.digits) ?? 0;
    const length = x => Math.max(x.toString(radix).length, to), least = length(Math.max(lo, 0)), longest = Math.max(length(lo), length(hi));
    add(this, DIGITS);
    const int = this.temp('const i64', wholeOf(this, this.val(of))), fill = to > 1 && !(by === 48 && lo >= 0), size = to > 1 ? `pad_len(${int}, ${to}, ${radix})` : `base_len(${int}, ${radix})`;
    return { int, size, box: v.code, ...least === longest ? { n: longest } : { most: longest }, put: (n = size) => `put_${fill ? 'padded' : 'base'}(o, ${int}, ${n}, ${radix}${fill ? `, ${by}` : ''})` };
  };
};
