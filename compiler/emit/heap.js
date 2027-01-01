// C for objects with layouts, in the same heap as everything else
// each starts with its class id, arrays are [class][length][capacity][elements], elements [kind][capacity][values]
import { TYPES } from '../types.js';
import { ELEMENTS, C_TYPES, MAX_LENGTH } from '../analyze/value.js';

const INT_TAG = 0xFFF9;
// a NaN no arithmetic makes
export const UNDEF_NUM = 0xFFFA000000000001n;
export const EL = { __proto__: null, b: 5, tb: 5, i32: 1, ref: 2, i64: 3, f64: 3, ti: 3, bi: 3, bu: 3, box: 4 };
export const ELS_TAG = 0x80000000;
export const INTS = 0x20000;
export const GAPS = 0x10000;
// in the first word of everything else, from when the collector made it old. The bit above it is PORF_SHUT
export const OLD = 0x1000000;

// a sum to the end of a list of numbers, where the loop doesn't put it there itself
export const PUSH_SUM = `static PORF_COLD void arr_push_sum(u32 a, i64 x) {
  const u32 n = LEN(a);
  if (n >= CAP_ALONE(a)) arr_grow(a, EL8, n);
  const u32 e = ELS(a);
  M(Raw8, e, 8 + (u64)n * 8) = BL(x);
  if (x != (int)x && ELKIND(e) & INTS) ELKIND(e) &= ~INTS;
  LEN(a) = n + 1;
}`;

const few = (head, alloc) => `static inline ${head} {
  const u32 cap = (size - 24) / EL_SIZE(kind), a = ${alloc}, e = a + 16;
  SETCID(a, cid); LEN(a) = len; CAP(a) = cap; ELS(a) = e;
  M(Raw, e, 0) = ELS_TAG | INSIDE | kind | (kind == EL8 && !len ? INTS : 0);
  els_clear(e, kind, cap);
  return a;
}`;
// what x is in isn't freed before this
export const KEEP = `#if PORF_GC_ENABLED && !defined(__TINYC__)
#define KEEP(x) __asm__ volatile("" : : "r"(x))
#else
#define KEEP(x) ((void)0)
#endif`;
// for loops: where the next one of a size will be is guessed, it doesn't wait for what the one before stored
export const NEXT = `#if PORF_GC_ENABLED
#define NEXT_AT(size) porf_gc_active[((size) - 1) >> 4].cur
#ifdef __TINYC__
#define AS_BRANCH(x) ((void)0)
#else
#define AS_BRANCH(x) __asm__ volatile("" : "+r"(x))
#endif
static inline __attribute__((always_inline)) u32 ALLOC_NEXT(u32 size, u32 *next) {
  struct porf_gc_window *w = &porf_gc_active[(size - 1) >> 4];
  const u32 cur = w->cur, n = (size + 15) & ~15u;
  u32 p = *next;
  if (UNLIKELY(p != cur)) { p = cur; AS_BRANCH(p); }
  if (LIKELY(p < w->end)) { w->cur = p + n; porf_gc_kinds[p >> 4] = porf_gc_kind_for_type(${TYPES.__porffor_typed}); }
    else p = porf_alloc_slow(n, ${TYPES.__porffor_typed});
  *next = p + n;
  return p;
}
#else
#define NEXT_AT(size) 0
#define ALLOC_NEXT(size, next) ALLOC(size)
#endif
${few('__attribute__((always_inline)) u32 arr_next(u32 cid, u32 kind, u32 len, u32 size, u32 *next)', 'ALLOC_NEXT(size, next)')}`;

const tag = type => 0xFFF8000000000000n | BigInt(type) << 43n;
export const boxBits = (type, payload = 0) => tag(type) | BigInt(payload >>> 0);
export const hex = x => `0x${x.toString(16)}ull`;

const KEPT = { __proto__: null, uint8clampedarray: 'u8', uint8array: 'u8', int8array: 'int8_t', uint16array: 'u16', int16array: 'int16_t', uint32array: 'u32', int32array: 'i32', float32array: 'float', float64array: 'f64' };

