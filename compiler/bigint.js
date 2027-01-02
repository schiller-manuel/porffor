// BigInts in c. One is a word: from -(2 ** 62) to 2 ** 62 - 1 twice its value, any other the address of a block in the upper half and 1.
// A jsval has what fits 42 bits itself and else a block, for what is no block in a word too
import { TYPES } from './types.js';

export const BIGINT_ERROR = '__Porffor_bigint_error';

const HEAD = 0xFFF8000000000000n | BigInt(TYPES.bigint) << 43n | 1n << 42n, hex = x => `0x${x.toString(16)}ull`;
// what a jsval has with the address of a block
export const BLOCK = HEAD | 1n << 41n;
// the jsval and the word of a value, null when it needs a block
export const boxOf = v => v >= 2n ** 31n - 2n ** 41n && v < 2n ** 41n ? HEAD | BigInt.asUintN(42, v) : null;
export const wordOf = v => BigInt.asIntN(63, v) === v ? BigInt.asUintN(64, v << 1n) : null;
export const BIGINT_WORDS = `
// the lowest digit first, the highest is never 0
typedef struct porf_bigint { u32 neg, len; u64 d[]; } porf_bigint;
#define PORF_BIG(w) ((porf_bigint*)(MEM + (u32)((w) >> 32)))
#define PORF_BIG_AT(p) ((u64)(p) << 32 | 1)
// a jsval that has a block
#define PORF_BIG_BOXED(b) ((b) >> 31 == ${hex(BLOCK >> 31n)})
#define PORF_BIG_NONE ${hex(HEAD)} // 0n
// what a jsval has room for. below -(2 ** 41) + 2 ** 31 it would look like a block
#define PORF_BIG_IS_SHORT(x) ((u64)(x) + ${hex((1n << 41n) - (1n << 31n))} < ${hex((1n << 42n) - (1n << 31n))})
#define PORF_BIG_SHORT(x) (${hex(HEAD)} | (u64)(x) << 22 >> 22)
#define PORF_BIG_BOX(p) (${hex(BLOCK)} | (p))
`;
// between the two, for programs with BigInts
export const BIGINT_FORMS = `static PORF_RARE jsbits porf_big_pack_slow(u64 w);
static PORF_NOINLINE u64 porf_big_load_block(u32 p);
static inline jsbits porf_big_pack(u64 w) { return !(w & 1) && PORF_BIG_IS_SHORT((i64)w >> 1) ? PORF_BIG_SHORT((i64)w >> 1) : porf_big_pack_slow(w); }
static inline u64 porf_big_load(jsbits b) { return PORF_BIG_BOXED(b) ? porf_big_load_block((u32)b) : (u64)((i64)(b << 22) >> 21); }
static inline u64 porf_big_of(jsval v) { return porf_big_load(v.b); }
static inline jsval porf_big_box(u64 w) { return (jsval){ porf_big_pack(w) }; }
`;

