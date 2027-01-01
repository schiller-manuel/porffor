// numbers as text in c. the shortest digits that read back as the same number are found the way zmij finds them,
// https://github.com/vitaut/zmij:
//
// MIT License
//
// Copyright (c) 2025 Victor Zverovich
//
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
// documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
// rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
// persons to whom the Software is furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
// Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
// WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
// COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
// OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

const TWO_DIGITS = Array.from({ length: 100 }, (_, i) => String(i).padStart(2, '0')).join('');

export const numbersOf = st => `
static inline u64 porf_mul64(u64 a, u64 b, u64* low) {
#ifdef __SIZEOF_INT128__
  const unsigned __int128 all = (unsigned __int128)a * b;
  *low = (u64)all;
  return (u64)(all >> 64);
#else
  const u64 a1 = a >> 32, a0 = (u32)a, b1 = b >> 32, b0 = (u32)b, x = a0 * b0, y = a1 * b0 + (x >> 32), z = a0 * b1 + (u32)y;
  *low = z << 32 | (u32)x;
  return a1 * b1 + (y >> 32) + (z >> 32);
#endif
}

// 10^k from k = -342 on: 128 bits, the highest one set, rounded down. each is made when it is first needed
static u64 porf_pow10s[667][2];
static PORF_NOINLINE const u64* porf_pow10(i32 k) {
  u64* const p = porf_pow10s[k + 342];
  if (p[0]) return p;
  u32 x[40] = { 0 };
  i32 n = k < 0 ? 6 - k * 3 / 32 : 6;
  x[n - 1] = 1;
  for (; k < 0; k++) {
    u64 rest = 0;
    for (i32 i = n - 1; i >= 0; i--) { rest = rest << 32 | x[i]; x[i] = (u32)(rest / 5); rest %= 5; }
  }
  for (; k > 0; k--) {
    u64 more = 0;
    for (i32 i = 0; i < n; i++) { more += (u64)x[i] * 5; x[i] = (u32)more; more >>= 32; }
    if (more) x[n++] = (u32)more;
  }
  while (!x[n - 1]) n--;
  const i32 up = __builtin_clz(x[n - 1]);
  const u64 low = (u64)x[n - 3] << 32 | x[n - 4];
  p[1] = low << up | (u64)x[n - 5] >> (32 - up);
  p[0] = ((u64)x[n - 1] << 32 | x[n - 2]) << up | low >> 1 >> (63 - up);
  return p;
}

// 16 digits, one more and the exponent of the first
typedef struct { u64 digits; i32 e; u32 last; } porf_decimal;
static inline porf_decimal porf_decimal_of(u64 whole, u32 last, i32 e) {
  const i32 few = whole < 1000000000000000ull;
  return (porf_decimal){ few ? whole * 10 + last : whole, e + 16 - few, few ? 0 : last };
}
// numbers with the same exponent are multiplied with the same power of ten
typedef struct { u64 high, low, half; i32 e, shift; } porf_scale;
static porf_scale porf_scales[2047];
static PORF_NOINLINE const porf_scale* porf_scale_of(u32 at) {
  porf_scale* const s = porf_scales + at;
  if (s->high) return s;
  const i32 e2 = (i32)at - 1075;
  s->e = (e2 * 78913) >> 18;
  s->shift = e2 + ((s->e + 1) * -217707 >> 16) + 7;
  const u64* const pow = porf_pow10(-s->e - 1);
  s->low = pow[1]; s->half = pow[0] >> (7 - s->shift); s->high = pow[0];
  return s;
}
static inline porf_decimal porf_num_scaled(u64 m, const porf_scale* s) {
  const u64 x = m << s->shift;
  u64 low, none, tenths;
  const u64 high = porf_mul64(s->high, x, &low), more = low + porf_mul64(s->low, x, &none), top = high + (more < low);
  // the rest and how far a number may be away, as parts of 2^64. mostly none of the two ends is reached
  const u64 rest = top << 58 | more >> 6, half = s->half + (1 - (m & 1));
  const u32 up = rest + half < rest, down = half > rest;
  u32 last = (u32)porf_mul64(rest, 10, &tenths);
  last += tenths > 0x7ffffffffffffff9ull;
  if (rest == 1ull << 62) last = 2;
  return porf_decimal_of((top >> 6) + up, up | down ? 0 : last, s->e);
}
// powers of two, where the next smaller number is nearer than the next larger one, and numbers below 2^-1022
static PORF_NOINLINE porf_decimal porf_num_odd(u64 m, u32 at) {
  if (!at) {
    porf_decimal r = porf_num_scaled(m, porf_scale_of(1));
    for (; r.digits < 1000000000000000ull; r.e--) r.digits *= 10;
    return r;
  }
  const i32 e2 = (i32)at - 1075, e = (e2 * 315653 - 131072) >> 20, shift = e2 + ((e + 1) * -217707 >> 16) + 7;
  const u64* const pow = porf_pow10(-e - 1);
  const u64 rest = pow[0] << (46 + shift) | pow[1] >> (18 - shift), half = pow[0] >> (7 - shift);
  const u32 up = half > ~rest, down = half >> 1 > rest;
  u64 tenths;
  u32 last = (u32)porf_mul64(rest, 10, &tenths), least;
  last += tenths > 1ull << 63;
  least = (u32)porf_mul64(rest - (half >> 1), 10, &tenths);
  least += tenths != 0;
  return porf_decimal_of((pow[0] >> (18 - shift)) + up, up | down ? 0 : last < least ? least : last, e);
}
static PORF_NOINLINE porf_decimal porf_num_decimal(u64 bits) {
  const u64 m = bits & ((1ull << 52) - 1);
  const u32 at = (u32)(bits >> 52);
  return m && at ? porf_num_scaled(m | 1ull << 52, porf_scale_of(at)) : porf_num_odd(m, at);
}

// the 8 digits of x, one in each byte, the first one highest
static inline u64 porf_8_digits(u64 x) {
  x += 4294957296 * (x * 109951163 >> 40);
  x += 65436 * (x * 5243 >> 19 & 0x7f0000007f);
  return x + 246 * (x * 103 >> 10 & 0xf000f000f000f);
}
#define PORF_ZEROS 0x3030303030303030ull
#ifndef __TINYC__
typedef u64 porf_2x64 __attribute__((vector_size(16)));
typedef u32 porf_4x32 __attribute__((vector_size(16)));
typedef u16 porf_8x16 __attribute__((vector_size(16)));
typedef u8 porf_16x8 __attribute__((vector_size(16)));
#endif
// as text, and how many there are without zeros at the end
static inline u32 porf_16_digits(u64 x, u64* a, u64* b) {
  const u64 h = x / 100000000, l = x % 100000000;
#ifdef __TINYC__
  *a = __builtin_bswap64(porf_8_digits(h));
  *b = __builtin_bswap64(porf_8_digits(l));
#else
  const u64 h4 = h * 109951163 >> 40, l4 = l * 109951163 >> 40;
  const porf_4x32 y = (porf_4x32)(porf_2x64){ h4 | (h - h4 * 10000) << 32, l4 | (l - l4 * 10000) << 32 };
  const porf_8x16 z = (porf_8x16)((y << 16) - (y * 5243 >> 19) * 6553599);
  const porf_2x64 all = (porf_2x64)((z << 8) - (z * 103 >> 10) * 2559);
  *a = all[0];
  *b = all[1];
#endif
  const u32 n = *b ? 16 - ((u32)__builtin_clzll(*b) >> 3) : 8 - ((u32)__builtin_clzll(*a) >> 3);
  *a |= PORF_ZEROS;
  *b |= PORF_ZEROS;
  return n;
}

#define PORF_TWO_DIGITS "${TWO_DIGITS}"
static inline u32 porf_digits(u32 v) {
  return v < 10u ? 1 : v < 100u ? 2 : v < 1000u ? 3 : v < 10000u ? 4 : v < 100000u ? 5 : v < 1000000u ? 6 : v < 10000000u ? 7 : v < 100000000u ? 8 : v < 1000000000u ? 9 : 10;
}
static inline u8* porf_write_u32(u8* p, u32 v) {
  u8* const end = p + porf_digits(v);
  u8* q = end;
  while (v >= 100u) {
    const u32 rest = v / 100u;
    memcpy(q -= 2, &PORF_TWO_DIGITS[(v - rest * 100u) * 2u], 2);
    v = rest;
  }
  if (v >= 10u) memcpy(p, &PORF_TWO_DIGITS[v * 2u], 2);
    else *p = (u8)('0' + v);
  return end;
}
// below 10^8, always writes 8 bytes
static inline u8* porf_write_8(u8* p, u64 v) {
  const u64 x = porf_8_digits(v);
  const u32 zeros = (u32)__builtin_clzll(x | 1) >> 3;
  const u64 text = __builtin_bswap64((x | PORF_ZEROS) << zeros * 8);
  memcpy(p, &text, 8);
  return p + 8 - zeros;
}
// below 10^16
static inline u8* porf_write_16(u8* p, u64 v) {
  if (v < 100000000) return porf_write_8(p, v);
  p = porf_write_8(p, v / 100000000);
  const u64 text = __builtin_bswap64(porf_8_digits(v % 100000000) | PORF_ZEROS);
  memcpy(p, &text, 8);
  return p + 8;
}

static char* porf_num_write_exp(char* p, const char* digits, i32 k, i32 e) {
  *p++ = digits[0];
  if (k > 1) {
    *p++ = '.';
    memcpy(p, digits + 1, (size_t)(k - 1));
    p += k - 1;
  }
  *p++ = 'e';
  *p++ = e < 0 ? '-' : '+';
  return (char*)porf_write_u32((u8*)p, (u32)(e < 0 ? -e : e));
}
static i32 porf_decimal_text(porf_decimal x, char* digits) {
  u64 text[2];
  const u32 n = porf_16_digits(x.digits, text, text + 1);
  memcpy(digits, text, 16);
  digits[16] = (char)('0' + x.last);
  return x.last ? 17 : (i32)n;
}
static i32 porf_num_shortest(f64 d, char* digits, i32* e) {
  u64 bits;
  memcpy(&bits, &d, 8);
  const porf_decimal x = porf_num_decimal(bits);
  *e = x.e;
  return porf_decimal_text(x, digits);
}
// below 10^-6, from 10^15 on and what is whole
static PORF_NOINLINE u8* porf_num_write_far(u8* p, porf_decimal x) {
  char digits[17];
  const i32 n = porf_decimal_text(x, digits), whole = x.e + 1;
  if (whole < 0 || whole > 21) return (u8*)porf_num_write_exp((char*)p, digits, n, x.e);
  memset(p, '0', (size_t)whole);
  memcpy(p, digits, (size_t)(n < whole ? n : whole));
  p += whole;
  if (n <= whole) return p;
  *p = '.';
  memcpy(p + 1, digits + whole, (size_t)(n - whole));
  return p + 1 + n - whole;
}
static inline PORF_ALWAYS_INLINE u8* porf_decimal_write(u8* p, porf_decimal x) {
  if (__builtin_expect((u32)(x.e + 6) > 20, 0)) return porf_num_write_far(p, x);
  u64 a, b;
  const u32 few = porf_16_digits(x.digits, &a, &b), n = x.last ? 17 : few;
  u8* q = p + 1;
  if (x.e < 0) {
    memcpy(p, "0.000000", 8);
    q -= x.e;
  }
  memcpy(q, &a, 8);
  memcpy(q + 8, &b, 8);
  q[16] = (u8)('0' + x.last);
  if (x.e < 0) return q + n;
  // up to the point one place back
  u32 k = (u32)x.e + 1;
  if (n <= k) return porf_num_write_far(p, x);
  if (__builtin_expect(k > 7, 0)) {
    memcpy(p, &a, 8);
    p += 8;
    a = b;
    k -= 8;
  }
  const u64 after = ~0ull << k * 8;
  a = (a & ~after) | (u64)'.' << k * 8 | (a & after) << 8;
  memcpy(p, &a, 8);
  return q + n;
}
static PORF_NOINLINE u8* porf_num_write_odd(u8* p, u64 bits) { return porf_decimal_write(p, porf_num_decimal(bits)); }
static PORF_NOINLINE u8* porf_num_write_long(u8* p, f64 d) {
  u64 bits;
  memcpy(&bits, &d, 8);
  const u64 m = bits & ((1ull << 52) - 1);
  const porf_scale* const s = porf_scales + (bits >> 52);
  // the first number of its kind, powers of two and denormals
  if (__builtin_expect(!s->high || !m, 0)) return porf_num_write_odd(p, bits);
  return porf_decimal_write(p, porf_num_scaled(m | 1ull << 52, s));
}
// from 0 to 10^8 and not whole. up to 6 places are at most 15 digits, the only ones that short
static PORF_NOINLINE u8* porf_num_write_short(u8* p, f64 d) {
  const u64 v = (u64)(d * 1e6 + .5);
  if ((f64)v / 1e6 != d) return porf_num_write_long(p, d);
  p = porf_write_8(p, v / 1000000);
  const u64 places = porf_8_digits(v % 1000000), text = __builtin_bswap64(places << 8 | 0x2e30303030303030);
  memcpy(p, &text, 8);
  return p + 7 - ((u32)__builtin_ctzll(places) >> 3);
}
// a finite number, up to 25 bytes are written
${st}u8* porf_num_write(u8* p, f64 d) {
  *p = '-';
  p += d < 0;
  d = fabs(d);
  if (d < 9007199254740992.0 && (f64)(u64)d == d) return porf_write_16(p, (u64)d);
  return d < 1e8 ? porf_num_write_short(p, d) : porf_num_write_long(p, d);
}

// and back
static const u64 porf_tens[20] = { ${Array.from({ length: 20 }, (_, i) => `${10n ** BigInt(i)}ull`).join(', ')} };
static const f64 porf_powers[23] = { ${Array.from({ length: 23 }, (_, i) => `1e${i}`).join(', ')} };
// how many digits 8 characters begin with. all: 128 for each that is looked at
static inline u32 porf_count_digits(u64 w, u64 all) {
  const u64 odd = (((w ^ 0x3030303030303030ull) + 0x7676767676767676ull) | w) & all;
  return odd ? (u32)__builtin_ctzll(odd) >> 3 : 8;
}
// of 8 digits without the 48, the first one lowest
static inline u32 porf_digits_sum(u64 w) {
  w = w * 10 + (w >> 8);
  return (u32)(((w & 0xff000000ffull) * 0xf424000000064ull + ((w >> 16) & 0xff000000ffull) * 0x271000000001ull) >> 32);
}
static inline u64 porf_digits_value(u64 w, u32 n) { return porf_digits_sum((w ^ 0x3030303030303030ull) << (32 - n * 4) << (32 - n * 4)); }
static inline u32 porf_read_digits(const u8* p, u64* x) {
  u64 w;
  memcpy(&w, p, 8);
  const u32 n = porf_count_digits(w, 0x8080808080808080ull);
  *x = porf_digits_value(w, n);
  return n;
}
static inline u32 porf_read_digits_to(const u8* p, const u8* end, u64* x) {
  if (p >= end) { *x = 0; return 0; }
  u64 w;
  memcpy(&w, p, 8);
  const u32 room = end - p < 8 ? (u32)(end - p) : 8, all = porf_count_digits(w, 0x8080808080808080ull), n = all < room ? all : room;
  *x = porf_digits_value(w, n);
  return n;
}
// for 8 without the 48
#define PORF_NO_DIGITS(w) (((w) | ((w) + 0x0606060606060606ull)) & 0xf0f0f0f0f0f0f0f0ull)
// adds all digits that follow to m, gives where they end
static inline const u8* porf_read_all(const u8* p, const u8* end, u64* m) {
  u64 v = *m, w;
  while (end - p >= 8) {
    memcpy(&w, p, 8);
    w ^= 0x3030303030303030ull;
    if (PORF_NO_DIGITS(w) != 0) break;
    v = v * 100000000 + porf_digits_sum(w);
    p += 8;
  }
  while (p < end && (u8)(*p - '0') < 10) v = v * 10 + (u64)(*p++ - '0');
  *m = v;
  return p;
}
// m * 10^q by the method of Eisel and Lemire, https://arxiv.org/abs/2101.11408, NaN when it can't tell
static f64 porf_scaled(u64 m, i32 q) {
  if (q < -342 || q > 308) return NAN;
  const u64* const power = porf_pow10(q);
  const i32 up = __builtin_clzll(m);
  u64 low, more, rest;
  m <<= up;
  u64 high = porf_mul64(m, power[0], &low);
  if ((high & 511) == 511) {
    more = porf_mul64(m, power[1] + (q < 0 && q >= -27), &rest); // those are rounded up
    low += more;
    if (low < more) high++;
  }
  const i32 top = (i32)(high >> 63), by = top + 9;
  u64 bits = high >> by;
  i32 e = ((217706 * q) >> 16) + 63 + top - up + 1023;
  if (e <= 0 || e >= 2046) return NAN;
  if (low <= 1 && q >= -4 && q <= 23 && (bits & 3) == 1 && bits << by == high) bits--;
  bits = (bits + (bits & 1)) >> 1;
  if (bits >> 53) { bits = 1ull << 52; e++; }
  return porf_bits_to_f64((bits & 0xfffffffffffffull) | (u64)e << 52);
}
static PORF_NOINLINE f64 porf_read_num(u64 m, i32 q) {
  if (m >> 53 == 0) {
    if (q >= -22 && q <= 0) return (f64)(i64)m / porf_powers[-q];
    if (q > 0 && q <= 22) return (f64)(i64)m * porf_powers[q];
    if (!m) return 0;
  }
  const f64 d = porf_scaled(m, q);
  if (d == d) return d;
  char text[32];
  snprintf(text, sizeof text, "%llue%d", (unsigned long long)m, (int)q);
  return strtod(text, NULL);
}
// 1 to 8 characters, digits with or without a sign and a point. 0: it's something else
static inline PORF_ALWAYS_INLINE int porf_read_short(const u8* p, u32 n, f64* out) {
  const u32 free = 64 - n * 8;
  u64 w;
  memcpy(&w, p, 8);
  w = (w ^ 0x3030303030303030ull) << free;
  u64 odd = PORF_NO_DIGITS(w);
  if (__builtin_expect(odd == 0, 1)) { *out = (f64)porf_digits_sum(w); return 1; }
  u32 at = (u32)__builtin_ctzll(odd) & 56, c = (u32)(w >> at) & 255;
  const int sign = at == free && n != 1 && (c == ('-' ^ '0') || c == ('+' ^ '0')), minus = sign && c == ('-' ^ '0');
  if (sign) {
    w ^= (u64)c << at;
    n--;
    odd = PORF_NO_DIGITS(w);
  }
  if (odd != 0) {
    at = (u32)__builtin_ctzll(odd) & 56;
    if (((w >> at) & 255) != ('.' ^ '0') || n == 1) return 0;
    w = (w & ((1ull << at) - 1)) << 8 | (w & ~((256ull << at) - 1));
    if (PORF_NO_DIGITS(w) != 0) return 0;
  } else at = 56;
  const f64 d = (f64)porf_digits_sum(w) / porf_powers[7 - at / 8];
  *out = minus ? -d : d;
  return 1;
}
`;