export default ({ types, slots, roots, image, used, shifts, ids = types.length > 0xFFFF ? '0xFFFFFF' : '0xFFFF' }) => `
#define LIKELY(x) __builtin_expect(!!(x), 1)
${process.env.PORF_CHECK_NEVER ? `static __attribute__((noinline, noreturn)) void porf_never(const char* at, int line) { fflush(stdout); fprintf(stderr, "never: %s %d\\n", at, line); _Exit(99); }
#define __builtin_unreachable() porf_never(__func__, __LINE__)
` : ''}#ifdef __clang__
#pragma clang diagnostic ignored "-Wunused-value"
#pragma clang diagnostic ignored "-Wtautological-compare"
#pragma clang diagnostic ignored "-Wstatic-local-in-inline"
#endif
#define UNLIKELY(x) __builtin_expect(!!(x), 0)
#define NOINLINE __attribute__((noinline))
#define COLD __attribute__((noinline, cold))
#if defined(__SSE2__) && !defined(__TINYC__)
#include <emmintrin.h>
#endif

// a struct for each kind of slot, so C sees they never overlap
#define P(p, off) ((char*)MEM + (u32)(p) + (off))
#define M(T, p, off) (((struct T*)P(p, off))->v)
struct Hdr { u32 v; };
struct Len { u32 v; };
struct Cap { u32 v; };
struct Els { u32 v; };
struct Kind { u32 v; };
struct Env { u32 v; };
#ifdef __TINYC__
#define MAY_ALIAS
static inline int __builtin_mul_overflow(i64 a, i64 b, i64* r) { const double d = (double)a * (double)b; *r = (i64)((u64)a * (u64)b); return d > 9e18 || d < -9e18; }
#else
#define MAY_ALIAS __attribute__((may_alias))
#endif
struct MAY_ALIAS Raw { u32 v; };
struct MAY_ALIAS Raw8 { u64 v; };
${[ 'int', 'u32', 'i64', 'double', 'u64', 'jsval', '_Bool', 'u8' ].map(x => `struct MAY_ALIAS Any_${x} { ${x} v; };`).join('\n')}
// views of different kinds can be of the same bytes
struct BufLen { i32 v; };
struct BufAt { u32 v; };
${Object.values(ELEMENTS).map(({ c }) => c).filter((c, i, l) => l.indexOf(c) === i).map(c => `struct MAY_ALIAS El_${c} { ${C_TYPES[c]} v; };`).join('\n')}
#define BUFLEN(o) M(BufLen, o, 0)
#define BUFELS(o) (M(BufAt, o, 4) + 4)
#define CID(o) (M(Hdr, o, 0) & ${ids})
#define SETCID(o, id) (M(Hdr, o, 0) = (id))
#define OLD(o) (M(Hdr, o, 0) & ${OLD})
#define LEN(o) M(Len, o, 4)
#define CAP(o) M(Cap, o, 8)
// a push writes only the length: when one load gets both, the next push has to wait for that
#define CAP_ALONE(o) M(Cap volatile, o, 8)
#define ELS(a) M(Els, a, 12)
#define ELKIND(e) M(Kind, e, 0)
enum { EL4 = 1, ELREF = 2, EL8 = 3, ELBOX = 4, EL1 = 5 };
#define EL_SIZE(kind) ((kind) == EL1 ? 1u : (kind) == EL4 || (kind) == ELREF ? 4u : 8u)
#define ELS_TAG ${ELS_TAG}u
#define INTS ${INTS}u // all are tagged integers
#define GAPS ${GAPS}u // undefined ones were never set. dropped once undefined is stored
#define ASKED 0x3FFC0000u // how often that was asked
#define INSIDE 8u // they are in the block of their array, right behind it
// by shift: [kind][block] in front of the first one, at the block's start [kind][distance]
#define MOVED ${shifts ? '0x40000000u' : '0u'}
#define UNDEF 1u

// numbers as they are, anything else a tagged payload (see porf_pack)
#define TYPED_B ${hex(tag(TYPES.__porffor_typed))}
#define NULL_B ${hex(tag(TYPES.object))}
#define BOOL_B ${hex(tag(TYPES.boolean))}
#define FUNC_B ${hex(tag(TYPES.function))}
#define PROXY_B ${hex(tag(TYPES.proxy))}
#define TDZ_B ${hex(tag(TYPES.__porffor_closureenv))}
#define EMPTY_B ${hex(tag(TYPES.bytestring))}
#define UNDEF_N ${hex(UNDEF_NUM)}
#define INT_B ${hex(BigInt(INT_TAG) << 48n)}
static inline __attribute__((always_inline)) u64 BD(double d) { u64 x; memcpy(&x, &d, 8); return x; }
static inline __attribute__((always_inline)) double DB(u64 x) { double d; memcpy(&d, &x, 8); return d; }
#define UNDEF_D DB(UNDEF_N)
// all of the upper bits: those of the type alone are also in numbers such as 1.009765625
#define ISTAG(x, type) (((x) >> 43) == (JV_PATTERN >> 43 | (type)))
static inline __attribute__((always_inline)) int ISTYPED(u64 x) { return (x >> 43) == (TYPED_B >> 43); }
static inline __attribute__((always_inline)) int ISSTR(u64 x) { return ((x >> 43) | 0x80) == (EMPTY_B >> 43); }
static inline __attribute__((always_inline)) int ISBOOL(u64 x) { return (x >> 43) == (BOOL_B >> 43); }
static inline __attribute__((always_inline)) int ISNUM(u64 x) { return x < JV_PATTERN || x == JV_ZERO_BITS; }
static inline __attribute__((always_inline)) int ISNIL(u64 x) { return x == JV_UNDEFINED_BITS || x == NULL_B; }
// the types are in this order: primitives, functions, null and all other objects. only texts are behind them
static inline __attribute__((always_inline)) int ISOBJECT(u64 x) { return x >= FUNC_B && x != NULL_B && !ISSTR(x); }
static inline __attribute__((always_inline)) int ABOVEFUNC(u64 x) { return x >= NULL_B; }
static inline __attribute__((always_inline)) u64 BREF(u32 r) { return LIKELY(r > 1) ? TYPED_B | r : r ? JV_UNDEFINED_BITS : NULL_B; }
static inline __attribute__((always_inline)) u32 UREF(u64 x) { return x == JV_UNDEFINED_BITS ? UNDEF : (u32)x; }
// what is in lists of booleans and undefined
static inline __attribute__((always_inline)) u64 TB(u32 x) { return x > 1 ? JV_UNDEFINED_BITS : BOOL_B | x; }
static inline __attribute__((always_inline)) u32 BT(u64 x) { return x == JV_UNDEFINED_BITS ? 2 : x & 1; }
#if defined(__x86_64__)
#define FREG "x"
#else
#define FREG "w"
#endif
// a branch, so the value does not wait for the comparison
#ifdef __TINYC__
static inline __attribute__((always_inline)) double CANON(double d) { return d != d ? DB(0x7FF8000000000000ull) : d; }
#else
static inline __attribute__((always_inline)) double CANON(double d) { if (UNLIKELY(d != d)) { d = NAN; __asm__("" : "+" FREG (d)); } return d; }
#endif
static inline __attribute__((always_inline)) u64 BDC(double d) { return BD(CANON(d)); }
static inline __attribute__((always_inline)) u64 BDU(double d) { return BD(d) == UNDEF_N ? JV_UNDEFINED_BITS : BDC(d); }
static inline __attribute__((always_inline)) double UD(u64 x) { return x == JV_ZERO_BITS ? 0.0 : DB(x); }
static inline __attribute__((always_inline)) u64 pk_obj(jsval v) { return v.b; }
static inline __attribute__((always_inline)) jsval up_obj(u64 b) { return (jsval){ b }; }
static inline __attribute__((always_inline)) u64 pk_num(jsval v) { return v.b; }
static inline __attribute__((always_inline)) jsval up_num(u64 b) { return porf_unpack(b); }
static COLD __attribute__((noreturn)) void throw_nil(u64 null, u64 name, int sets) { porf_throw_nil(null != 0, porf_unpack(name), sets); __builtin_unreachable(); }
static inline __attribute__((always_inline)) int JISTYPED(jsval x) { return porf_jv_is(x, ${TYPES.__porffor_typed}); }
static inline __attribute__((always_inline)) int JISSTR(jsval x) { return porf_jv_is_str(x); }
static inline __attribute__((always_inline)) int JISBOOL(jsval x) { return porf_jv_is(x, ${TYPES.boolean}); }
static inline __attribute__((always_inline)) int JISNUM(jsval x) { return porf_jv_is_num(x); }
static inline __attribute__((always_inline)) int JISFUNC(jsval x) { return porf_jv_is(x, ${TYPES.function}); }
// false when no conversion to a primitive is needed, null can still be there
static inline __attribute__((always_inline)) int JMAYOBJECT(jsval x) { return porf_jv_type(x) > ${TYPES.symbol} && !porf_jv_is_str(x); }
static inline __attribute__((always_inline)) int JISNULL(jsval x) { return x.b == NULL_B; }
static inline __attribute__((always_inline)) int JISNIL(jsval x) { return x.b == JV_UNDEFINED_BITS || x.b == NULL_B; }
static inline __attribute__((always_inline)) int JISOBJECT(jsval x) { return ISOBJECT(x.b); }
static inline __attribute__((always_inline)) int JABOVEFUNC(jsval x) { return ABOVEFUNC(x.b); }
#define JSLEN(x) (*(u32*)(MEM + porf_jv_ptr((x))))
#define JUD(x) (porf_jv_num((x)))
// a jsval never has the other zero
static inline __attribute__((always_inline)) f64 JUDU(jsval x) { return x.b == JV_UNDEFINED_BITS ? UNDEF_D : DB(x.b); }
static inline __attribute__((always_inline)) int box_true(u64 x) {
  if (x < JV_PATTERN) return fabs(DB(x)) > 0; // NaN isn't
  // undefined, null, false and the empty text
  if (!(u32)x) return ${used.has(TYPES.bigint) ? `ISTAG(x, ${TYPES.bigint}) && x != PORF_BIG_NONE` : 0};
  return !ISSTR(x) || *(u32*)(MEM + (u32)x) != 0;
}
#define Jbox_true(x) box_true((x).b)
static inline __attribute__((always_inline)) double UDU(u64 x) { return x == JV_UNDEFINED_BITS ? UNDEF_D : UD(x); }

// integers that are sometimes undefined or another number
static inline __attribute__((always_inline)) u64 BI(int x) { return INT_B | (u32)x; }
static inline __attribute__((always_inline)) int ISI(u64 x) { return (u32)(x >> 32) == ${INT_TAG}u << 16; }
#ifdef __TINYC__
#define ISIM ISI
#else
// from memory, where C keeps a comparison with a 32 bit constant
static inline __attribute__((always_inline)) int ISIM(u64 x) { u32 h = x >> 32; __asm__("" : "+r"(h)); return h == ${INT_TAG}u << 16; }
#endif
// the integer where it is one, any other where not
static inline __attribute__((always_inline)) int d2x(double x) {
#if defined(__SSE2__) && !defined(__TINYC__)
  return _mm_cvttsd_si32(_mm_set_sd(x));
#else
  return porf_f64_to_i32(x);
#endif
}
static inline __attribute__((always_inline)) u64 BN(double d) { int i = d2x(d); return (double)i == d && !(i == 0 && (BD(d) >> 63)) ? BI(i) : BDC(d); }
static inline __attribute__((always_inline)) u64 BNU(double d) { return BD(d) == UNDEF_N ? UNDEF_N : BN(d); }
// a branch here too, or a sum would wait for its conversion to a double each time
static inline __attribute__((always_inline)) u64 BL(i64 x) { if (LIKELY(x == (int)x)) return BI((int)x); __asm__ volatile(""); return BD((double)x); }
static inline __attribute__((always_inline)) double TD(u64 x) { return ISI(x) ? (double)(int)x : DB(x); }
static inline __attribute__((always_inline)) i64 TL(u64 x) { return LIKELY(ISI(x)) ? (int)x : (i64)DB(x); }

// as the machine does for all but the largest
static inline __attribute__((always_inline)) int d2i(double x) {
#if defined(__SSE2__) && !defined(__TINYC__)
  i64 t = _mm_cvttsd_si64(_mm_set_sd(x));
  if (UNLIKELY(t == INT64_MIN)) return (int)porf_to_uint32_call(x);
  return (int)t;
#elif defined(__ARM_FEATURE_JCVT)
  return __builtin_arm_jcvt(x);
#else
  if (LIKELY(x > -9e18 && x < 9e18)) return (int)(i64)x;
  return (int)porf_to_uint32_call(x);
#endif
}
// -1 when not one
static inline __attribute__((always_inline)) u32 d2at(double x) { const u32 t = porf_f64_to_u32(x); return (double)t == x ? t : 4294967295u; }
static inline __attribute__((always_inline)) i64 d2idx(double x) { const u32 t = porf_f64_to_u32(x); return (double)t == x && t != 4294967295u ? (i64)t : -1; }
static inline i64 d2pos(double x) { return x != x ? 0 : x > -2e9 && x < 2e9 ? (i64)x : -1; }
static inline __attribute__((always_inline)) u32 clampi(double x, u32 n) { return x > 0 ? x < n ? (u32)x : n : 0; }

#if !PORF_GC_ENABLED
#define ALLOC(size) porf_alloc(size, ${TYPES.__porffor_typed})
#define alloc_left(size, type) porf_alloc(size, type)
#define ALLOC_MORE(size) ALLOC(size)
#define WB(o, off) ((void)0)
#define WBA(a, e, off) ((void)0)
#define WBS(a, e, off, n) ((void)0)
#define WBG(a, e, off, n) ((void)0)
#else
static PORF_SELDOM u32 alloc_large(u32 size) { return porf_alloc_slow(size, ${TYPES.__porffor_typed}); }
#define ALLOC_MORE(size) alloc_large(size)
static inline __attribute__((always_inline)) u32 ALLOC(u32 size) {
  if (size > PORF_GC_MAX_SMALL) return alloc_large(size);
  // the first classes are 16 bytes apart, other files don't see what the tables hold
  if (__builtin_constant_p(size) && size <= 256) return porf_alloc_window((size - 1) >> 4, (size + 15) & ~15u, ${TYPES.__porffor_typed});
  const u32 ci = porf_gc_cls_lut[(size + 7u) >> 3];
  return porf_alloc_window(ci, porf_gc_cls_size[ci], ${TYPES.__porffor_typed});
}
// up to 256 bytes, 0 when the next window has to be looked for: what only tries this needs no calls
static inline __attribute__((always_inline)) u32 alloc_left(u32 size, u32 type) {
  struct porf_gc_window *w = &porf_gc_active[(size - 1) >> 4];
  const u32 p = w->cur;
  if (UNLIKELY(p >= w->end)) return 0;
  w->cur = p + ((size + 15) & ~15u);
  porf_gc_kinds[p >> 4] = (u8)type;
  return p;
}
// a new block's card would only rescan its old neighbours, those in the image are roots
#define WB(o, off) do { const u32 _o = (u32)(o); if (OLD(_o)) porf_gc_cards[(_o + (u32)(off)) >> 9] = 1; } while (0)
// elements are never older than their array
#define WBA(a, e, off) do { if (OLD(a)) porf_gc_cards[((u32)(e) + (u32)(off)) >> 9] = 1; } while (0)
static inline void cards(u32 from, u32 to) { for (u32 c = from >> 9; c << 9 < to; c++) porf_gc_cards[c] = 1; }
// n bytes of them
#define WBS(a, e, off, n) do { if (OLD(a)) cards((u32)(e) + (u32)(off), (u32)(e) + (u32)(off) + (u32)(n)); } while (0)
// those of an array without a layout, looked at from the start when they are in its block
#define WBG(a, e, off, n) do { const u32 _a = (u32)(a), _e = (u32)(e); if (_e == _a + 16) { if (porf_gc_old_block(_a)) porf_gc_cards[_a >> 9] = 1; } else if (porf_gc_old_block(_e)) cards(_e + (u32)(off), _e + (u32)(off) + (u32)(n)); } while (0)
#endif

struct type { u32 slots, els; u64 refs, boxes; }; // of slots: from where in typed_slots, how many
static const struct type typed_types[${types.length}] = {${types.join(',')}};
static const u16 typed_slots[${slots.length}] = {${slots.join(',')}}; // word, high bit for values in one word, the next for two
static const u32 typed_roots[${roots.length}] = {${roots.join(',')}}; // low bits are for packed values and those in two words
// @file gc
#if PORF_GC_ENABLED
static inline __attribute__((always_inline)) void GC_BITS(u64 x) {
  if (ISTYPED(x)) porf_gc_mark_typed((u32)x); else if ((x & JV_PATTERN) == JV_PATTERN) porf_gc_mark_jsbits(x);
}
static void porf_gc_scan_typed(u32 p, u32 from, u32 to) {
  const u32 h = M(Raw, p, 0);
  if (h & ELS_TAG) {
    const u32 kind = h & 7, w = kind == ELREF ? 4 : 8;
    if (kind != ELREF && kind != ELBOX) return;
    u32 at = p + 8, end = p + 8 + LEN(p) * w;
${shifts ? `    // for a distance of 4 the kind is there twice
    if (LEN(p) & MOVED) { at += LEN(p) & ELS_TAG ? 4 : LEN(p) & ~MOVED; end = p + porf_gc_block_size((i32)p); }