// fail: throws the error of a kind
export default (fail, gc) => `
// @file bigint
PORF_CC jsval ${fail}(i32, f64);
// 0 division by zero, 1 too large, 2 negative exponent, 3 not a whole number, 4 >>>
PORF_NORETURN static void porf_big_fail(i32 kind) {
  ${fail}(kind, 0.0);
  porf_unreachable("BigInt");
}
PORF_NORETURN static void porf_big_broken(f64 d) {
  ${fail}(3, d);
  porf_unreachable("BigInt");
}
// room for n digits up to 31, or on with what calls. what only does so at its end saves no registers
#define PORF_BIG_ROOM(p, n, far) \\
${gc ? `  struct porf_gc_window* const p##_window = &porf_gc_active[(n) >> 1]; \\
  const u32 p = p##_window->cur; \\
  if (__builtin_expect(p >= p##_window->end, 0)) return far; \\
  p##_window->cur = p + (((n) >> 1) + 1) * 16; \\
  porf_gc_kinds[p >> 4] = porf_gc_kind_for_type(${TYPES.bigint})` : `  const u32 p = porf_alloc(8 + (n) * 8, ${TYPES.bigint})`}
static inline u64 porf_big_fill(u32 p, u32 neg, u64 m) {
  porf_bigint* const b = (porf_bigint*)(MEM + p);
  b->neg = neg;
  b->len = 1;
  b->d[0] = m;
  return PORF_BIG_AT(p);
}
static PORF_NOINLINE u64 porf_big_new_far(u32 neg, u64 m) { return porf_big_fill(porf_alloc(16, ${TYPES.bigint}), neg, m); }
static PORF_NOINLINE u64 porf_big_new(u32 neg, u64 m) {
  PORF_BIG_ROOM(p, 1, porf_big_new_far(neg, m));
  return porf_big_fill(p, neg, m);
}
static inline u64 porf_big_sign(u32 neg, u64 m) { return m < (1ull << 62) + neg ? (neg ? 0 - m : m) << 1 : porf_big_new(neg, m); }
static inline u64 porf_big_u64(u64 x) { return x >> 62 == 0 ? x << 1 : porf_big_new(0, x); }
static inline u64 porf_big_s64(u64 x) { return (i64)(x << 1) >> 1 == (i64)x ? x << 1 : porf_big_new((u32)(x >> 63), x >> 63 ? 0 - x : x); }

#if defined(__GNUC__) && !defined(__TINYC__)
#define PORF_BIG_FEW __asm__ __volatile__(""); // keeps a loop over a few digits from getting one of vectors
#else
#define PORF_BIG_FEW
#endif

// 2 ** 30 bits, like node
#define PORF_BIG_MAX (1u << 24)
// one more than allowed, as the highest can turn out to be 0
static u32 porf_big_alloc(u32 n) {
  if (n > PORF_BIG_MAX + 1) porf_big_fail(1);
  return porf_alloc(8 + n * 8, ${TYPES.bigint});
}
static PORF_NOINLINE u64 porf_big_done(u32 p, u32 neg, u32 n) {
  porf_bigint* const b = (porf_bigint*)(MEM + p);
  while (n && b->d[n - 1] == 0) n--;
  if (n == 0 || (n == 1 && b->d[0] < (1ull << 62) + neg)) return n ? porf_big_sign(neg, b->d[0]) : 0;
  if (n > PORF_BIG_MAX) porf_big_fail(1);
  b->neg = neg;
  b->len = n;
  return PORF_BIG_AT(p);
}
static inline u64 porf_big_fill2(u32 p, u32 neg, u64 low, u64 high) {
  porf_bigint* const b = (porf_bigint*)(MEM + p);
  b->neg = neg;
  b->len = 2;
  b->d[0] = low;
  b->d[1] = high;
  return PORF_BIG_AT(p);
}
static PORF_NOINLINE u64 porf_big_new2_far(u32 neg, u64 low, u64 high) { return porf_big_fill2(porf_alloc(24, ${TYPES.bigint}), neg, low, high); }
static PORF_NOINLINE u64 porf_big_new2(u32 neg, u64 low, u64 high) {
  if (high == 0) return porf_big_sign(neg, low);
  PORF_BIG_ROOM(p, 2, porf_big_new2_far(neg, low, high));
  return porf_big_fill2(p, neg, low, high);
}

// the digits of any, d[0] is there for 0 too
typedef struct porf_big_digits { const u64* d; u32 len, neg; } porf_big_digits;
static inline porf_big_digits porf_big_see(u64 w, u64* one) {
  porf_big_digits x;
  if (w & 1) {
    const porf_bigint* const b = PORF_BIG(w);
    x.d = b->d;
    x.len = b->len;
    x.neg = b->neg;
  } else {
    *one = (w >> 63 ? 0 - w : w) >> 1;
    x.d = one;
    x.len = w != 0;
    x.neg = (u32)(w >> 63);
  }
  return x;
}
#define PORF_BIG_SEE(x, w) u64 x##_one; const porf_big_digits x = porf_big_see(w, &x##_one)
static inline u32 porf_clz64(u64 x) { return (u32)__builtin_clzll(x); }
static u64 porf_big_bitlen(porf_big_digits x) { return x.len == 0 ? 0 : (u64)x.len * 64 - porf_clz64(x.d[x.len - 1]); }
// the 64 bits from the highest one on, and whether any after them are set
static u64 porf_big_top(porf_big_digits x, u32* more) {
  const u32 n = x.len, s = porf_clz64(x.d[n - 1]);
  u64 top = x.d[n - 1] << s, rest = 0;
  if (n > 1) {
    if (s) top |= x.d[n - 2] >> (64 - s);
    rest = x.d[n - 2] << s;
    for (u32 i = 0; rest == 0 && i + 2 < n; i++) rest = x.d[i];
  }
  *more = rest != 0;
  return top;
}

static i32 porf_big_cmp_digits(const u64* a, u32 an, const u64* b, u32 bn) {
  if (an != bn) return an < bn ? -1 : 1;
  while (an--) if (a[an] != b[an]) return a[an] < b[an] ? -1 : 1;
  return 0;
}
static PORF_NOINLINE i32 porf_big_cmp_slow(u64 a, u64 b) {
  // what has a block is farther from 0 than what has none
  if (!(b & 1)) return PORF_BIG(a)->neg ? -1 : 1;
  const porf_bigint* const y = PORF_BIG(b);
  if (!(a & 1)) return y->neg ? 1 : -1;
  const porf_bigint* const x = PORF_BIG(a);
  if (x->neg != y->neg) return x->neg ? -1 : 1;
  return x->neg ? porf_big_cmp_digits(y->d, y->len, x->d, x->len) : porf_big_cmp_digits(x->d, x->len, y->d, y->len);
}
static inline i32 porf_big_cmp(u64 a, u64 b) { return (a | b) & 1 ? porf_big_cmp_slow(a, b) : ((i64)a > (i64)b) - ((i64)a < (i64)b); }
// two blocks
static PORF_NOINLINE i32 porf_big_same(u64 a, u64 b) {
  const porf_bigint* const x = PORF_BIG(a);
  const porf_bigint* const y = PORF_BIG(b);
  return x->neg == y->neg && x->len == y->len && x->d[0] == y->d[0] && (x->len == 1 || memcmp(x->d, y->d, (size_t)x->len * 8) == 0);
}
static inline i32 porf_big_eq(u64 a, u64 b) { return a == b || (a & b & 1 && porf_big_same(a, b)); }

// (high, low) / d with high < d
static u64 porf_div_wide(u64 high, u64 low, u64 d, u64* rest) {
  const u32 s = porf_clz64(d);
  if (s) {
    d <<= s;
    high = high << s | low >> (64 - s);
    low <<= s;
  }
  // two steps of 32 bits, a guess is at most 2 too large
  const u64 dh = d >> 32, dl = (u32)d;
  u64 q = 0;
  for (u32 i = 0; i < 2; i++) {
    const u64 next = i == 0 ? low >> 32 : (u32)low;
    u64 guess = high / dh, r = high - guess * dh;
    while (guess >> 32 != 0 || guess * dl > (r << 32 | next)) {
      guess--;
      r += dh;
      if (r >> 32 != 0) break;
    }
    high = (high << 32 | next) - guess * d;
    q = q << 32 | guess;
  }
  *rest = high >> s;
  return q;
}
// the same for a d with its highest bit set and by = (2 ** 128 - 1) / d - 2 ** 64 (Moeller and Granlund 2011)
static inline u64 porf_div_by(u64 high, u64 low, u64 d, u64 by, u64* rest) {
  u64 part, q = porf_mul64(by, high, &part);
  part += low;
  q += high + 1 + (part < low);
  u64 r = low - q * d;
  if (r > part) {
    q--;
    r += d;
  }
  if (r >= d) {
    q++;
    r -= d;
  }
  *rest = r;
  return q;
}

// a + b + *c and a - b - *c
#if defined(__clang__)
static inline u64 porf_add_carry(u64 a, u64 b, _Bool* c) {
  unsigned long long next;
  const u64 r = __builtin_addcll(a, b, *c, &next);
  *c = next;
  return r;
}
static inline u64 porf_sub_carry(u64 a, u64 b, _Bool* c) {
  unsigned long long next;
  const u64 r = __builtin_subcll(a, b, *c, &next);
  *c = next;
  return r;
}
#else
static inline u64 porf_add_carry(u64 a, u64 b, _Bool* c) {
  const u64 s = a + b, r = s + *c;
  *c = (s < a) | (r < s);
  return r;
}
static inline u64 porf_sub_carry(u64 a, u64 b, _Bool* c) {
  const u64 s = a - b, r = s - *c;
  *c = (a < b) | (s < r);
  return r;
}
#endif
// p + q, or p - q for plus = 0, with n and m <= n digits into a block
static inline PORF_ALWAYS_INLINE u64 porf_big_sum_into(u32 at, const u64* p, u32 n, const u64* q, u32 m, u32 neg, u32 plus) {
  porf_bigint* const r = (porf_bigint*)(MEM + at);
  u64* out = r->d;
  u32 more = n - m;
  _Bool c = 0;
  for (; m > 1; m -= 2, p += 2, q += 2, out += 2) {
    const u64 a = p[0], b = p[1], x = q[0], y = q[1];
    const u64 low = plus ? porf_add_carry(a, x, &c) : porf_sub_carry(a, x, &c);
    const u64 high = plus ? porf_add_carry(b, y, &c) : porf_sub_carry(b, y, &c);
    out[0] = low;
    out[1] = high;
  }
  if (m) {
    *out++ = plus ? porf_add_carry(*p, *q, &c) : porf_sub_carry(*p, *q, &c);
    p++;
  }
  for (; more; more--, p++) *out++ = plus ? porf_add_carry(*p, 0, &c) : porf_sub_carry(*p, 0, &c);
  if (!plus && out[-1] == 0) return porf_big_done(at, neg, n);
  if (plus && c) {
    *out = 1;
    if (++n > PORF_BIG_MAX) porf_big_fail(1);
  }
  r->neg = neg;
  r->len = n;
  return PORF_BIG_AT(at);
}
// a << s for s below 64 into out, returns the bits above
static u64 porf_big_shl_digits(u64* out, const u64* a, u32 n, u32 s) {
  if (s == 0) {
    memmove(out, a, (size_t)n * 8);
    return 0;
  }
  u64 carry = 0;
  for (u32 i = 0; i < n; i++) {
    const u64 x = a[i];
    out[i] = x << s | carry;
    carry = x >> (64 - s);
  }
  return carry;
}
static void porf_big_shr_digits(u64* out, const u64* a, u32 n, u32 s) {
  if (s == 0) {
    memmove(out, a, (size_t)n * 8);
    return;
  }
  for (u32 i = 0; i + 1 < n; i++) out[i] = a[i] >> s | a[i + 1] << (64 - s);
  out[n - 1] = a[n - 1] >> s;
}
// a * b into out with room for all digits of both, an >= bn
static void porf_big_mul_digits(u64* out, const u64* a, u32 an, const u64* b, u32 bn) {
  for (u32 j = 0; j < bn; j++) {
    const u64 by = b[j];
    u64 carry = 0;
    if (j == 0) for (u32 i = 0; i < an; i++) {
      u64 low, high = porf_mul64(a[i], by, &low);
      low += carry;
      carry = high + (low < carry);
      out[i] = low;
    }
    else for (u32 i = 0; i < an; i++) {
      u64 low, high = porf_mul64(a[i], by, &low);
      const u64 old = out[i + j];
      low += carry;
      high += low < carry;
      low += old;
      carry = high + (low < old);
      out[i + j] = low;
    }
    out[an + j] = carry;
  }
}
// a / by into q, which can be a or NULL. Returns the rest
static u64 porf_big_div_digit(u64* q, const u64* a, u32 n, u64 by) {
  u64 rest = 0;
  if (by >> 32 == 0) {
    while (n--) {
      const u64 x = rest << 32 | a[n] >> 32, high = x / by;
      const u64 y = (x - high * by) << 32 | (u32)a[n], low = y / by;
      rest = y - low * by;
      if (q) q[n] = high << 32 | low;
    }
    return rest;
  }
  if (n < 3) {
    while (n--) {
      const u64 a0 = a[n];
      u64 digit;
      if (rest == 0) {
        digit = a0 / by;
        rest = a0 - digit * by;
      } else digit = porf_div_wide(rest, a0, by, &rest);
      if (q) q[n] = digit;
    }
    return rest;
  }
  const u32 s = porf_clz64(by);
  const u64 d = by << s, inverse = porf_div_wide(~d, ~0ull, d, &rest);
  rest = s ? a[n - 1] >> (64 - s) : 0;
  while (n--) {
    const u64 next = a[n] << s | (s && n ? a[n - 1] >> (64 - s) : 0);
    const u64 digit = porf_div_by(rest, next, d, inverse, &rest);
    if (q) q[n] = digit;
  }
  return rest >> s;
}
// knuth's algorithm D: a of an digits / b of n, at least 2 and at most an. The quotient's an - n + 1 digits go into q unless that is NULL,
// the rest into u, which has room for an + 1. v is room for n
static void porf_big_div_digits(u64* q, u64* u, u64* v, const u64* a, u32 an, const u64* b, u32 n) {
  const u32 s = porf_clz64(b[n - 1]);
  porf_big_shl_digits(v, b, n, s);
  u[an] = porf_big_shl_digits(u, a, an, s);
  const u64 top = v[n - 1], second = v[n - 2];
  u64 r;
  const u64 inverse = porf_div_wide(~top, ~0ull, top, &r);
  for (u32 j = an - n + 1; j--;) {
    u64* const w = u + j;
    const u64 u2 = w[n], u1 = w[n - 1], u0 = w[n - 2];
    // a guess from the highest digits, with the second one it is at most 1 too large
    u64 guess;
    u32 check = 1;
    if (u2 >= top) {
      guess = ~0ull;
      r = u1 + top;
      check = r >= top;
    } else guess = porf_div_by(u2, u1, top, inverse, &r);
    while (check) {
      u64 low;
      const u64 high = porf_mul64(guess, second, &low);
      if (high < r || (high == r && low <= u0)) break;
      guess--;
      r += top;
      check = r >= top;
    }
    u64 carry = 0;
    for (u32 i = 0; i < n; i++) {
      u64 low, high = porf_mul64(guess, v[i], &low);
      const u64 old = w[i];
      low += carry;
      high += low < carry;
      w[i] = old - low;
      carry = high + (old < low);
    }
    w[n] = u2 - carry;
    if (u2 < carry) {
      guess--;
      carry = 0;
      for (u32 i = 0; i < n; i++) {
        const u64 x = w[i] + v[i], sum = x + carry;
        carry = (x < v[i]) | (sum < x);
        w[i] = sum;
      }
      w[n] += carry;
    }
    if (q) q[j] = guess;
  }
  porf_big_shr_digits(u, u, n, s);
}

// the operators are there twice, for a few digits without a call but at their end and as _far for all
// a + b, a - b with flip
static PORF_NOINLINE u64 porf_big_sum_far(u64 a, u64 b, u32 flip);
static inline PORF_ALWAYS_INLINE u64 porf_big_sum_as(u64 a, u64 b, u32 flip, u32 far) {
  PORF_BIG_SEE(x, a);
  PORF_BIG_SEE(y, b);
  const u32 other = y.neg ^ flip, same = x.neg == other;
  if (!far && x.len <= 1 && y.len <= 1) {
    const u64 p = x.d[0], q = y.d[0];
    if (same) return p + q < p ? porf_big_new2(x.neg, p + q, 1) : porf_big_sign(x.neg, p + q);
    return p >= q ? porf_big_sign(x.neg, p - q) : porf_big_sign(other, q - p);
  }
  const u32 less = same ? x.len < y.len : porf_big_cmp_digits(x.d, x.len, y.d, y.len) < 0;
  const u32 n = less ? y.len : x.len, m = less ? x.len : y.len;
  const u64* const p = less ? y.d : x.d;
  const u64* const q = less ? x.d : y.d;
  if (!far) {
    if (n > 30) return porf_big_sum_far(a, b, flip);
    PORF_BIG_ROOM(at, n + same, porf_big_sum_far(a, b, flip));
    return porf_big_sum_into(at, p, n, q, m, less ? other : x.neg, same);
  }
  return porf_big_sum_into(porf_big_alloc(n + same), p, n, q, m, less ? other : x.neg, same);
}
static PORF_NOINLINE u64 porf_big_sum_far(u64 a, u64 b, u32 flip) { return porf_big_sum_as(a, b, flip, 1); }
static PORF_NOINLINE u64 porf_big_sum(u64 a, u64 b, u32 flip) { return porf_big_sum_as(a, b, flip, 0); }
static PORF_NOINLINE u64 porf_big_product_far(u64 a, u64 b) {
  PORF_BIG_SEE(x, a);
  PORF_BIG_SEE(y, b);
  if (x.len == 0 || y.len == 0) return 0;
  const u32 n = x.len + y.len, at = porf_big_alloc(n), less = x.len < y.len;
  porf_big_mul_digits(((porf_bigint*)(MEM + at))->d, less ? y.d : x.d, less ? y.len : x.len, less ? x.d : y.d, less ? x.len : y.len);
  return porf_big_done(at, x.neg ^ y.neg, n);
}
static PORF_NOINLINE u64 porf_big_product(u64 a, u64 b) {
  PORF_BIG_SEE(x, a);
  PORF_BIG_SEE(y, b);
  const u32 neg = x.neg ^ y.neg, less = x.len < y.len, m = less ? x.len : y.len;
  u32 n = less ? y.len : x.len;
  const u64* const p = less ? y.d : x.d;
  const u64* const q = less ? x.d : y.d;
  if (n == 2 && m == 2) {
    const u64 a0 = p[0], a1 = p[1], b0 = q[0], b1 = q[1];
    u64 l0, l1, l2, l3;
    const u64 h0 = porf_mul64(a0, b0, &l0), h1 = porf_mul64(a1, b0, &l1), h2 = porf_mul64(a0, b1, &l2), h3 = porf_mul64(a1, b1, &l3);
    _Bool c = 0, d = 0;
    const u64 low = porf_add_carry(h0, l1, &c), mid = porf_add_carry(h1, h2, &c), high = h3 + c;
    PORF_BIG_ROOM(at, 4, porf_big_product_far(a, b));
    porf_bigint* const r = (porf_bigint*)(MEM + at);
    r->d[0] = l0;
    r->d[1] = porf_add_carry(low, l2, &d);
    r->d[2] = porf_add_carry(mid, l3, &d);
    r->d[3] = high + d;
    r->neg = neg;
    r->len = 3 + (high + d != 0);
    return PORF_BIG_AT(at);
  }
  if (m > 1 || n > 30) return porf_big_product_far(a, b);
  if (m == 0) return 0;
  const u64 by = q[0];
  u64 carry = 0;
  if (n == 1) {
    const u64 high = porf_mul64(p[0], by, &carry);
    return porf_big_new2(neg, carry, high);
  }
  PORF_BIG_ROOM(at, n + 1, porf_big_product_far(a, b));
  porf_bigint* const r = (porf_bigint*)(MEM + at);
  for (u32 i = 0; i < n; i++) {
    u64 low;
    const u64 high = porf_mul64(p[i], by, &low);
    low += carry;
    carry = high + (low < carry);
    r->d[i] = low;
  }
  if (carry) r->d[n++] = carry;
  r->neg = neg;
  r->len = n;
  return PORF_BIG_AT(at);
}
// a / b, or a % b with rest
static PORF_NOINLINE u64 porf_big_divide(u64 a, u64 b, u32 rest) {
  PORF_BIG_SEE(x, a);
  PORF_BIG_SEE(y, b);
  if (y.len == 0) porf_big_fail(0);
  const u32 an = x.len, n = y.len, neg = rest ? x.neg : x.neg ^ y.neg;
  if (an <= 1 && n == 1) {
    const u64 q = x.d[0] / y.d[0];
    return porf_big_sign(neg, rest ? x.d[0] - q * y.d[0] : q);
  }
  if (porf_big_cmp_digits(x.d, an, y.d, n) < 0) return rest ? a : 0;
  if (n == 1) {
    if (rest) return porf_big_sign(neg, porf_big_div_digit(NULL, x.d, an, y.d[0]));
    const u32 at = porf_big_alloc(an);
    porf_big_div_digit(((porf_bigint*)(MEM + at))->d, x.d, an, y.d[0]);
    return porf_big_done(at, neg, an);
  }
  const u32 size = rest ? n : an - n + 1, at = porf_big_alloc(size);
  u64* const out = ((porf_bigint*)(MEM + at))->d;
  u64 few[64];
  u64* const u = an + n < 64 ? few : (u64*)malloc(((size_t)an + n + 1) * 8);
  if (!u) porf_big_fail(1);
  porf_big_div_digits(rest ? NULL : out, u, u + an + 1, x.d, an, y.d, n);
  if (rest) memcpy(out, u, (size_t)n * 8);
  if (u != few) free(u);
  return porf_big_done(at, neg, size);
}
// a << b, or a >> b, which rounds down
static PORF_NOINLINE u64 porf_big_shift_far(u64 a, u64 b, u32 right) {
  PORF_BIG_SEE(x, a);
  PORF_BIG_SEE(y, b);
  if (x.len == 0 || y.len == 0) return a;
  const u64 by = y.len > 1 ? ~0ull : y.d[0];
  const u32 s = (u32)by & 63, back = 63 - s;
  const u64 top = x.d[x.len - 1];
  if (right == y.neg) {
    if (by >= 1u << 30) porf_big_fail(1);
    const u64 over = top >> 1 >> back;
    const u32 skip = (u32)(by >> 6), n = x.len + skip + (over != 0);
    if (n > PORF_BIG_MAX) porf_big_fail(1);
    const u32 at = porf_big_alloc(n);
    porf_bigint* const r = (porf_bigint*)(MEM + at);
    u64* const out = r->d + skip;
    r->neg = x.neg;
    r->len = n;
    memset(r->d, 0, (size_t)skip * 8);
    out[0] = x.d[0] << s;
    for (u32 i = 1; i < x.len; i++) out[i] = x.d[i] << s | x.d[i - 1] >> 1 >> back;
    if (over) out[x.len] = over;
    return PORF_BIG_AT(at);
  }
  if (by >= (u64)x.len * 64) return porf_big_sign(x.neg, x.neg);
  const u32 skip = (u32)(by >> 6), n = x.len - skip;
  const u64* const d = x.d + skip;
  u64 lost = 0;
  if (x.neg) {
    lost = d[0] << 1 << back;
    for (u32 i = 0; lost == 0 && i < skip; i++) lost = x.d[i];
  }
  const u32 at = porf_big_alloc(n + 1);
  u64* const out = ((porf_bigint*)(MEM + at))->d;
  u64 carry = lost != 0;
  for (u32 i = 0; i < n; i++) {
    out[i] = (d[i] >> s | (i + 1 < n ? d[i + 1] << 1 << back : 0)) + carry;
    carry &= out[i] == 0;
  }
  out[n] = carry;
  return porf_big_done(at, x.neg, n + 1);
}
static PORF_NOINLINE u64 porf_big_left(u64 a, u64 by) {
  PORF_BIG_SEE(x, a);
  if (x.len == 0) return 0;
  const u32 s = (u32)by & 63, back = 63 - s, skip = (u32)(by >> 6);
  const u64 top = x.d[x.len - 1], over = top >> 1 >> back;
  const u32 n = x.len + skip + (over != 0);
  if (n == 1) return porf_big_sign(x.neg, top << s);
  if (n > 31) return porf_big_shift_far(a, by << 1, 0);
  PORF_BIG_ROOM(at, n, porf_big_shift_far(a, by << 1, 0));
  porf_bigint* const r = (porf_bigint*)(MEM + at);
  u64* out = r->d;
  r->neg = x.neg;
  r->len = n;
  for (u32 i = skip; i; i--) {
    PORF_BIG_FEW
    *out++ = 0;
  }
  u64 low = 0;
  for (u32 i = 0; i < x.len; i++) {
    PORF_BIG_FEW
    const u64 d = x.d[i];
    *out++ = d << s | low >> 1 >> back;
    low = d;
  }
  if (over) *out = over;
  return PORF_BIG_AT(at);
}
static PORF_NOINLINE u64 porf_big_right(u64 a, u64 by) {
  const porf_bigint* const b = PORF_BIG(a);
  if (!(a & 1) || b->neg) return porf_big_shift_far(a, by << 1, 1);
  const u32 s = (u32)by & 63, back = 63 - s, skip = (u32)(by >> 6);
  if (skip >= b->len) return 0;
  const u32 n = b->len - skip - 1;
  const u64* d = b->d + skip;
  const u64 top = d[n] >> s;
  if (n == 0) return porf_big_u64(top);
  if (n == 1 && top == 0) return porf_big_u64(d[0] >> s | d[1] << 1 << back);
  if (n > 30) return porf_big_shift_far(a, by << 1, 1);
  PORF_BIG_ROOM(at, n + (top != 0), porf_big_shift_far(a, by << 1, 1));
  porf_bigint* const r = (porf_bigint*)(MEM + at);
  u64* out = r->d;
  u64 low = *d++;
  r->neg = 0;
  r->len = n + (top != 0);
  for (u32 i = n; i; i--) {
    PORF_BIG_FEW
    const u64 high = *d++;
    *out++ = low >> s | high << 1 << back;
    low = high;
  }
  if (top) *out = top;
  return PORF_BIG_AT(at);
}
static PORF_NOINLINE u64 porf_big_shift(u64 a, u64 b, u32 right) {
  if ((b + (1ull << 12)) >> 13 || b & 1) return porf_big_shift_far(a, b, right);
  return (b >> 63) == right ? porf_big_left(a, (right ? 0 - b : b) >> 1) : porf_big_right(a, (right ? b : 0 - b) >> 1);
}
// & (6), | (7) or ^ (8) as in two's complement
#define PORF_BIG_BIT(p, q) (op == 6 ? (p) & (q) : op == 7 ? (p) | (q) : (p) ^ (q))
static PORF_NOINLINE u64 porf_big_bits_far(u64 a, u64 b, i32 op) {
  PORF_BIG_SEE(x, a);
  PORF_BIG_SEE(y, b);
  const u32 neg = PORF_BIG_BIT(x.neg, y.neg), one = x.len <= 1, single = y.len <= 1;
  const u64 low = x.neg ? 0 - x.d[0] : x.d[0], other = y.neg ? 0 - y.d[0] : y.d[0];
  if (op == 6 && ((one && !x.neg) || (single && !y.neg))) return porf_big_u64(low & other);
  if (one && single) {
    const u64 r = PORF_BIG_BIT(low, other);
    return neg ? porf_big_new2(1, 0 - r, r == 0) : porf_big_u64(r);
  }
  const u32 n = (x.len > y.len ? x.len : y.len) + 1, at = porf_big_alloc(n);
  u64* const out = ((porf_bigint*)(MEM + at))->d;
  u64 xc = 1, yc = 1, rc = 1;
  for (u32 i = 0; i < n; i++) {
    u64 p = i < x.len ? x.d[i] : 0, q = i < y.len ? y.d[i] : 0;
    if (x.neg) {
      p = ~p + xc;
      xc &= p == 0;
    }
    if (y.neg) {
      q = ~q + yc;
      yc &= q == 0;
    }
    u64 r = PORF_BIG_BIT(p, q);
    if (neg) {
      r = ~r + rc;
      rc &= r == 0;
    }
    out[i] = r;
  }
  return porf_big_done(at, neg, n);
}
static inline PORF_ALWAYS_INLINE u64 porf_big_bits(u64 a, u64 b, const i32 op) {
  PORF_BIG_SEE(x, a);
  PORF_BIG_SEE(y, b);
  if (x.neg | y.neg) return porf_big_bits_far(a, b, op);
  const u32 less = x.len < y.len, m = less ? x.len : y.len, n = op == 6 ? m : less ? y.len : x.len;
  const u64* const p = less ? y.d : x.d;
  const u64* const q = less ? x.d : y.d;
  if (n <= 1) return porf_big_u64(PORF_BIG_BIT(p[0], q[0]));
  if (n > 31) return porf_big_bits_far(a, b, op);
  PORF_BIG_ROOM(at, n, porf_big_bits_far(a, b, op));
  porf_bigint* const r = (porf_bigint*)(MEM + at);
  u32 i = 0;
  for (; i < m; i++) {
    PORF_BIG_FEW
    r->d[i] = PORF_BIG_BIT(p[i], q[i]);
  }
  for (; i < n; i++) {
    PORF_BIG_FEW
    r->d[i] = p[i];
  }
  if (op != 7 && r->d[n - 1] == 0) return porf_big_done(at, 0, n);
  r->neg = 0;
  r->len = n;
  return PORF_BIG_AT(at);
}
static PORF_NOINLINE u64 porf_big_and_slow(u64 a, u64 b) { return porf_big_bits(a, b, 6); }
static PORF_NOINLINE u64 porf_big_or_slow(u64 a, u64 b) { return porf_big_bits(a, b, 7); }
static PORF_NOINLINE u64 porf_big_xor_slow(u64 a, u64 b) { return porf_big_bits(a, b, 8); }
static PORF_NOINLINE u64 porf_big_pow(u64 a, u64 b) {
  PORF_BIG_SEE(x, a);
  PORF_BIG_SEE(y, b);
  if (y.neg) porf_big_fail(2);
  if (y.len == 0) return 2;
  const u32 neg = x.neg & (u32)y.d[0] & 1;
  if (x.len == 0) return a;
  if (x.len == 1 && x.d[0] == 1) return porf_big_sign(neg, 1);
  const u64 bits = porf_big_bitlen(x);
  if (y.len > 1 || y.d[0] >> 30 != 0 || (bits - 1) * y.d[0] >> 30 != 0) porf_big_fail(1);
  const u32 e = (u32)y.d[0];

  // up to 64 bits
  if (x.len == 1) {
    u64 r = 1, f = x.d[0], over = 0;
    for (u32 rest = e;;) {
      if (rest & 1) over |= porf_mul64(r, f, &r);
      rest >>= 1;
      if (rest == 0 || over != 0) break;
      over = porf_mul64(f, f, &f);
    }
    if (over == 0) return porf_big_sign(neg, r);
  }

  u32 more = 0, n = x.len;
  u64 top = porf_big_top(x, &more);
  if (top << 1 == 0 && more == 0) {
    // a power of two
    const u64 at = (bits - 1) * e;
    n = (u32)(at >> 6) + 1;
    const u32 p = porf_big_alloc(n);
    u64* const out = ((porf_bigint*)(MEM + p))->d;
    memset(out, 0, (size_t)n * 8);
    out[n - 1] = 1ull << (at & 63);
    return porf_big_done(p, neg, n);
  }
  // 16 bits of the logarithm's fraction, to not go on for long with what is too large
  u64 log = bits - 1;
  for (u32 i = 0; i < 16; i++) {
    u64 low;
    const u64 high = porf_mul64(top, top, &low);
    top = high >> 63 ? high : high << 1 | low >> 63;
    log = log << 1 | high >> 63;
  }
  if (log * e >> 46 != 0) porf_big_fail(1);

  // from the exponent's highest bit down
  const u32 room = (u32)(bits * e >> 6) + 3;
  u64 few[64];
  u64* const both = room <= 32 ? few : (u64*)malloc((size_t)room * 16);
  if (!both) porf_big_fail(1);
  u64* r = both;
  u64* next = both + room;
  memcpy(r, x.d, (size_t)n * 8);
  for (u32 i = 31 - (u32)porf_clz32(e); i--;) for (u32 step = 0; step < 1 + (e >> i & 1); step++) {
    const u32 m = step == 0 ? n : x.len;
    porf_big_mul_digits(next, r, n, step == 0 ? r : x.d, m);
    n += m;
    n -= next[n - 1] == 0;
    u64* const old = r;
    r = next;
    next = old;
  }
  const u32 at = porf_big_alloc(n);
  memcpy(((porf_bigint*)(MEM + at))->d, r, (size_t)n * 8);
  if (both != few) free(both);
  return porf_big_done(at, neg, n);
}

// both have no block and r is right
#define PORF_BIG_FAST(a, b, r) __builtin_expect(!(((a) | (b)) & 1) && (r), 1)
#ifdef __TINYC__
#define PORF_BIG_ADD(a, b, r) (*(r) = (a) + (b), !((((a) ^ *(r)) & ((b) ^ *(r))) >> 63))
#define PORF_BIG_SUB(a, b, r) (*(r) = (a) - (b), !((((a) ^ (b)) & ((a) ^ *(r))) >> 63))
#define PORF_BIG_MUL(a, b, r) (*(r) = (a) * (b), !((a) + (1ull << 31) >> 32 | (b) + (1ull << 31) >> 32))
#else
#define PORF_BIG_ADD(a, b, r) !__builtin_add_overflow((i64)(a), (i64)(b), (i64*)(r))
#define PORF_BIG_SUB(a, b, r) !__builtin_sub_overflow((i64)(a), (i64)(b), (i64*)(r))
#define PORF_BIG_MUL(a, b, r) !__builtin_mul_overflow((i64)(a), (i64)(b), (i64*)(r))
#endif
static inline u64 porf_big_add(u64 a, u64 b) {
  u64 r;
  return PORF_BIG_FAST(a, b, PORF_BIG_ADD(a, b, &r)) ? r : porf_big_sum(a, b, 0);
}
static inline u64 porf_big_sub(u64 a, u64 b) {
  u64 r;
  return PORF_BIG_FAST(a, b, PORF_BIG_SUB(a, b, &r)) ? r : porf_big_sum(a, b, 1);
}
static inline u64 porf_big_mul(u64 a, u64 b) {
  const u64 x = (u64)((i64)a >> 1);
  u64 r;
  return PORF_BIG_FAST(a, b, PORF_BIG_MUL(x, b, &r)) ? r : porf_big_product(a, b);
}
// not for -1, -(2 ** 62) / -1 has a block
static inline u64 porf_big_div(u64 a, u64 b) { return PORF_BIG_FAST(a, b, b + 2 > 2) ? (u64)((i64)a / (i64)b) << 1 : porf_big_divide(a, b, 0); }
static inline u64 porf_big_mod(u64 a, u64 b) { return PORF_BIG_FAST(a, b, b != 0) ? (u64)((i64)a % (i64)b) : porf_big_divide(a, b, 1); }
static inline u64 porf_big_and(u64 a, u64 b) { return PORF_BIG_FAST(a, b, 1) ? a & b : porf_big_and_slow(a, b); }
static inline u64 porf_big_or(u64 a, u64 b) { return PORF_BIG_FAST(a, b, 1) ? a | b : porf_big_or_slow(a, b); }
static inline u64 porf_big_xor(u64 a, u64 b) { return PORF_BIG_FAST(a, b, 1) ? a ^ b : porf_big_xor_slow(a, b); }
// a constant one of less than 2 ** 11
#define PORF_BIG_FEW_BITS(b) (__builtin_constant_p(b) && !((b) & ~4094ull))
static inline u64 porf_big_shl(u64 a, u64 b) {
  const u32 n = (u32)b >> 1 & 63;
  if (PORF_BIG_FAST(a, b, b < 126 && (i64)(a << n) >> n == (i64)a)) return a << n;
  return PORF_BIG_FEW_BITS(b) ? porf_big_left(a, b >> 1) : porf_big_shift(a, b, 0);
}
static inline u64 porf_big_shr(u64 a, u64 b) {
  if (PORF_BIG_FAST(a, b, (i64)b >= 0)) return (u64)((i64)a >> (b < 126 ? b >> 1 : 63)) & ~1ull;
  return PORF_BIG_FEW_BITS(b) ? porf_big_right(a, b >> 1) : porf_big_shift(a, b, 1);
}
static inline u64 porf_big_neg(u64 a) { return PORF_BIG_FAST(a, 0, a != 1ull << 63) ? 0 - a : porf_big_sum(0, a, 1); }
static inline u64 porf_big_not(u64 a) { return PORF_BIG_FAST(a, 0, 1) ? a ^ ~1ull : porf_big_sum(~1ull, a, 1); }

// the lowest 64 bits in two's complement
static inline u64 porf_big_low(u64 w) {
  if (!(w & 1)) return (u64)((i64)w >> 1);
  const porf_bigint* const b = PORF_BIG(w);
  return b->neg ? 0 - b->d[0] : b->d[0];
}
// those of w >> n
static PORF_NOINLINE u64 porf_big_low_far(u64 w, u64 n) {
  const porf_bigint* const b = PORF_BIG(w);
  const u32 s = n & 63, at = n >> 6 < b->len ? (u32)(n >> 6) : b->len;
  // of -x they are ~((x - 1) >> n)
  u64 less = b->neg;
  for (u32 i = 0; i < at && less; i++) less = b->d[i] == 0;
  const u64 low = at < b->len ? b->d[at] : 0, high = at + 1 < b->len ? b->d[at + 1] : 0;
  const u64 x = (low - less) >> s | (s ? (high - (less && low == 0)) << (64 - s) : 0);
  return b->neg ? ~x : x;
}
static inline u64 porf_big_low_from(u64 w, u64 n) { return w & 1 ? porf_big_low_far(w, n) : (u64)((i64)w >> (n < 63 ? n + 1 : 63)); }
// w % m for a w with a block, without its sign
static PORF_NOINLINE u64 porf_big_rest(u64 w, u64 m) { return porf_big_div_digit(NULL, PORF_BIG(w)->d, PORF_BIG(w)->len, m); }
static inline i64 porf_big_mod_s64(u64 w, i64 m) {
  if (__builtin_expect(!(w & 1), 1)) return ((i64)w >> 1) % m;
  const u64 r = porf_big_rest(w, m < 0 ? 0 - (u64)m : (u64)m);
  return (i64)(PORF_BIG(w)->neg ? 0 - r : r);
}
static inline u64 porf_big_mod_u64(u64 w, u64 m) { return __builtin_expect(!(w & 1), 1) ? (w >> 1) % m : porf_big_rest(w, m); }
static inline u64 porf_big_pow_low(u64 a, u64 n) {
  u64 r = 1;
  for (; n; n >>= 1, a *= a) if (n & 1) r *= a;
  return r;
}
// two that fit 64 bits, with what doesn't
static inline i32 porf_big_cmp_mixed(i64 a, u64 b) { return a < 0 || (u64)a < b ? -1 : (u64)a > b; }
static inline u64 porf_big_add_u64(u64 a, u64 b) { return a + b < a ? porf_big_new2(0, a + b, 1) : porf_big_u64(a + b); }
static inline u64 porf_big_sub_u64(u64 a, u64 b) { return a < b ? porf_big_sign(1, b - a) : porf_big_sign(0, a - b); }
static inline u64 porf_big_mul_u64(u64 a, u64 b) {
  u64 low;
  const u64 high = porf_mul64(a, b, &low);
  return high ? porf_big_new2(0, low, high) : porf_big_u64(low);
}
static inline u64 porf_big_mul_s64(i64 a, i64 b) {
  const u32 neg = (a ^ b) < 0;
  u64 low;
  const u64 high = porf_mul64(a < 0 ? 0 - (u64)a : (u64)a, b < 0 ? 0 - (u64)b : (u64)b, &low);
  return high ? porf_big_new2(neg, low, high) : porf_big_sign(neg, low);
}
// BigInt.asUintN and asIntN
static PORF_NOINLINE u64 porf_big_wrap(f64 bits, u64 w, u32 is_signed) {
  if (bits == 0) return 0;
  if (bits <= 64) {
    const u32 s = 64 - (u32)bits;
    const u64 x = porf_big_low(w) << s;
    return is_signed ? porf_big_s64((u64)((i64)x >> s)) : porf_big_u64(x >> s);
  }
  PORF_BIG_SEE(x, w);
  if ((is_signed || x.neg == 0) && bits > (f64)porf_big_bitlen(x)) return w;
  if (bits > 1073741824.0) porf_big_fail(1);
  const u32 size = (u32)bits, n = (size + 63) >> 6, at = porf_big_alloc(n);
  const u64 mask = ~0ull >> ((64 - (size & 63)) & 63);
  u64* const out = ((porf_bigint*)(MEM + at))->d;
  u64 carry = 1;
  for (u32 i = 0; i < n; i++) {
    out[i] = i < x.len ? x.d[i] : 0;
    if (x.neg) {
      out[i] = ~out[i] + carry;
      carry &= out[i] == 0;
    }
  }
  out[n - 1] &= mask;
  const u32 neg = is_signed && out[n - 1] > mask >> 1;
  if (neg) {
    carry = 1;
    for (u32 i = 0; i < n; i++) {
      out[i] = ~out[i] + carry;
      carry &= out[i] == 0;
    }
    out[n - 1] &= mask;
  }
  return porf_big_done(at, neg, n);
}

static PORF_NOINLINE u64 porf_big_from_far(f64 d) {
  const f64 m = fabs(d);
  if (!(m < INFINITY) || m != trunc(m)) porf_big_broken(d);
  if (m < 18446744073709551616.0) return porf_big_sign(d < 0.0, (u64)m);
  const u64 b = porf_f64_to_bits(m), whole = (b & 0xfffffffffffffull) | 1ull << 52;
  const u32 by = (u32)(b >> 52) - 1075, skip = by >> 6, s = by & 63, at = porf_big_alloc(skip + 2);
  u64* const out = ((porf_bigint*)(MEM + at))->d;
  memset(out, 0, (size_t)skip * 8);
  out[skip] = whole << s;
  out[skip + 1] = s ? whole >> (64 - s) : 0;
  return porf_big_done(at, d < 0.0, skip + 2);
}
static inline u64 porf_big_from_num(f64 d) { return fabs(d) < 4611686018427387904.0 && (f64)(i64)d == d ? (u64)(i64)d << 1 : porf_big_from_far(d); }
// one that fits 64 bits
static inline i64 porf_big_whole(f64 d) {
  if (__builtin_expect(!(d >= -9223372036854775808.0 && d < 9223372036854775808.0 && (f64)(i64)d == d), 0)) porf_big_broken(d);
  return (i64)d;
}
// the nearest number
static PORF_NOINLINE f64 porf_big_num_far(u64 w) {
  PORF_BIG_SEE(x, w);
  f64 d = (f64)x.d[0];
  if (x.len > 1) {
    u32 more = 0;
    const u64 top = porf_big_top(x, &more);
    d = ldexp((f64)(top | more), (int)(porf_big_bitlen(x) - 64));
  }
  return x.neg ? -d : d;
}
static inline f64 porf_big_num(u64 w) { return __builtin_expect(w & 1, 0) ? porf_big_num_far(w) : (f64)((i64)w >> 1); }

static inline u32 porf_hex_digit(u32 c) {
  const u32 digit = c - '0', letter = (c | 32) - 'a';
  return digit < 10 ? digit : letter < 6 ? letter + 10 : 128;
}
#define PORF_BIG_CHAR(p, i, wide) ((wide) ? (u32)((const u16*)(p))[i] : (u32)(p)[i])
// StringToBigInt, 1 for other text
static PORF_NOINLINE u64 porf_big_parse(jsval str) {
  const u32 wide = porf_jv_is(str, ${TYPES.string});
  const u8* const p = MEM + porf_jv_ptr(str) + 4;
  u32 i = 0, end = *(u32*)(MEM + porf_jv_ptr(str)), neg = 0, bits = 0;
  if (!wide && end - 1 < 19) {
    u64 x = 0;
    u32 c = 0;
    for (; i < end && (c = p[i] - (u32)'0') < 10; i++) x = x * 10 + c;
    if (i == end) return porf_big_u64(x);
    i = 0;
  }
  while (i < end && porf_is_space(PORF_BIG_CHAR(p, i, wide))) i++;
  while (i < end && porf_is_space(PORF_BIG_CHAR(p, end - 1, wide))) end--;
  if (i == end) return 0;
  const u32 first = PORF_BIG_CHAR(p, i, wide);
  if (first == '-' || first == '+') {
    neg = first == '-';
    i++;
  } else if (first == '0' && end - i > 1) {
    const u32 c = PORF_BIG_CHAR(p, i + 1, wide) | 32;
    bits = c == 'x' ? 4 : c == 'o' ? 3 : c == 'b';
    if (bits) i += 2;
  }
  if (i == end) return 1;
  while (i < end && PORF_BIG_CHAR(p, i, wide) == '0') i++;

  // 3402 / 1024 is a little more than the bits of a decimal digit
  const u32 count = end - i;
  const u64 size = bits ? ((u64)count * bits + 63) >> 6 : count <= 19 ? 1 : ((u64)count * 3402 >> 16) + 1;
  if (size > PORF_BIG_MAX) porf_big_fail(1);
  u64 one = 0;
  const u32 at = size > 1 ? porf_big_alloc((u32)size) : 0;
  u64* const out = size > 1 ? ((porf_bigint*)(MEM + at))->d : &one;
  u32 n = 0;
  if (bits == 4 || bits == 1) while (end > i) {
    const u32 from = end - i > 64 / bits ? end - 64 / bits : i;
    u64 x = 0;
    u32 all = 0;
    for (u32 k = from; k < end; k++) {
      const u32 d = porf_hex_digit(PORF_BIG_CHAR(p, k, wide));
      all |= d;
      x = x << bits | d;
    }
    if (all >> bits) return 1;
    out[n++] = x;
    end = from;
  }
  else {
    // from the start, as many chars at a time as fit into a digit
    const u32 radix = bits ? 8 : 10, chunk = bits ? 21 : 19;
    const u64 scale = bits ? 1ull << 63 : 10000000000000000000ull;
    while (i < end) {
      const u32 left = (end - i) % chunk, stop = i + (left ? left : chunk);
      u64 carry = 0;
      u32 bad = 0;
      for (; i < stop; i++) {
        const u32 c = PORF_BIG_CHAR(p, i, wide) - (u32)'0';
        bad |= c >= radix;
        carry = carry * radix + c;
      }
      if (bad) return 1;
      for (u32 k = 0; k < n; k++) {
        u64 low, high = porf_mul64(out[k], scale, &low);
        low += carry;
        carry = high + (low < carry);
        out[k] = low;
      }
      if (carry) out[n++] = carry;
    }
  }
  return size > 1 ? porf_big_done(at, neg, n) : porf_big_sign(neg, one);
}

static u8* porf_u64_write(u8* p, u64 x) {
  if (x >> 32 == 0) return porf_write_u32(p, (u32)x);
  if (x >= 10000000000000000ull) {
    u64 text[2];
    p = porf_write_u32(p, (u32)(x / 10000000000000000ull));
    porf_16_digits(x % 10000000000000000ull, text, text + 1);
    memcpy(p, text, 16);
    return p + 16;
  }
  p = porf_write_u32(p, (u32)(x / 100000000));
  const u64 text = __builtin_bswap64(porf_8_digits(x % 100000000) | PORF_ZEROS);
  memcpy(p, &text, 8);
  return p + 8;
}
// 8 characters
static inline void porf_hex_write(u8* p, u32 x) {
  u64 y = x;
  y = (y << 16 | y) & 0xffff0000ffffull;
  y = (y << 8 | y) & 0xff00ff00ff00ffull;
  y = (y << 4 | y) & 0xf0f0f0f0f0f0f0full;
  y = __builtin_bswap64(y + PORF_ZEROS + ((y + 0x606060606060606ull) >> 4 & 0x101010101010101ull) * 39);
  memcpy(p, &y, 8);
}
#define PORF_BIG_CHARS "0123456789abcdefghijklmnopqrstuvwxyz"
static PORF_NOINLINE jsval porf_big_text(u64 w, u32 radix) {
  PORF_BIG_SEE(x, w);
  if (x.len <= 1 && radix == 10) {
    u8 text[24];
    text[0] = '-';
    return porf_bstr_of((const char*)text, (u32)(porf_u64_write(text + x.neg, x.d[0]) - text));
  }
  if ((radix & (radix - 1)) == 0) {
    const u32 bits = 31 - (u32)porf_clz32(radix), n = (x.len ? (u32)((porf_big_bitlen(x) + bits - 1) / bits) : 1) + x.neg, s = porf_bstr_new(n);
    u8* const first = MEM + s + 4 + x.neg;
    u8* at = MEM + s + 4 + n;
    u32 i = 0, bit = 0;
    if (x.neg) MEM[s + 4] = '-';
    if (bits == 4) for (; at - first >= 16; i++) {
      at -= 16;
      porf_hex_write(at, (u32)(x.d[i] >> 32));
      porf_hex_write(at + 8, (u32)x.d[i]);
    }
    for (; at > first; i++) {
      u64 part = x.d[i] >> bit;
      u32 k = (64 - bit) / bits;
      if (k > (u32)(at - first)) k = (u32)(at - first);
      bit += k * bits;
      for (; k; k--, part >>= bits) *--at = PORF_BIG_CHARS[part & (radix - 1)];
      // a char in two digits
      if (at > first && bit < 64) {
        *--at = PORF_BIG_CHARS[(part | (i + 1 < x.len ? x.d[i + 1] << (64 - bit) : 0)) & (radix - 1)];
        bit += bits;
      }
      bit -= 64;
    }
    return porf_box((f64)s, ${TYPES.bytestring});
  }
  // as many chars at a time as fit into a digit
  u32 chunk = 1;
  u64 scale = radix;
  for (; scale <= ~0ull / radix; chunk++) scale *= radix;
  const u32 n = x.len, size = (u32)(((u64)n * 64 / (63 - porf_clz64(scale)) + 1) * chunk) + 1;
  u64 few[64];
  u64* const rest = n * 8 + size <= sizeof few ? few : (u64*)malloc((size_t)n * 8 + size);
  if (!rest) porf_big_fail(1);
  memcpy(rest, x.d, (size_t)n * 8);
  u8* const end = (u8*)(rest + n) + size;
  u8* at = end;
  for (u32 left = n; left;) {
    u64 part = porf_big_div_digit(rest, rest, left, scale);
    while (left && rest[left - 1] == 0) left--;
    u8* const next = at - chunk;
    for (; part; part /= radix) *--at = PORF_BIG_CHARS[part % radix];
    if (left) while (at > next) *--at = '0';
  }
  if (at == end) *--at = '0';
  if (x.neg) *--at = '-';
  const jsval out = porf_bstr_of((const char*)at, (u32)(end - at));
  if (rest != few) free(rest);
  return out;
}

// op: 0 + 1 - 2 * 3 / 4 % 5 ** 6 & 7 | 8 ^ 9 << 10 >> 11 >>>
static u64 porf_big_op(i32 op, u64 a, u64 b) {
  switch (op) {
    case 0: return porf_big_add(a, b);
    case 1: return porf_big_sub(a, b);
    case 2: return porf_big_mul(a, b);
    case 3: return porf_big_div(a, b);
    case 4: return porf_big_mod(a, b);
    case 5: return porf_big_pow(a, b);
    case 6: return porf_big_and(a, b);
    case 7: return porf_big_or(a, b);
    case 8: return porf_big_xor(a, b);
    case 9: return porf_big_shl(a, b);
    case 10: return porf_big_shr(a, b);
  }
  porf_big_fail(4);
}

// the block of what doesn't fit a jsval
static PORF_NOINLINE u32 porf_big_block(u64 w) {
  porf_gc_held = 1;
  const u32 p = (u32)(porf_big_new((u32)(w >> 63), (w >> 63 ? 0 - w : w) >> 1) >> 32);
  porf_gc_held = 0;
  return p;
}
static PORF_RARE jsbits porf_big_pack_slow(u64 w) {
  if (!(w & 1) && PORF_BIG_IS_SHORT((i64)w >> 1)) return PORF_BIG_SHORT((i64)w >> 1);
  return PORF_BIG_BOX(w & 1 ? w >> 32 : porf_big_block(w));
}
static PORF_NOINLINE u64 porf_big_load_block(u32 p) {
  const porf_bigint* const b = (porf_bigint*)(MEM + p);
  if (b->len > 1 || (b->d[0] - b->neg) >> 62 != 0) return PORF_BIG_AT(p);
  return b->neg ? 0 - (b->d[0] << 1) : b->d[0] << 1;
}
static inline u64 porf_big_low_of(jsbits b) { return PORF_BIG_BOXED(b) ? porf_big_low(PORF_BIG_AT((u32)b)) : (u64)((i64)(b << 22) >> 22); }

static inline u64 porf_view_getBigUint64(const char* p, i32 le) { return porf_view_u64(p, le); }
static inline u64 porf_view_getBigInt64(const char* p, i32 le) { return porf_view_u64(p, le); }
static inline void porf_view_setBigUint64(char* p, u64 x, i32 le) { if (!le) x = __builtin_bswap64(x); memcpy(p, &x, 8); }
static inline void porf_view_setBigInt64(char* p, u64 x, i32 le) { porf_view_setBigUint64(p, x, le); }
// @file
`;