` : ''}    if (from > at) at += (from - at) / w * w;
    if (to < end) end = to;
    if (kind == ELREF) { for (; at < end; at += 4) { const u32 r = M(Raw, at, 0); porf_gc_mark_typed(r); } }
      else for (; at < end; at += 8) GC_BITS(M(Raw8, at, 0));
    return;
  }
  if (porf_gc_promote && !(h & ${OLD})) M(Raw, p, 0) = h | ${OLD};
  const struct type *t = &typed_types[h & ${ids}];
  if (t->slots) {
    for (u32 i = 0; i < t->boxes; i++) {
      const u16 s = typed_slots[t->refs + i];
      if (s & 0x8000) GC_BITS(M(Raw8, p, (s & 0x7FFF) * 4));
        else if (s & 0x4000) GC_BITS(M(Raw8, p, (s & 0x3FFF) * 4));
        else { const u32 r = M(Raw, p, s * 4); porf_gc_mark_typed(r); }
    }
    return;
  }
  if (t->els) {
    const u32 e = M(Raw, p, 12);
    // the next block can start there too
    if (e == p + 16 && M(Raw, e, 0) & INSIDE) porf_gc_scan_typed(e, from, to); else porf_gc_mark_typed(e);
    return;
  }
  for (u64 m = t->refs; m; m &= m - 1) { const u32 r = M(Raw, p, __builtin_ctzll(m) * 4); porf_gc_mark_typed(r); }
  for (u64 m = t->boxes; m; m &= m - 1) GC_BITS(M(Raw8, p, __builtin_ctzll(m) * 4));
}
static void porf_gc_mark_typed_roots(void) {
  for (u32 i = 1; i < ${roots.length}; i++) {
    const u32 at = ${image} + (typed_roots[i] & ~3u);
    if (typed_roots[i] & 1) porf_gc_mark_jsbits(M(Raw8, at, 0));
      else if (typed_roots[i] & 2) porf_gc_mark_jsbits(M(Raw8, at, 0));
      else { ${shifts ? 'u32 r = M(Raw, at, 0); if (r > 1 && M(Raw, r, 0) >> 30 == 3) r = LEN(r);' : 'const u32 r = M(Raw, at, 0);'} if (r > 1) porf_gc_mark_js((f64)r, ${TYPES.__porffor_typed}); }
  }
}
#endif
// @file lib

// [length][characters], one byte each when the tag says so
#define SLEN(s) (*(u32*)(MEM + (u32)(s)))
#define SCHARS(s) ((const u8*)MEM + (u32)(s) + 4)
static inline __attribute__((always_inline)) int SWIDE(u64 s) { return !(s >> 50 & 1); }
static inline __attribute__((always_inline)) u32 str_unit(u64 s, u32 i) { return SWIDE(s) ? ((const u16*)SCHARS(s))[i] : SCHARS(s)[i]; }
static inline u32 str_new(u32 n, int wide) {
  const u32 size = 4 + (n << !!wide);
  u32 p;
  if (UNLIKELY(size > 256) || !(p = alloc_left(size, wide ? ${TYPES.string} : ${TYPES.bytestring}))) p = porf_str_new_far(n, !!wide);
  *(u32*)(MEM + p) = n;
  return p;
}
#define STR_B(p, wide) (${hex(tag(TYPES.string))} | (u64)!(wide) << 50 | (p))
#define BAD_LENGTH() porf_throw_text(${TYPES.rangeerror}, "Invalid array length")
#define BAD_TEXT() porf_str_too_long()
// room for a text whose characters are written next. 16 bytes behind them can be written as well until something else is
// allocated: they are free, or its own
static NOINLINE u32 str_found(u32 n, int wide) {
  if (n > PORF_STR_MOST) BAD_TEXT();
  const u32 size = 4 + (n << wide), type = wide ? ${TYPES.string} : ${TYPES.bytestring};
  u32 p, last = 1;
#if PORF_GC_ENABLED
  if (size <= PORF_GC_MAX_SMALL) {
    const u32 k = porf_gc_cls_lut[(size + 7) >> 3];
    p = porf_alloc(size, type);
    // the last one before something in use is given up when the text fills it
    last = porf_gc_cls_size[k] - size < 16 && porf_gc_active[k].cur >= porf_gc_active[k].end;
  }
#endif
  if (last) p = porf_alloc(size + 16, type);
  *(u32*)(MEM + p) = n;
  return p;
}
#if PORF_GC_ENABLED
// clang gives a function that keeps all registers and needs many for itself a broken frame: str_found is one of its own
static PORF_RARE u32 str_far(u32 n, int wide) { return str_found(n, wide); }
// 0 when there is none left, or none behind it and it doesn't have the 16 bytes itself
static inline __attribute__((always_inline)) u32 str_next(u32 n, int wide, struct porf_gc_window *w, u32 size, int free) {
  const u32 p = w->cur, next = p + size;
  if (UNLIKELY(next >= w->end) && (!free || next != w->end)) return 0;
  // windows that aren't set up end at 0
  if (!p) __builtin_unreachable();
  w->cur = next;
  porf_gc_kinds[p >> 4] = wide ? ${TYPES.string} : ${TYPES.bytestring};
  *(u32*)(MEM + p) = n;
  return p;
}
static inline __attribute__((always_inline)) u32 str_large_next(u32 n, int wide) {
  const u32 size = 4 + (n << wide);
  if (UNLIKELY(size > PORF_GC_MAX_SMALL)) return 0;
  const u32 k = porf_gc_cls_lut[(size + 7) >> 3], all = porf_gc_cls_size[k];
  return str_next(n, wide, &porf_gc_active[k], all, all - size >= 16);
}
static PORF_LEAF u32 str_large(u32 n, int wide) {
  const u32 p = str_large_next(n, wide);
  return LIKELY(p) ? p : str_far(n, wide);
}
#else
#define str_large str_found
#endif
// for one of (more + 1) * 16 bytes with its length, up to 256, whose characters are written to o. without a place of its
// own for now it is put together in str_apart, see str_kept
static u8 str_apart[272];
static inline __attribute__((always_inline)) u32 str_few(u32 n, int wide, u32 more, u8 **o) {
#if PORF_GC_ENABLED
  const u32 p = str_next(n, wide, &porf_gc_active[more], more * 16 + 16, 0);
  if (UNLIKELY(!p)) { *o = str_apart; return 0; }
#else
  const u32 p = str_found(n, wide);
#endif
  *o = MEM + p + 4;
  return p;
}
static inline __attribute__((always_inline)) u32 str_some(u32 n, int wide, u8 **o) {
  const u32 size = 4 + (n << wide);
  if (LIKELY(size <= 256)) return str_few(n, wide, (size - 1) >> 4, o);
  const u32 p = str_large(n, wide);
  *o = MEM + p + 4;
  return p;
}
static NOINLINE u32 str_kept(u32 n, int wide) {
  const u32 p = str_new(n, wide);
  porf_copy(MEM + p + 4, str_apart, n << wide);
  return p;
}
static PORF_RARE void put_long(u8 *o, const u8 *from, u32 n) { memcpy(o, from, n); }
// more than 16 bytes. up to 256 it's both ends, which overlap: how many rounds a loop takes can't be foreseen. a longer
// one takes half the time when what is written at once is in one line of the cache
static PORF_LEAF void put_rest(u8 *o, const u8 *from, u32 n) {
  memcpy(o + 16, from + 16, 16);
  if (n <= 32) return;
  u8 *const end = o + n - 32;
  const u8 *const last = from + n - 32;
  if (n > 64) {
    memcpy(o + 32, from + 32, 32);
    if (n <= 256) {
      // not more than 64 at once, that would be a call
      if (n > 128) {
        memcpy(o + 64, from + 64, 64);
        memcpy(end - 96, last - 96, 64);
      }
      memcpy(end - 32, last - 32, 32);
    } else {
      if (UNLIKELY(n > 16384)) { put_long(o, from, n); return; }
      const u32 even = 64 - ((u32)(size_t)o & 31);
      for (o += even, from += even; o < end; o += 32, from += 32) memcpy(o, from, 32);
    }
  }
  memcpy(end, last, 32);
}
// writes up to 16 bytes more, and reads them
static inline __attribute__((always_inline)) u8 *put_chars(u8 *o, const u8 *from, u32 n) {
  memcpy(o, from, 16);
  if (UNLIKELY(n > 16)) put_rest(o, from, n);
  return o + n;
}
static inline __attribute__((always_inline)) u8 *put_short(u8 *o, u64 s) { return put_chars(o, SCHARS(s), SLEN(s)); }
static NOINLINE u64 str_cat(u64 a, u64 b) {
  const u32 n = SLEN(a), all = n + SLEN(b);
  // one without characters gives the other one itself
  if (LIKELY((a & b) >> 50 & 1 && n && n != all)) {
    u8 *o;
    u32 p = str_some(all, 0, &o);
    put_short(put_short(o, a), b);
    if (UNLIKELY(!p)) p = str_kept(all, 0);
    return STR_B(p, 0);
  }
  return pk_obj(porf_str_concat(up_obj(a), up_obj(b)));
}
static inline __attribute__((always_inline)) u64 str_append(u64 a, u64 b) { return pk_obj(porf_str_append(up_obj(a), up_obj(b))); }
static inline __attribute__((always_inline)) u64 str_grow(u64 a, u64 b) { return pk_obj(porf_str_append_slow(up_obj(a), up_obj(b))); }
static inline __attribute__((always_inline)) u64 str_seal(u64 s) { if (ISSTR(s)) porf_str_seal_at((u32)s); return s; }
static inline __attribute__((always_inline)) int ISROPE(u64 x) { return (x >> 43) == (${hex(tag(TYPES.__porffor_rope))} >> 43); }
static NOINLINE u64 rope_add(u64 a, u64 b) { return porf_pack(porf_rope_add(porf_unpack(a), porf_unpack(b))); }
static inline __attribute__((always_inline)) int ISCOUNT(u64 x) { if (x == JV_ZERO_BITS) return 1; const double d = DB(x); return x < JV_PATTERN && d >= 0 && d < 1e9 && (double)(int)d == d; }
static u8 *put_text(u8 *out, u64 x, int wide) {
  if (!ISSTR(x)) {
    if (!wide) return porf_write_u32(out, (u32)UD(x));
    u8 digits[16];
    const u32 l = (u32)(porf_write_u32(digits, (u32)UD(x)) - digits);
    for (u32 k = 0; k < l; k++) ((u16*)out)[k] = digits[k];
    return out + l * 2;
  }
  const u32 l = SLEN(x);
  if (!wide) { porf_copy(out, SCHARS(x), l); return out + l; }
  if (SWIDE(x)) memcpy(out, SCHARS(x), l * 2); else for (u32 k = 0; k < l; k++) ((u16*)out)[k] = SCHARS(x)[k];
  return out + l * 2;
}
static inline __attribute__((always_inline)) u8 *put_16(u8 *out, u64 s) { memcpy(out, SCHARS(s), 16); return out + SLEN(s); }
// as characters of two bytes, 16 at a time
static inline void put_wider(u8 *o, const u8 *from, u32 n) {
  for (u32 i = 0; i < n; i += 8) {
#ifdef __TINYC__
    for (u32 k = 0; k < 8; k++) ((u16*)(o + i * 2))[k] = from[i + k];
#else
    u8 x __attribute__((vector_size(8)));
    memcpy(&x, from + i, 8);
    const porf_8x16 y = __builtin_convertvector(x, porf_8x16);
    memcpy(o + i * 2, &y, 16);
#endif
  }
}
static PORF_LEAF u8 *put_wide_digits(u8 *o, u32 v) {
  u8 digits[16];
  const u32 n = (u32)(porf_write_u32(digits, v) - digits);
  put_wider(o, digits, n);
  return o + n * 2;
}
static inline __attribute__((always_inline)) u8 *put_wide_text(u8 *o, u64 x) {
  const u32 n = SLEN(x);
  if (SWIDE(x)) return put_chars(o, SCHARS(x), n * 2);
  put_wider(o, SCHARS(x), n);
  return o + n * 2;
}
static u8 *put_wide(u8 *o, u64 x) { return ISSTR(x) ? put_wide_text(o, x) : put_wide_digits(o, (u32)UD(x)); }
static u64 str_join(u32 n, u64 *parts) {
  u64 len = 0;
  int wide = 0;
  for (u32 i = 0; i < n; i++) {
    if (!ISSTR(parts[i])) {
      if (ISCOUNT(parts[i])) { len += porf_digits((u32)UD(parts[i])); continue; }
      parts[i] = porf_pack(porf_num_to_str(UD(parts[i])));
    }
    len += SLEN(parts[i]); wide |= SWIDE(parts[i]);
  }
  if (!len) return EMPTY_B;
  if (UNLIKELY(len > PORF_STR_MOST)) BAD_TEXT();
  u32 p;
  if (wide) {
    u8 *o;
    p = str_some((u32)len, 1, &o);
    for (u32 i = 0; i < n; i++) o = put_wide(o, parts[i]);
    if (UNLIKELY(!p)) p = str_kept((u32)len, 1);
    return STR_B(p, 1);
  }
  p = str_new((u32)len, wide);
  u8 *out = MEM + p + 4;
  for (u32 i = 0; i < n; i++) out = put_text(out, parts[i], wide);
  return STR_B(p, wide);
}
// 0 when there are other elements than strings, small integers, null and undefined
static u64 arr_join(u32 a, u64 sep) {
  const u32 n = LEN(a);
  const u64 *x = (const u64*)P(ELS(a), 8);
  if (n == 1 && ISSTR(x[0])) return x[0];
  u64 len = n ? (u64)SLEN(sep) * (n - 1) : 0;
  int wide = SWIDE(sep);
  for (u32 i = 0; i < n; i++) {
    if (ISSTR(x[i])) { len += SLEN(x[i]); wide |= SWIDE(x[i]); }
      else if (ISCOUNT(x[i])) len += porf_digits((u32)UD(x[i]));
      else if (!ISNIL(x[i])) return 0;
  }
  if (len > 0x1FFFFFFF) return 0;
  if (!len) return EMPTY_B;
  const u32 p = str_new((u32)len, wide);
  u8 *out = MEM + p + 4;
  // up to here 16 bytes can be written at once: a block is a multiple of 16 bytes
  const u8 *last = MEM + p + ((4 + len + 15) & ~15ull) - 16;
  for (u32 i = 0; i < n; i++) {
    if (i && SLEN(sep)) out = !wide && SLEN(sep) <= 16 && out <= last ? put_16(out, sep) : put_text(out, sep, wide);
    if (ISNIL(x[i])) continue;
    out = !wide && ISSTR(x[i]) && SLEN(x[i]) <= 16 && out <= last ? put_16(out, x[i]) : put_text(out, x[i], wide);
  }
  return STR_B(p, wide);
}
static inline __attribute__((always_inline)) u64 str_word(u64 s, u32 i) { u64 x; memcpy(&x, SCHARS(s) + i, 8); return x; }
static PORF_RARE int str_eq_far(u64 a, u64 b) {
  if (SWIDE(a) == SWIDE(b)) return !memcmp(SCHARS(a), SCHARS(b), SWIDE(a) ? SLEN(a) * 2 : SLEN(a));
  const u32 n = SLEN(a);
  for (u32 i = 0; i < n; i++) if (str_unit(a, i) != str_unit(b, i)) return 0;
  return 1;
}
// of the same length
static PORF_LEAF int str_eq_slow(u64 a, u64 b) {
  const u32 n = SWIDE(a) ? SLEN(a) * 2 : SLEN(a);
  if (SWIDE(a) != SWIDE(b) || n > 64) return str_eq_far(a, b);
  if (n < 8) return n == 0 || (str_word(a, 0) ^ str_word(b, 0)) << (64 - n * 8) == 0;
  for (u32 i = 0; i + 8 < n; i += 8) if (str_word(a, i) != str_word(b, i)) return 0;
  return str_word(a, n - 8) == str_word(b, n - 8);
}
static PORF_LEAF int str_is_wide(u64 s, u32 n, u64 text) {
  for (u32 i = 0; i < n; i++) if (str_unit(s, i) != (u8)(text >> i * 8)) return 0;
  return 1;
}
static inline __attribute__((always_inline)) int str_is(u64 s, u32 n, u64 text) {
  if (SLEN(s) != n) return 0;
  if (UNLIKELY(SWIDE(s))) return str_is_wide(s, n, text);
  if (n == 1) return SCHARS(s)[0] == (u8)text;
  return ((str_word(s, 0) ^ text) << (64 - n * 8)) == 0;
}
// up to 16 characters: the first and the last eight of t
static inline __attribute__((always_inline)) int str_is_long(u64 s, u64 t, u32 n, u64 first, u64 last) {
  if (SLEN(s) != n) return 0;
  if (UNLIKELY(SWIDE(s))) return str_eq_slow(s, t);
  return ((str_word(s, 0) ^ first) | (str_word(s, n - 8) ^ last)) == 0;
}
static inline __attribute__((always_inline)) int ISFUNC(u64 x) { return (x >> 43) == (FUNC_B >> 43); }
// Function.prototype, an object at runtime: null doesn't count before it is made
static inline __attribute__((always_inline)) int CALLSNOTHING(u64 x) { return x == (NULL_B | porf_function_prototype); }
static inline __attribute__((always_inline)) int str_eq(u64 a, u64 b) {
  if (a == b) return 1;
  const u32 n = SLEN(a);
  if (n != SLEN(b)) return 0;
  if (LIKELY(!SWIDE(a & b))) {
    if ((str_word(a, 0) ^ str_word(b, 0)) & (n < 8 ? (1ull << n * 8) - 1 : ~0ull)) return 0;
    if (n <= 8) return 1;
  }
  return str_eq_slow(a, b);
}
// below, equal or above zero. the first eight characters are enough for most
static inline __attribute__((always_inline)) int str_cmp(u64 a, u64 b) {
  if (LIKELY(!SWIDE(a & b))) {
    const u64 x = __builtin_bswap64(str_word(a, 0)), y = __builtin_bswap64(str_word(b, 0));
    const u32 n = SLEN(a) < SLEN(b) ? SLEN(a) : SLEN(b);
    if (x != y && (u32)__builtin_clzll(x ^ y) < n * 8) return x < y ? -1 : 1;
    if (n <= 8) return SLEN(a) < SLEN(b) ? -1 : SLEN(a) > SLEN(b);
  }
  return porf_str_cmp((u32)a, SWIDE(a), (u32)b, SWIDE(b));
}
static inline __attribute__((always_inline)) int str_cmp_char(u64 s, int c) {
  const int d = SLEN(s) ? (int)str_unit(s, 0) - c : -1;
  return d ? d : SLEN(s) > 1;
}
static inline __attribute__((always_inline)) int str_code(u64 s, i64 i) { return LIKELY((u64)i < SLEN(s)) ? (int)str_unit(s, (u32)i) : -1; }
static PORF_SELDOM u64 str_char_wide(u32 c) {
  const u32 p = str_new(1, 1);
  *(u16*)(MEM + p + 4) = c;
  return STR_B(p, 1);
}
static inline u64 str_char(u32 c) { return LIKELY(c < 256) ? STR_B(porf_char_str(c), 0) : str_char_wide(c); }
// a new text with the n characters 4 bytes behind x, 0 when the current window has no room for it. copies 32 bytes at a time: what is free behind a block can have any contents
static inline __attribute__((always_inline)) u32 part_left(const u8 *x, u32 n, u32 wide) {
#if PORF_GC_ENABLED
  const u32 size = 4 + (n << wide);
  struct porf_gc_window *const w = &porf_gc_active[(size - 1) >> 4];
  const u32 p = w->cur, end = p + ((size + 15) & ~15u);
  if (LIKELY(end + 16 <= w->end)) {
    w->cur = end;
    porf_gc_kinds[p >> 4] = wide ? ${TYPES.string} : ${TYPES.bytestring};
    memcpy(MEM + p, x, 32);
    *(u32*)(MEM + p) = n;
    for (u32 k = 32; UNLIKELY(k < size); k += 32) memcpy(MEM + p + k, x + k, 32);
    return p;
  }
#endif
  return 0;
}
// the same for more bytes
static PORF_LEAF u32 part_large(const u8 *x, u32 n, int wide) {
#if PORF_GC_ENABLED
  const u32 p = str_large_next(n, wide);
  if (LIKELY(p)) {
    memcpy(MEM + p + 4, x + 4, 16);
    put_rest(MEM + p + 4, x + 4, n << wide);
  }
  return p;
#else
  return 0;
#endif
}
static NOINLINE u64 str_sub_far(u64 s, u32 from, u32 n) {
  const u32 wide = SWIDE(s);
  const u8 *const x = SCHARS(s) + ((size_t)from << wide);
  if (n == 1) return str_char(str_unit(s, from));
  u32 p = wide && n <= 126 ? part_left(x - 4, n, 1) : 0;
  if (!p) {
    p = str_new(n, wide);
    memcpy(MEM + p + 4, x, (size_t)n << wide);
  }
  return STR_B(p, wide);
}
static u64 str_sub(u64 s, u32 from, u32 to) {
  if (from >= to) return EMPTY_B;
  const u32 n = to - from;
  if (n == SLEN(s)) return s;
  const u8 *const x = SCHARS(s) + from;
  u32 p;
  if (UNLIKELY(SWIDE(s)) || n > 252) return str_sub_far(s, from, n);
  if (n == 1) return STR_B(porf_char_str(*x), 0);
  return LIKELY(p = part_left(x - 4, n, 0)) ? STR_B(p, 0) : str_sub_far(s, from, n);
}
static u32 str_points(u64 s, u32 i) { return SWIDE(s) && i + 1 < SLEN(s) && (str_unit(s, i) & 0xFC00) == 0xD800 && (str_unit(s, i + 1) & 0xFC00) == 0xDC00 ? 2 : 1; }
static NOINLINE u64 str_point_at(u64 s, u32 i) { return str_points(s, i) == 1 ? str_char(str_unit(s, i)) : str_sub(s, i, i + 2); }
static inline u64 str_at(u64 s, i64 i) { return (u64)i >= SLEN(s) ? JV_UNDEFINED_BITS : str_char(str_unit(s, i)); }
static inline u64 str_charAt(u64 s, i64 i) { return (u64)i >= SLEN(s) ? EMPTY_B : str_char(str_unit(s, i)); }
static inline __attribute__((always_inline)) u32 clampw(i64 x, u32 n) { return x > 0 ? x < n ? (u32)x : n : 0; }
static u64 str_substring_at(u64 s, i64 a, i64 b) {
  const u32 n = SLEN(s), x = clampw(a, n), y = clampw(b, n);
  return x < y ? str_sub(s, x, y) : str_sub(s, y, x);
}
static u64 str_slice_at(u64 s, i64 a, i64 b) {
  const i64 n = SLEN(s);
  return str_sub(s, clampw(a < 0 ? a + n : a, (u32)n), clampw(b < 0 ? b + n : b, (u32)n));
}
static u64 str_substring(u64 s, double a, double b) {
  const u32 n = SLEN(s), x = clampi(a, n), y = clampi(b, n);
  return x < y ? str_sub(s, x, y) : str_sub(s, y, x);
}
static u64 str_slice(u64 s, double a, double b) {
  const double n = SLEN(s);
  a = a != a ? 0 : trunc(a); b = b != b ? 0 : trunc(b);
  if (a < 0) a += n;
  if (b < 0) b += n;
  return str_sub(s, clampi(a, (u32)n), clampi(b, (u32)n));
}
static u64 str_substr(u64 s, double a, double l) {
  const double n = SLEN(s);
  a = a != a ? 0 : trunc(a); l = l != l ? 0 : trunc(l);
  if (a < 0) a = a + n < 0 ? 0 : a + n;
  return str_sub(s, clampi(a, (u32)n), clampi(a + (l > 0 ? l : 0), (u32)n));
}
// which units in the 8 bytes at x are the unit c: the top bit of each
static inline __attribute__((always_inline)) u64 unit_marks(const u8 *x, u32 c, int wide) {
  const u64 each = wide ? 0x0001000100010001ull : 0x0101010101010101ull, low = each * (wide ? 0x7FFF : 0x7F);
  u64 v;
  memcpy(&v, x, 8);
  v ^= each * c;
  return ~(((v & low) + low) | v | low);
}
// the same for one byte each, more of them at once
#ifdef __TINYC__
#define BYTES 8
#define FIRSTS 0x8080808080808080ull
#define byte_marks(x, c) unit_marks(x, c, 0)
#else
#define BYTES 16
#define FIRSTS 0x1111111111111111ull
typedef u8 u8x16 __attribute__((vector_size(16)));
typedef u16 u16x8 __attribute__((vector_size(16)));
typedef u16 u16x16 __attribute__((vector_size(32)));
typedef u8 u8x8 __attribute__((vector_size(8)));
static inline __attribute__((always_inline)) u64 byte_marks(const u8 *x, u32 c) {
  u8x16 v;
  memcpy(&v, x, 16);
  v ^= (u8)c;
  const u8x8 m = __builtin_convertvector((u16x8)(v == (u8x16){ 0 }) >> 4, u8x8);
  u64 r;
  memcpy(&r, &m, 8);
  return r;
}
#endif
#if defined(__aarch64__) && !defined(__TINYC__)
static inline __attribute__((always_inline)) u8x16 add_pairs(u8x16 a, u8x16 b) { __asm__("addp %0.16b, %0.16b, %1.16b" : "+w"(a) : "w"(b)); return a; }
#endif
// which of the 64 units at x are c, one bit each
static inline __attribute__((always_inline)) u64 far_marks(const u8 *x, u32 c, int wide) {
#if defined(__aarch64__) && !defined(__TINYC__)
  const u8x16 bit = { 1, 2, 4, 8, 16, 32, 64, 128, 1, 2, 4, 8, 16, 32, 64, 128 };
  u8x16 v[4];
  for (u32 k = 0; k < 4; k++) if (wide) {
    u16x16 w;
    memcpy(&w, x + k * 32, 32);
    v[k] = (u8x16)__builtin_convertvector(w == (u16)c, u8x16) & bit;
  } else {
    memcpy(&v[k], x + k * 16, 16);
    v[k] = (u8x16)(v[k] == (u8)c) & bit;
  }
  const u8x16 y = add_pairs(add_pairs(v[0], v[1]), add_pairs(v[2], v[3])), z = add_pairs(y, y);
  u64 r;
  memcpy(&r, &z, 8);
  return r;
#elif defined(__SSE2__) && !defined(__TINYC__)
#define AT(k) _mm_loadu_si128((const __m128i*)(x + (k) * 16))
  const __m128i y = wide ? _mm_set1_epi16((short)c) : _mm_set1_epi8((char)c);
  u64 r = 0;
  for (u32 k = 0; k < 4; k++) {
    const __m128i v = wide ? _mm_packs_epi16(_mm_cmpeq_epi16(AT(k * 2), y), _mm_cmpeq_epi16(AT(k * 2 + 1), y)) : _mm_cmpeq_epi8(AT(k), y);
    r |= (u64)(u32)_mm_movemask_epi8(v) << k * 16;
  }
#undef AT
  return r;
#else
  u64 r = 0;
  if (wide) for (u32 k = 0; k < 16; k++) r |= (unit_marks(x + k * 8, c, 1) >> 15) * 0x0001000200040008ull >> 48 << k * 4;
    else for (u32 k = 0; k < 8; k++) r |= (unit_marks(x + k * 8, c, 0) >> 7) * 0x0102040810204080ull >> 56 << k * 8;
  return r;
#endif
}
// goes on to the unit c, or at most 32 bytes before it
static NOINLINE u32 str_skip(u64 s, u32 i, u32 n, u32 c) {
  const u8 *x = SWIDE(s) ? 0 : memchr(SCHARS(s) + i, c, n - i);
  if (!SWIDE(s)) return x ? x - SCHARS(s) : n;
  for (u16 any = 0; i < n; i += 16) {
    for (u32 k = 0; k < 16; k++) any |= ((const u16*)SCHARS(s))[i + k] == (u16)c;
    if (any) break;
  }
  return i;
}
static inline __attribute__((always_inline)) int str_has(u64 s, u64 t, u32 at) {
  const u32 m = SLEN(t), wide = SWIDE(s), l = m << wide;
  if (m > SLEN(s) - at) return 0;
  if (wide != (u32)SWIDE(t)) {
    for (u32 k = 1; k < m; k++) if (str_unit(s, at + k) != str_unit(t, k)) return 0;
    return 1;
  }
  const u8 *x = SCHARS(s) + ((size_t)at << wide);
  if (l > 8) return !memcmp(x, SCHARS(t), l);
  u64 a, b;
  memcpy(&a, x, 8);
  memcpy(&b, SCHARS(t), 8);
  return !((a ^ b) << (64 - l * 8));
}
static inline __attribute__((always_inline)) int str_look(u64 s, u64 t, u32 i, u32 last, int wide) {
  const u32 c = str_unit(t, 0), d = str_unit(t, 1), step = wide ? 4 : BYTES;
  for (u32 none = 0; i <= last; i += step) {
    const u8 *p = SCHARS(s) + ((size_t)i << wide);
    u64 x = wide ? unit_marks(p, c, 1) & unit_marks(p + 2, d, 1) : byte_marks(p, c) & byte_marks(p + 1, d);
    if (x) none = 0; else if (++none == 4) i = str_skip(s, i, last + 1, c) - step;
    for (x &= wide ? ~0ull : FIRSTS; x; x &= x - 1) {
      const u32 at = i + (u32)__builtin_ctzll(x) / (64 / step);
      if (at > last) return -1;
      if (str_has(s, t, at)) return at;
    }
  }
  return -1;
}
// two-byte texts, and what is far away
static NOINLINE int str_unit_far(u64 s, u32 c, u32 from, u32 n) {
  for (u32 k = 0; SWIDE(s) && k < 4; k++, from += 4) {
    const u64 x = unit_marks(SCHARS(s) + ((size_t)from << 1), c, 1);
    if (x) from += (u32)__builtin_ctzll(x) >> 4;
    if (x || n - from <= 4) return x && from < n ? (int)from : -1;
  }
  from = str_skip(s, from, n, c);
  while (SWIDE(s) && from < n && ((const u16*)SCHARS(s))[from] != c) from++;
  return from < n ? (int)from : -1;
}
// the first c, or t of two units and more, that starts between two places
static int str_unit_between(u64 s, u32 c, u32 from, u32 n) {
  if (from >= n) return -1;
  if (UNLIKELY(SWIDE(s))) return str_unit_far(s, c, from, n);
  if (UNLIKELY(c > 255)) return -1;
  const u32 far = from + 64;
  do {
    const u64 x = byte_marks(SCHARS(s) + from, c);
    if (x) {
      from += (u32)__builtin_ctzll(x) / (64 / BYTES);
      return from < n ? (int)from : -1;
    }
    if ((from += BYTES) >= n) return -1;
  } while (from < far);
  return str_unit_far(s, c, from, n);
}
static int str_text_between(u64 s, u64 t, u32 from, u32 last) {
  if (SWIDE(s)) return str_look(s, t, from, last, 1);
  return str_unit(t, 0) > 255 ? -1 : str_look(s, t, from, last, 0);
}
static int str_index_unit(u64 s, u32 c, u32 from) { return str_unit_between(s, c, from, SLEN(s)); }
static int str_index(u64 s, u64 t, u32 from) {
  const u32 n = SLEN(s), m = SLEN(t);
  if (m == 0) return from < n ? from : n;
  if (m == 1) return str_index_unit(s, str_unit(t, 0), from);
  return m > n || from > n - m ? -1 : str_text_between(s, t, from, n - m);
}

static u64 num_str(double d) { return porf_pack(porf_num_to_str(d)); }
static NOINLINE u64 box_str_slow(u64 x) { return porf_pack(porf_to_str(porf_unpack(x))); }
static inline __attribute__((always_inline)) u64 box_str(u64 x) { return LIKELY(ISSTR(x)) ? x : box_str_slow(x); }
static int is_space(u32 c) { return c < 160 ? c == 32 || c - 9 < 5 : c == 160 || c == 0x1680 || (c >= 0x2000 && c <= 0x200a) || c == 0x2028 || c == 0x2029 || c == 0x202f || c == 0x205f || c == 0x3000 || c == 0xfeff; }
static NOINLINE double str_num_long(u64 s) {
  u32 a = 0, b = SLEN(s);
  double d;
  if (!SWIDE(s)) {
    const u8 *const x = SCHARS(s);
    const u32 first = b ? x[0] : ' ';
    if (first - '+' <= '9' - '+') { if (x[b - 1] > 32 && porf_dec(x, x + b, 1, &d)) return d; }
    else if (first > 32 && first < 160 && first != 'I') return NAN;
  }
  while (a < b && is_space(str_unit(s, a))) a++;
  while (b > a && is_space(str_unit(s, b - 1))) b--;
  if (a == b) return 0;
  if (!SWIDE(s) && b - a < SLEN(s)) {
    const u8 *const x = SCHARS(s) + a;
    if (b - a <= 8 && porf_read_short(x, b - a, &d)) return d;
    if (porf_dec(x, x + (b - a), 1, &d)) return d;
  }
  return porf_str_to_num(porf_unpack(str_sub(s, a, b)), 1);
}
static NOINLINE double str_num(u64 s) {
  double d;
  if (PORF_NUM_TEXT(s)) return (double)PORF_NUM_OF_TEXT(s);
  if (LIKELY(SLEN(s) - 1 < 8 && !SWIDE(s)) && porf_read_short(SCHARS(s), SLEN(s), &d)) return d;
  return str_num_long(s);
}
static NOINLINE double key_num(u64 x) { return ISNUM(x) ? UD(x) : ISSTR(x) ? str_num(x) : porf_to_num(porf_unpack(x)); }
static PORF_SELDOM double box_num_slow(u64 x) {
  if (LIKELY(ISSTR(x))) return str_num(x);
  { const i32 t = porf_jv_type(porf_unpack(x)); if (t == ${TYPES.bigint} || t == ${TYPES.symbol}) porf_throw_text(${TYPES.typeerror}, t == ${TYPES.symbol} ? "Cannot convert a Symbol value to a number" : "Cannot convert a BigInt value to a number"); }
  return key_num(x);
}
static inline __attribute__((always_inline)) double box_num(u64 x) { return LIKELY(ISNUM(x)) ? UD(x) : box_num_slow(x); }
static PORF_RARE int box_seq_far(u64 a, u64 b) { return porf_strict_eq(porf_unpack(a), porf_unpack(b)); }
static PORF_LEAF int box_seq_slow(u64 a, u64 b) { return ISSTR(a) ? ISSTR(b) && str_eq(a, b) : box_seq_far(a, b); }
static PORF_LEAF int jv_seq_slow(jsval a, jsval b) { return box_seq_slow(porf_pack(a), porf_pack(b)); }
// only texts and BigInts can be equal without being the same
static inline __attribute__((always_inline)) int jv_seq(jsval a, jsval b) {
  if (a.b == b.b) return a.b != 0x7FF8000000000000ull;
  if (JISNUM(a)) return !(a.b << 1 | b.b << 1); // two zeros
  return ${used.has(TYPES.bigint) ? `porf_jv_is(a, ${TYPES.bigint}) || ` : ''}(JISSTR(a) && JISSTR(b)) ? jv_seq_slow(a, b) : 0;
}
static inline __attribute__((always_inline)) int jv_same(jsval a, jsval b) { return a.b == b.b ? a.b != 0x7FF8000000000000ull : JISNUM(a) && !(a.b << 1 | b.b << 1); }
static inline __attribute__((always_inline)) int box_seq(u64 a, u64 b) {
  if (a == b) return a != 0x7FF8000000000000ull;
  // there are several zeros
  if (a >= (JV_PATTERN | ${TYPES.symbol}ull << 43) ? !(ISSTR(a) && ISSTR(b)) : a < JV_PATTERN && a << 1) return 0;
  return box_seq_slow(a, b);
}
static NOINLINE int box_eq(u64 a, u64 b) {
  if (ISTYPED(a) || ISTYPED(b)) return a == b;
  if (ISNIL(a) || ISNIL(b)) return ISNIL(a) && ISNIL(b);
  return ISSTR(a) && ISSTR(b) ? str_eq(a, b) : box_num(a) == box_num(b);
}
static NOINLINE int box_lt(u64 a, u64 b, int orequal) {
  if (ISSTR(a) && ISSTR(b)) { const int c = str_cmp(a, b); return orequal ? c <= 0 : c < 0; }
  const double x = box_num(a), y = box_num(b);
  return orequal ? x <= y : x < y;
}
// 0 for holes, past the end (the slots there are empty) and what has to be taken apart
static inline __attribute__((always_inline)) u64 arr_stored(u32 a, u64 i) {
  if (i >= (u32)PORF_ARR_CAP(a)) return 0;
  const u64 b = *(const u64*)(MEM + PORF_ARR_ENT(a) + (i << 3));
  return (b & (JV_PATTERN | 1ull << 42)) == (JV_PATTERN | 1ull << 42) ? 0 : b;
}
// the same, objects first
static inline __attribute__((always_inline)) u64 arr_object(u32 a, u64 i) {
  if (i >= (u32)PORF_ARR_CAP(a)) return 0;
  const u64 b = *(const u64*)(MEM + PORF_ARR_ENT(a) + (i << 3));
  return LIKELY((b >> 43) == (NULL_B >> 43)) || (b & (JV_PATTERN | 1ull << 42)) != (JV_PATTERN | 1ull << 42) ? b : 0;
}
// and numbers first
static inline __attribute__((always_inline)) u64 arr_number(u32 a, u64 i) {
  if (i >= (u32)PORF_ARR_CAP(a)) return 0;
  const u64 b = *(const u64*)(MEM + PORF_ARR_ENT(a) + (i << 3));
  return LIKELY(b - 1 < JV_PATTERN - 1) || (b & (JV_PATTERN | 1ull << 42)) != (JV_PATTERN | 1ull << 42) ? b : 0;
}
${Object.keys(KEPT).some(x => used.has(TYPES[x])) ? `// one of a typed array, when it is there
#define ISBUFFER(b) (((b) >> 43) - ${hex(tag(TYPES.uint8clampedarray) >> 43n)} < ${TYPES.float64array - TYPES.uint8clampedarray + 1}u)
static inline __attribute__((always_inline)) int typed_elem(u64 b, u64 i, double* v) {
  const i32 n = *(const i32*)(MEM + (u32)b);
  if (n < 0 || i >= (u64)n || PORF_VIEW_GONE(b)) return 0;
  const u8* const d = MEM + *(const u32*)(MEM + (u32)b + 4) + 4;
  switch ((u32)(b >> 43) & 0xFF) {
${Object.keys(KEPT).filter(x => used.has(TYPES[x])).map(x => `    case ${TYPES[x]}: *v = ((const ${KEPT[x]}*)d)[i]; return 1;`).join('\n')}
  }
  return 0;
}
#define ISBUFFER_J(v) ((u32)porf_jv_type((v)) - ${TYPES.uint8clampedarray}u < ${TYPES.float64array - TYPES.uint8clampedarray + 1}u)
static inline int typed_put(jsval o, u32 i, double v) {
  const u32 p = porf_jv_ptr(o);
  const i32 n = *(const i32*)(MEM + p);
  if (n < 0 || i >= (u32)n || PORF_VIEW_GONE(p)) return 0;
  u8* const d = MEM + *(const u32*)(MEM + p + 4) + 4;
  switch (porf_jv_type(o)) {
${Object.keys(KEPT).filter(x => used.has(TYPES[x]) && x !== 'uint8clampedarray').map(x => `    case ${TYPES[x]}: ((${KEPT[x]}*)d)[i] = (${KEPT[x]})${/^f/.test(KEPT[x]) ? 'v' : 'd2i(v)'}; return 1;`).join('\n')}
  }
  return 0;
}` : `#define ISBUFFER(b) 0
#define typed_elem(b, i, v) 0
#define ISBUFFER_J(v) 0
#define typed_put(o, i, v) 0`}
static NOINLINE u64 arr_bits_slow(u32 a, u32 i) { return porf_pack(porf_arr_get(a, i)); }
static inline __attribute__((always_inline)) u64 arr_bits(u32 a, u32 i) { const u64 b = arr_stored(a, i); return LIKELY(b != 0) ? b : arr_bits_slow(a, i); }
static inline __attribute__((always_inline)) u64 arr_bits_object(u32 a, u32 i) { const u64 b = arr_object(a, i); return LIKELY(b != 0) ? b : arr_bits_slow(a, i); }
// at the end of an array only this code has
static inline __attribute__((always_inline)) void arr_append(u32 a, u64 b) {
  const u32 n = PORF_ARR_LEN(a);
  if (UNLIKELY(n >= (u32)PORF_ARR_CAP(a))) porf_arr_grow(a, n + 1);
  const u32 e = PORF_ARR_ENT(a);
  *(u64*)(MEM + e + ((u64)n << 3)) = b ? b : JV_ZERO_BITS;
  PORF_ARR_LEN(a) = n + 1;
  if (b >= JV_PATTERN) WBG(a, e, n << 3, 8);
}
static NOINLINE int iter_done(u64 r) { return box_true(arr_bits((u32)r, 2)); }
static PORF_SELDOM u64 box_add_slow(u64 a, u64 b) { return porf_pack(porf_add(porf_unpack(a), porf_unpack(b))); }
static inline __attribute__((always_inline)) u64 box_add(u64 a, u64 b) { return LIKELY(ISNUM(a) && ISNUM(b)) ? BDC(UD(a) + UD(b)) : box_add_slow(a, b); }

// the collector looks at everything there is room for. where it doesn't look, anything can be behind the end
static inline __attribute__((always_inline)) void els_clear(u32 p, u32 kind, u32 cap) {
  LEN(p) = cap;
  if (kind != ELREF && kind != ELBOX) return;
  const u64 x = kind == ELREF ? (u64)UNDEF << 32 | UNDEF : JV_UNDEFINED_BITS;
  const u32 n = kind == ELREF ? (cap + 1) >> 1 : cap;
  // a loop would become a call of memset_pattern16
  if (__builtin_constant_p(n) && n <= 17) switch (n) {
${Array.from({ length: 17 }, (_, i) => `    case ${17 - i}: M(Raw8, p, ${(17 - i) * 8}) = x;`).join('\n')}
  } else for (u32 i = 0; i < n; i++) M(Raw8, p, 8 + i * 8) = x;
}
static u32 els_new(u32 kind, u32 cap) {
  if (cap > 0x1FFFFFFFu) BAD_LENGTH();
  const u32 p = ALLOC((8 + cap * EL_SIZE(kind) + 7) & ~7u);
  M(Raw, p, 0) = ELS_TAG | kind;
  els_clear(p, kind, cap);
  return p;
}
// with its elements in one block of that size
${few('u32 arr_few(u32 cid, u32 kind, u32 len, u32 size)', 'ALLOC(size)')}
// size: more than four words when it has properties
static NOINLINE u32 arr_far(u32 cid, u32 size, u32 kind, u32 len, u32 cap) {
  if (size == 16 && (u64)cap * EL_SIZE(kind) <= 128) return arr_few(cid, kind, len, (24 + cap * EL_SIZE(kind) + 15) & ~15u);
  const u32 a = ALLOC(size);
  M(Raw, a, 0) = ELS_TAG | EL8; // so far nothing the collector has to look at
  const u32 e = els_new(kind, cap);
  if (kind == EL8 && !len) M(Raw, e, 0) |= INTS;
  SETCID(a, cid); LEN(a) = len; CAP(a) = cap; ELS(a) = e;
  for (u32 k = 16; k < size; k += 8) M(Raw8, a, k) = JV_UNDEFINED_BITS;
#if PORF_GC_ENABLED
  if (UNLIKELY(porf_gc_old_block(a))) { M(Raw, a, 0) |= ${OLD}; WB(a, 12); }
#endif
  return a;
}
// for loops with few rounds: clang writes ways for many of them
#ifdef __TINYC__
#define ONE_BY_ONE(x) ((void)0)
#else
#define ONE_BY_ONE(x) __asm__("" : "+r"(x))
#endif
static inline __attribute__((always_inline)) u32 arr_small(u32 cid, u32 kind, u32 len, u32 cap) {
  const u32 by = kind == EL1 ? 0 : kind == EL4 || kind == ELREF ? 2 : 3, bytes = (24 + (cap << by) + 15) & ~15u, room = (bytes - 24) >> by;
  const u32 a = LIKELY(cap <= 128u >> by) ? alloc_left(bytes, ${TYPES.__porffor_typed}) : 0, e = a + 16;
  if (UNLIKELY(!a)) return arr_far(cid, 16, kind, len, cap);
  SETCID(a, cid); LEN(a) = len; CAP(a) = room; ELS(a) = e;
  M(Raw, e, 0) = ELS_TAG | INSIDE | kind; LEN(e) = room;
  if (kind == ELREF || kind == ELBOX) {
    const u64 x = kind == ELREF ? (u64)UNDEF << 32 | UNDEF : JV_UNDEFINED_BITS;
    M(Raw8, a, 24) = x;
    for (u32 at = a + 32, end = a + bytes; at < end; at += 16) { ONE_BY_ONE(at); M(Raw8, at, 0) = x; M(Raw8, at, 8) = x; }
  }
  return a;
}
${Object.entries({ EL1: 'EL1', EL4: 'EL4', ELREF: 'ELREF', ELBOX: 'ELBOX', EL8: 'EL8', INTS: 'EL8 | INTS' }).map(([ name, kind ]) => `static NOINLINE u32 arr_new_${name}(u32 cid, u32 len, u32 cap) { return arr_small(cid, ${kind}, len, cap); }`).join('\n')}
// kind: EL8 may have its mark that all are integers. without elements they are
static inline __attribute__((always_inline)) u32 arr_new(u32 cid, u32 size, u32 kind, u32 len, u32 cap) {
  if (size != 16) return arr_far(cid, size, kind, len, cap);
  switch (kind) {
    case EL1: return arr_new_EL1(cid, len, cap);
    case EL4: return arr_new_EL4(cid, len, cap);
    case ELREF: return arr_new_ELREF(cid, len, cap);
    case ELBOX: return arr_new_ELBOX(cid, len, cap);
    default: return kind & INTS || !len ? arr_new_INTS(cid, len, cap) : arr_new_EL8(cid, len, cap);
  }
}
static void arr_clear(u32 a, u32 kind, u32 from, u32 to) {
  const u32 e = ELS(a);
  if (kind == ELREF) for (u32 i = from; i < to; i++) M(Raw, e, 8 + i * 4) = UNDEF;
    else if (kind == ELBOX) for (u32 i = from; i < to; i++) M(Raw8, e, 8 + i * 8) = JV_UNDEFINED_BITS;
}
// the caller writes those from the end to that one before anything else is allocated
static PORF_SELDOM void arr_more(u32 a, u32 kind, u32 to, u64 cap) {
  if (cap > 0x1FFFFFFEu) BAD_LENGTH();
  const u32 w = EL_SIZE(kind), n = LEN(a), old = ELS(a), size = (8 + (u32)cap * w + 7) & ~7u, e = ALLOC(size);
  M(Raw, e, 0) = M(Raw, old, 0) & ~(ASKED | MOVED | INSIDE);
  if (n) memcpy(P(e, 8), P(old, 8), (size_t)n * w);
  LEN(e) = CAP(a) = (porf_gc_alloc_size(e, size) - 8) / w;
  ELS(a) = e;
  WB(a, 12);
  arr_clear(a, kind, to, CAP(a));
}
static NOINLINE void arr_gaps(u32 a, u32 kind, u32 from, u32 to) {
  const u32 e = ELS(a);
  if (kind == EL8) for (u32 i = from; i < to; i++) M(Raw8, e, 8 + i * 8) = UNDEF_N;
    else if (kind == EL1) memset(P(e, 8 + from), 3, to - from);
  M(Raw, e, 0) = (M(Raw, e, 0) & ~INTS) | GAPS;
}
${shifts ? 'static int arr_back(u32 a, u32 kind, i64 at);\n' : ''}static PORF_SELDOM void arr_grow(u32 a, u32 kind, i64 at) {
  if (UNLIKELY(at < 0 || at > ${MAX_LENGTH})) BAD_LENGTH();
  const u32 n = LEN(a), i = (u32)at;
  if (i >= CAP(a)${shifts ? ' && !arr_back(a, kind, i)' : ''}) arr_more(a, kind, n, i + 1 + (i >> 1) + (i ? 16 : 4));
  if (i != n) arr_gaps(a, kind, n, i);
  LEN(a) = i + 1;
}
// arrays often get filled out of order, so it is worth looking again
static NOINLINE u32 arr_ints_slow(u32 e, u32 n) {
  const u32 h = M(Raw, e, 0);
  u32 k = ((h & ASKED) >> 18) + 1;
  if (k == 4096) k = 2049;
  M(Raw, e, 0) = (h & ~ASKED) | k << 18;
  if (k & (k - 1)) return 0;
  for (u32 i = 0; i < n; i++) if (!ISI(M(Raw8, e, 8 + i * 8))) return 0;
  M(Raw, e, 0) |= INTS;
  return n;
}
static inline __attribute__((always_inline)) u32 arr_ints(u32 e, u32 n) { return LIKELY(ELKIND(e) & INTS) ? n : arr_ints_slow(e, n); }
static void arr_setlen(u32 a, u32 kind, double d) {
  const u32 n = LEN(a), m = (u32)d;
  if ((double)m != d) BAD_LENGTH();
  if (m > n) { arr_grow(a, kind, m - 1); arr_gaps(a, kind, m - 1, m); return; }
  arr_clear(a, kind, m, n);
  LEN(a) = m;
}
static u32 arr_room(u32 cid, u32 size, u32 kind, i64 n) {
  if (UNLIKELY((u64)n > ${MAX_LENGTH})) BAD_LENGTH();
  const u32 a = arr_new(cid, size, kind, (u32)n, n ? ((u32)n + 1) & ~1u : 4);
  if (n) arr_gaps(a, kind, 0, (u32)n);
  return a;
}
static NOINLINE u32 arr_sized(u32 cid, u32 size, u32 kind, double n) { return arr_room(cid, size, kind, n >= 0 && n < 4294967296.0 && n == (double)(i64)n ? (i64)n : -1); }
static u32 arr_slice(u32 a, u32 cid, u32 size, u32 kind, double from, double to) {
  const double n = LEN(a);
  from = from != from ? 0 : trunc(from); to = to != to ? 0 : trunc(to);
  if (from < 0) from = from + n < 0 ? 0 : from + n;
  if (to < 0) to += n;
  if (to > n) to = n;
  const u32 m = to > from ? (u32)(to - from) : 0, w = EL_SIZE(kind);
  const u32 r = arr_new(cid, size, kind, m, m), e = ELS(r);
  memcpy(P(e, 8), P(ELS(a), 8 + (u32)from * w), (size_t)m * w);
  if (m) M(Raw, e, 0) = (M(Raw, ELS(a), 0) & ~(ASKED | MOVED | INSIDE)) | (M(Raw, e, 0) & INSIDE);
  return r;
}
${shifts ? `static NOINLINE void arr_front(u32 a, u32 kind) {
  const u32 w = EL_SIZE(kind);
#if PORF_GC_ENABLED
  if (ELS(a) < porf_heap_base || M(Raw, ELS(a), 0) & INSIDE) arr_more(a, kind, LEN(a), LEN(a));
  // the collector looks at all from there on
  const u32 cap = CAP(a);
  CAP(a) = (porf_gc_block_size((i32)ELS(a)) - 8) / w;
  arr_clear(a, kind, cap, CAP(a));
#endif
  const u32 e = ELS(a);
  LEN(e) = w | MOVED;
  M(Raw8, e, w) = (u64)e << 32 | M(Raw, e, 0) | MOVED;
}
static inline __attribute__((always_inline)) void arr_shift(u32 a, u32 kind) {
  const u32 w = EL_SIZE(kind), e = ELS(a);
  // there is no room for a start between bytes
  if (kind == EL1) { const u32 n = --LEN(a); memmove(P(e, 8), P(e, 9), n); return; }
  const u64 h = M(Raw8, e, 0);
  if (LIKELY((u32)h & MOVED)) {
    const u32 b = h >> 32;
    LEN(b) = (e + w - b) | MOVED;
    M(Raw8, e, w) = h;
  } else arr_front(a, kind);
  ELS(a) += w; CAP_ALONE(a)--; LEN(a)--;
}
// to the start of the block again when as much as half of them is free there
static int arr_back(u32 a, u32 kind, i64 at) {
  const u32 e = ELS(a), h = M(Raw, e, 0), n = LEN(a), w = EL_SIZE(kind);
  if (!(h & MOVED)) return 0;
  const u32 b = LEN(e), gone = (e - b) / w, cap = CAP(a) + gone;
  if (at >= cap || gone < n / 2) return 0;
  memmove(P(b, 8), P(e, 8), (size_t)n * w);
  M(Raw, b, 0) = h & ~MOVED; LEN(b) = cap;
  CAP(a) = cap; ELS(a) = b;
  arr_clear(a, kind, n, cap);
  if (kind == ELREF || kind == ELBOX) WBS(a, b, 0, 8 + n * w);
  return 1;
}
` : ''}// the places where a text or an expression was found: start and end of each, then those of its groups
static i32 *str_spots;
static u32 str_spot_room;
static NOINLINE void str_spots_more(u32 n) {
  if (n > 1u << 28) BAD_LENGTH();
  str_spot_room = n < 1024 ? 2048 : n * 2;
  str_spots = realloc(str_spots, (size_t)str_spot_room * 4);
  if (!str_spots) BAD_LENGTH();
}
// those of the text t, at most this many
static inline __attribute__((always_inline)) u32 str_finds_in(u64 s, u64 t, u32 from, u32 most, int wide) {
  const u32 n = SLEN(s), m = SLEN(t), c = str_unit(t, 0), d = m > 1 ? str_unit(t, 1) : 0, step = wide ? 4 : BYTES;
  u32 k = 0;
  if (!wide && (c | d) > 255) return 0;
  for (u32 i = from, none = 0; i < n; i += step) {
    const u8 *p = SCHARS(s) + ((size_t)i << wide);
    u64 x = wide ? unit_marks(p, c, 1) : byte_marks(p, c) & FIRSTS;
    if (m > 1) x &= wide ? unit_marks(p + 2, d, 1) : byte_marks(p + 1, d);
    if (x) none = 0; else if (++none == 4) i = str_skip(s, i, SLEN(s), c) - step;
    for (; x; x &= x - 1) {
      const u32 at = i + (u32)__builtin_ctzll(x) / (64 / step);
      if (at >= n) return k;
      if (m > 1 && (at < from || !str_has(s, t, at))) continue;
      if (k * 2 + 2 > str_spot_room) str_spots_more(k * 2 + 2);
      str_spots[k * 2] = at; str_spots[k * 2 + 1] = at + m;
      if (++k == most) return k;
      if (at - from > 32) none = 3; // the next one is probably far away as well
      from = at + m;
    }
  }
  return k;
}
// the bits of at are places, counted from i. four are written at once: guessing how many there are would take longer
static inline __attribute__((always_inline)) u32 str_finds_put(u32 k, u32 i, u64 at, u32 m) {
  if (!at) return k;
  if (k * 2 + 128 > str_spot_room) str_spots_more(k * 2 + 128);
  i32 *p = str_spots + k * 2;
  k += (u32)__builtin_popcountll(at);
  for (; at; p += 8) for (u32 j = 0; j < 8; j += 2, at &= at - 1) {
    const u64 place = (i + (u32)__builtin_ctzll(at)) * 0x100000001ull + ((u64)m << 32);
    memcpy(p + j, &place, 8);
  }
  return k;
}
// all of one character, or of two that differ
static inline __attribute__((always_inline)) u32 str_finds_each(u64 s, u32 c, u32 d, u32 m, u32 from, int wide) {
  const u32 n = SLEN(s) - m + 1;
  u32 k = 0;
  for (u32 i = from; i < n; i += 64) {
    const u8 *const x = SCHARS(s) + ((size_t)i << wide);
    u64 at = far_marks(x, c, wide);
    if (m == 2) at &= far_marks(x + 1 + wide, d, wide);
    if (n - i < 64) at &= (1ull << (n - i)) - 1;
    k = str_finds_put(k, i, at, m);
  }
  return k;
}
static NOINLINE u32 str_finds_all(u64 s, u32 c, u32 d, u32 m, u32 from) { return SWIDE(s) ? str_finds_each(s, c, d, m, from, 1) : str_finds_each(s, c, d, m, from, 0); }
static NOINLINE u32 str_finds_far(u64 s, u64 t, u32 from, u32 most) {
  const u32 m = SLEN(t);
  if (m) return SWIDE(s) ? str_finds_in(s, t, from, most, 1) : str_finds_in(s, t, from, most, 0);
  if (from > SLEN(s)) return 0;
  const u32 k = SLEN(s) - from < most ? SLEN(s) - from + 1 : most;
  if (k * 2 > str_spot_room) str_spots_more(k * 2);
  for (u32 i = 0; i < k; i++) str_spots[i * 2] = str_spots[i * 2 + 1] = from + i;
  return k;
}
static u32 str_finds(u64 s, u64 t, u32 from, u32 most) {
  const u32 m = SLEN(t);
  if (most == -1 && m - 1 < 2 && SLEN(s) >= m) {
    const u32 c = str_unit(t, 0), d = str_unit(t, m - 1);
    if ((m == 1 || c != d) && (SWIDE(s) || (c | d) < 256)) return str_finds_all(s, c, d, m, from);
  }
  return str_finds_far(s, t, from, most);
}
static int str_has_unit(u64 s, u32 c) { return str_index_unit(s, c, 0) >= 0; }
static inline __attribute__((always_inline)) u8 *put_part(u8 *out, u64 s, u32 from, u32 to, u32 wide, const u8 *last) {
  const u32 l = (to - from) << wide;
  if ((u32)SWIDE(s) != wide) {
    for (; from < to; from++, out += 2) *(u16*)out = SCHARS(s)[from];
    return out;
  }
  const u8 *x = SCHARS(s) + ((size_t)from << wide);
  if (l <= 16 && out <= last) memcpy(out, x, 16); else porf_copy(out, x, l);
  return out + l;
}
// the same bytes at each place: 16 at once of them and of what is between two places when that is enough
static inline __attribute__((always_inline)) u8 *put_between(u8 *out, u64 s, const u8 *y, u32 size, const i32 *p, const i32 *end, u32 wide, const u8 *last) {
  const u8 *const x = SCHARS(s);
  for (u32 at = 0; p < end; p += 2) {
    const u32 l = ((u32)p[0] - at) << wide;
    const u8 *const from = x + ((size_t)at << wide);
    if (LIKELY(l <= 16 && size <= 16 && out + l <= last)) {
      memcpy(out, from, 16);
      memcpy(out + l, y, 16);
    } else {
      porf_copy(out, from, l);
      porf_copy(out + l, y, size);
    }
    out += l + size;
    at = (u32)p[1];
  }
  return out;
}
// s with the text to at each of these places. each: the numbers of a place, more than 2 when to refers to groups. refers: there is a $ in it
static NOINLINE u64 str_fill(u64 s, u64 to, u32 count, u32 each, int refers) {
  const u32 n = SLEN(s), tn = SLEN(to), wide = SWIDE(s) | SWIDE(to), used = count * each;
  // the new text in parts: 0 and which characters of it, or 1 and what of s, -1 is its start or its end, else the number in the place
  u32 np = 0, k = 0;
#define PART(kind, from, to) do { \\
    if (used + np * 3 + 3 > str_spot_room) str_spots_more(used + np * 3 + 3); \\
    i32 *part = str_spots + used + np++ * 3; \\
    part[0] = (kind); part[1] = (from); part[2] = (to); \\
  } while (0)
  if (refers) {
    for (u32 i = 0; i + 1 < tn; i++) {
      if (str_unit(to, i) != '$') continue;
      const u32 c = str_unit(to, i + 1), d = c - '0', e = i + 2 < tn ? str_unit(to, i + 2) - '0' : 10;
      i32 x, y, l = 2;
      if (c == '$') { PART(0, k, i + 1); k = i + 2; i++; continue; }
      if (c == '&') { x = 0; y = 1; }
        else if (c == '\`') { x = -1; y = 0; }
        else if (c == '\\'') { x = 1; y = -1; }
        else if (d < 10 && e < 10 && d + e && (d * 10 + e) * 2 < each) { x = (d * 10 + e) * 2; y = x + 1; l = 3; }
        else if (d - 1 < 9 && d * 2 < each) { x = d * 2; y = x + 1; }
        else continue;
      if (i > k) PART(0, k, i);
      PART(1, x, y);
      k = i + l; i = k - 1;
    }
    PART(0, k, tn);
  }
#undef PART
  const i32 *parts = str_spots + used, *end = parts + np * 3;
#define FROM (!part[0] ? part[1] : part[1] < 0 ? 0 : p[part[1]])
#define TO (!part[0] ? part[2] : part[2] < 0 ? (i32)n : p[part[2]])
  u64 total = n + (np ? 0 : (u64)count * tn);
  for (const i32 *p = str_spots; p < parts; p += each) {
    total -= p[1] - p[0];
    for (const i32 *part = parts; part < end; part += 3) total += TO - FROM;
  }
  if (total > 0x1FFFFFE8) BAD_TEXT();
  if (!total) return EMPTY_B;
  const u32 r = str_new((u32)total, wide);
  u8 *out = MEM + r + 4;
  const u8 *last = MEM + r + ((4 + (total << wide) + 15) & ~15ull) - 16;
  u32 at = 0;
  u16 few[8];
  const int widen = SWIDE(s) && !SWIDE(to) && tn <= 8;
  if (widen) for (u32 i = 0; i < tn; i++) few[i] = SCHARS(to)[i];
  if (!np && (widen || SWIDE(s) == SWIDE(to))) {
    const u8 *const y = widen ? (const u8*)few : SCHARS(to);
    out = wide ? put_between(out, s, y, tn * 2, str_spots, parts, 1, last) : put_between(out, s, y, tn, str_spots, parts, 0, last);
    at = (u32)parts[-1];
  } else for (const i32 *p = str_spots; p < parts; p += each) {
    out = put_part(out, s, at, p[0], wide, last);
    if (!np) out = put_part(out, to, 0, tn, wide, last);
    for (const i32 *part = parts; part < end; part += 3) if (FROM != TO) out = put_part(out, part[0] ? s : to, FROM, TO, wide, last);
    at = p[1];
  }
#undef FROM
#undef TO
  put_part(out, s, at, n, wide, last);
  return STR_B(r, wide);
}
static u64 str_replace(u64 s, u64 from, u64 to, int all) {
  const int at = str_index(s, from, 0);
  if (at < 0) return s;
  const u32 n = SLEN(s), wide = SWIDE(s);
  if (!all || SLEN(from) != 1 || SLEN(to) != 1 || (!wide && str_unit(to, 0) > 255)) return str_fill(s, to, str_finds(s, from, at, all ? -1 : 1), 2, str_has_unit(to, '$'));
  // one unit in place of another. the length in front of the characters goes through as well
  const u32 c = str_unit(from, 0), d = str_unit(to, 0), r = str_new(n, wide);
  for (u32 i = 0; i < 4 + (n << wide); i += 16) {
    if (wide) {
      u16 x[8];
      memcpy(x, SCHARS(s) - 4 + i, 16);
      for (u32 k = 0; k < 8; k++) x[k] = x[k] == c ? d : x[k];
      memcpy(MEM + r + i, x, 16);
    } else {
      u8 x[16];
      memcpy(x, SCHARS(s) - 4 + i, 16);
      for (u32 k = 0; k < 16; k++) x[k] = x[k] == c ? d : x[k];
      memcpy(MEM + r + i, x, 16);
    }
  }
  SLEN(r) = n;
  return STR_B(r, wide);
}
// the parts of a text on their way into an array: out is the next element, those before done have their cards. most parts
// fit into 16 bytes, and the window with such blocks is held meanwhile: nothing else may take one
struct cuts { u32 next, end; u8 *kind; u64 *out, *done; };
static inline __attribute__((always_inline)) void cuts_from(struct cuts *w, u64 *out) {
#if PORF_GC_ENABLED
  w->next = porf_gc_active->cur; w->end = porf_gc_active->end;
  w->kind = &porf_gc_kinds[w->next >> 4];
#else
  w->next = w->end = 0;
#endif
  w->out = w->done = out;
}
static inline __attribute__((always_inline)) void cuts_end(struct cuts *w, u32 a) {
#if PORF_GC_ENABLED
  porf_gc_active->cur = w->next;
#endif
  WBS(a, 0, (u8*)w->done - MEM, (u8*)w->out - (u8*)w->done);
}
// the one from the allocator. the collector can come and looks at all there is room for, which isn't written yet in the
// small ones
static PORF_SELDOM void cut_far(u32 a, u64 *out, u64 *done, u64 s, u32 from, u32 to) {
  const u32 e = ELS(a);
  if (M(Raw, e, 0) & INSIDE && done == (u64*)P(e, 8)) for (u64 *p = out; p < done + CAP(a); p++) *p = JV_UNDEFINED_BITS;
  *out = str_sub(s, from, to);
}
static inline __attribute__((always_inline)) void cut_put(struct cuts *w, u32 a, u64 s, u32 from, u32 to, int wide) {
  const u32 n = to - from;
  // 4 bytes before its characters
  const u8 *const x = SCHARS(s) - 4 + ((size_t)from << wide);
  u32 p;
  if (LIKELY(n - 2 < (wide ? 5 : 11)) || (wide && n == 1 && *(const u16*)(x + 4) > 255)) {
    p = w->next;
    if (UNLIKELY(p >= w->end)) goto far;
#if PORF_GC_ENABLED
    w->next = p + 16;
    *w->kind++ = wide ? ${TYPES.string} : ${TYPES.bytestring};
#endif
    memcpy(MEM + p, x, 16);
    *(u32*)(MEM + p) = n;
  } else if (n < 2) {
    *w->out++ = n ? STR_B(porf_char_str(wide ? *(const u16*)(x + 4) : x[4]), 0) : EMPTY_B;
    return;
  } else if (LIKELY(n <= (wide ? 126 : 252))) {
    if (UNLIKELY(!(p = part_left(x, n, wide)))) goto far;
  } else if (UNLIKELY(!(p = part_large(x, n, wide)))) goto far;
  *w->out++ = STR_B(p, wide);
  return;
far:
  cuts_end(w, a);
  cut_far(a, w->out, w->done, s, from, to);
  cuts_from(w, w->out);
  w->out++;
}
// parts of s as the elements of a new array: from there to p[0], from p[1] to p[2] and so on
static inline __attribute__((always_inline)) void str_parts_in(u32 a, u64 s, u32 count, u32 from, const i32 *p, int wide) {
  struct cuts w;
  cuts_from(&w, (u64*)P(ELS(a), 8));
  for (const i32 *const end = p + (size_t)count * 2; p != end; p += 2) {
    cut_put(&w, a, s, from, (u32)p[0], wide);
    from = (u32)p[1];
  }
  cuts_end(&w, a);
  LEN(a) = count;
}
static NOINLINE void str_parts(u32 a, u64 s, u32 count, u32 from, const i32 *p) {
  if (count == 1) { M(Raw8, ELS(a), 8) = str_sub(s, from, (u32)p[0]); WBA(a, ELS(a), 8); LEN(a) = 1; }
  else if (SWIDE(s)) str_parts_in(a, s, count, from, p, 1);
  else str_parts_in(a, s, count, from, p, 0);
}
static NOINLINE u32 str_alone(u64 s, u32 cid, u32 size) {
  const u32 a = arr_new(cid, size, ELBOX, 1, 1);
  M(Raw8, ELS(a), 8) = s; WBA(a, ELS(a), 8);
  return a;
}
// one for the parts of a text. the elements of a small one are written before anything else is allocated
static inline __attribute__((always_inline)) u32 cuts_array(u32 cid, u32 size, u32 count) {
  const u32 cap = count | 1, bytes = 24 + cap * 8;
  if (size != 16 || bytes > 256) return arr_new(cid, size, ELBOX, count, cap);
  u32 a = alloc_left(bytes, ${TYPES.__porffor_typed});
  if (UNLIKELY(!a)) a = ALLOC_MORE(bytes);
  const u32 e = a + 16;
  SETCID(a, cid); LEN(a) = count; CAP(a) = cap; ELS(a) = e;
  M(Raw, e, 0) = ELS_TAG | INSIDE | ELBOX; LEN(e) = cap;
  M(Raw8, e, cap * 8) = JV_UNDEFINED_BITS;
  return a;
}
static NOINLINE u32 str_split_chars(u64 s, u32 cid, u32 size) {
  const u32 n = SLEN(s), a = cuts_array(cid, size, n);
  u64 *const out = (u64*)P(ELS(a), 8);
  if (!SWIDE(s)) for (u32 k = 0; k < n; k++) out[k] = STR_B(porf_char_str(SCHARS(s)[k]), 0);
  else {
    struct cuts w;
    cuts_from(&w, out);
    for (u32 k = 0; k < n; k++) cut_put(&w, a, s, k, k + 1, 1);
    cuts_end(&w, a);
  }
  return a;
}
// those of the marks of 64 units from i on where all of sep is. they don't overlap: the next one begins at next or later
static NOINLINE u64 cuts_kept(u64 s, u64 sep, u64 marks, u32 i, u32 *next) {
  u64 kept = 0;
  for (; marks; marks &= marks - 1) {
    const u32 at = i + (u32)__builtin_ctzll(marks);
    if (at < *next || !str_has(s, sep, at)) continue;
    *next = at + SLEN(sep);
    kept |= marks & -marks;
  }
  return kept;
}
// s cut where the m units of sep are, which begin with c and d. without sep they are all of it, and not the same
static inline __attribute__((always_inline)) u32 str_split_in(u64 s, u64 sep, u32 c, u32 d, u32 m, u32 cid, u32 size, int wide) {
  const u32 n = SLEN(s), blocks = (n >> 6) + 1;
  if (blocks * 2 > str_spot_room) str_spots_more(blocks * 2);
  u64 *const marks = (u64*)str_spots;
  u32 count = 0, next = 0;
  for (u32 b = 0; b < blocks; b++) {
    const u32 i = b * 64, left = n - i;
    const u8 *const x = SCHARS(s) + ((size_t)i << wide);
    u64 at = far_marks(x, c, wide);
    if (m > 1) at &= far_marks(x + 1 + wide, d, wide);
    if (left < 64) at &= (1ull << left) - 1;
    // the last unit isn't the first one of two
    if (m > 1 && left - 1 < 64) at &= ~(1ull << (left - 1));
    if (UNLIKELY(sep && at)) at = cuts_kept(s, sep, at, i, &next);
    // so the end is one more place
    if (left < 64) at |= 1ull << left;
    marks[b] = at;
    count += (u32)__builtin_popcountll(at);
  }
  if (count == 1) return str_alone(s, cid, size);
  const u32 a = cuts_array(cid, size, count);
  struct cuts w;
  cuts_from(&w, (u64*)P(ELS(a), 8));
  for (u32 b = 0, from = 0; b < blocks; b++) for (u64 at = marks[b]; at; at &= at - 1) {
    const u32 to = b * 64 + (u32)__builtin_ctzll(at);
    cut_put(&w, a, s, from, to, wide);
    from = to + m;
  }
  cuts_end(&w, a);
  return a;
}
static NOINLINE u32 str_split_far(u64 s, u64 sep, u32 c, u32 d, u32 m, u32 cid, u32 size) {
  if (SWIDE(s)) return str_split_in(s, sep, c, d, m, cid, size, 1);
  return (c | d) > 255 ? str_alone(s, cid, size) : str_split_in(s, sep, c, d, m, cid, size, 0);
}
// s cut at each c, with m = 2 at each that d follows, which is another one. most are lines and words: less than 64
// characters, and one look finds all places
static NOINLINE u32 str_split_at(u64 s, u32 c, u32 d, u32 m, u32 cid, u32 size) {
  const u32 n = SLEN(s);
  if (UNLIKELY(n > 63 || SWIDE(s) || (c | d) > 255 || size != 16)) return str_split_far(s, 0, c, d, m, cid, size);
  u64 at = far_marks(SCHARS(s), c, 0);
  if (m > 1) at &= far_marks(SCHARS(s) + 1, d, 0);
  at = (at & ((1ull << n) - 1) >> (m - 1)) | 1ull << n;
  const u32 count = (u32)__builtin_popcountll(at);
  if (UNLIKELY(count == 1)) return str_alone(s, cid, size);
  if (UNLIKELY(count > 29)) return str_split_far(s, 0, c, d, m, cid, size);
  const u32 a = cuts_array(cid, size, count);
  struct cuts w;
  cuts_from(&w, (u64*)P(a, 24));
  for (u32 from = 0; at; at &= at - 1) {
    const u32 to = (u32)__builtin_ctzll(at);
    cut_put(&w, a, s, from, to, 0);
    from = to + m;
  }
  cuts_end(&w, a);
  return a;
}
static NOINLINE u32 str_split(u64 s, u64 sep, u32 cid, u32 size) {
  const u32 m = SLEN(sep);
  if (!m) return str_split_chars(s, cid, size);
  const u32 c = str_unit(sep, 0), d = str_unit(sep, m > 1);
  return m == 1 || (m == 2 && c != d) ? str_split_at(s, c, d, m, cid, size) : str_split_far(s, sep, c, d, m, cid, size);
}

// arm64 has just these
#if defined(__aarch64__) && !defined(__TINYC__)
#define MOST(op, c) if (!__builtin_constant_p(a) || !__builtin_constant_p(b)) { __asm__(op " %d0, %d0, %d1" : "+w"(a) : "w"(b)); return a; } return c;
#else
#define MOST(op, c) return c;
#endif
static inline __attribute__((always_inline)) double js_max(double a, double b) { MOST("fmax", a != a || b != b ? NAN : a > b || (a == b && !signbit(a)) ? a : b) }
static inline __attribute__((always_inline)) double js_min(double a, double b) { MOST("fmin", a != a || b != b ? NAN : a < b || (a == b && signbit(a)) ? a : b) }
static inline __attribute__((always_inline)) double js_mod(double a, double b) { return porf_mod(a, b); }
static double js_power(double x, double y) {
  if (y != y) return NAN;
  if (y == 0) return 1;
  if ((x == 1 || x == -1) && (y == INFINITY || y == -INFINITY)) return NAN;
  return pow(x, y);
}
static inline __attribute__((always_inline)) double js_pow(double x, double y) { return y == 2 ? x * x : js_power(x, y); }
static inline __attribute__((always_inline)) double js_sqrt(double x) {
#if defined(__SSE2__) && !defined(__TINYC__)
  return _mm_cvtsd_f64(_mm_sqrt_sd(_mm_setzero_pd(), _mm_set_sd(x)));
#else
  return sqrt(x);
#endif
}
static inline __attribute__((always_inline)) double floor_f64(double x) { return floor(x); }
static inline __attribute__((always_inline)) double ceil_f64(double x) { return ceil(x); }
static inline __attribute__((always_inline)) double trunc_f64(double x) { return trunc(x); }
static inline __attribute__((always_inline)) double round_f64(double x) { const double t = floor(x); return copysign(x - t >= 0.5 ? t + 1 : t, x); }
// for what fits
#if (defined(__aarch64__) || defined(__SSE4_1__)) && !defined(__TINYC__)
#define ROUNDERS(N, T) \\
static inline __attribute__((always_inline)) T floor_##N(double x) { return (T)floor(x); } \\
static inline __attribute__((always_inline)) T ceil_##N(double x) { return (T)ceil(x); } \\
static inline __attribute__((always_inline)) T trunc_##N(double x) { return (T)x; } \\
static inline __attribute__((always_inline)) T round_##N(double x) { return (T)round_f64(x); }
#else
#define ROUNDERS(N, T) \\
static inline __attribute__((always_inline)) T floor_##N(double x) { T t = (T)x; return t - ((double)t > x); } \\
static inline __attribute__((always_inline)) T ceil_##N(double x) { T t = (T)x; return t + ((double)t < x); } \\
static inline __attribute__((always_inline)) T trunc_##N(double x) { return (T)x; } \\
static inline __attribute__((always_inline)) T round_##N(double x) { return floor_##N(x + 0.5) - ((double)floor_##N(x + 0.5) - 0.5 > x); }
#endif
ROUNDERS(i32, int)
ROUNDERS(i64, i64)
#undef ROUNDERS
`;
