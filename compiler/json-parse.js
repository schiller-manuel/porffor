// JSON.parse in c. values wait on a stack until the object or array they are in ends and is made in one go. what stands
// between two values of an object is compared with what stood there in the last one, so known keys aren't looked at
import { TYPES } from './types.js';

// what it calls, and with a reviver
export const JSON_PARSE_CALLS = [ '__Porffor_object_define', '__Porffor_object_hash', '__Porffor_object_shapeTransition', '__Porffor_object_shapeDescriptors' ];
export const JSON_REVIVE_CALLS = [ '__Porffor_object_shapeKind', '__Porffor_object_get', '__Object_keys', '__Porffor_json_put', '__Porffor_json_reviveProxy' ];

const bytes = f => Array.from({ length: 256 }, (_, i) => f(String.fromCharCode(i))).join(',');
const hex = c => /[0-9a-fA-F]/.test(c) ? parseInt(c, 16) : -1;
const ESCAPES = { '"': 34, '\\': 92, '/': 47, b: 8, f: 12, n: 10, r: 13, t: 9 };
const box = type => `${0xFFF8n << 48n | BigInt(type) << 43n}ull`;
const word = s => [ ...s ].reduceRight((x, c) => x * 256 + c.charCodeAt(0), 0);

// reads a value of an object (its type into t, itself into v) or an array (boxed into v)
const VALUE = (array, sources) => {
  const put = (type, x) => array ? `*v++ = ${box(type)} | (u64)(${x});` : `*t++ = ${type}; *v++ = porf_f64_to_bits((f64)(${x}));`;
  const putText = array ? '*v++ = x;' : '*t++ = (u8)(x >> 43); *v++ = porf_f64_to_bits((f64)(u32)x);';
  const next = array ? 'goto elements;' : 'goto members;';
  if (sources) return `{
    in = ${array ? 1 : 0};
    if (*p == '{') goto object;
    if (*p == '[') goto array;
    const u8* const s = parse_space(p);
    if (s == p) {
      x = parse_source(p, v);
      p = parse.p;
      ${putText}
      ${next}
    }
    p = s;
  }`;
  return `{
    u32 c = *p;
    if (c == '"') {
      const u8* const s = p + 1;
      const u32 n = parse_plain(s);
      if (__builtin_expect(s[n] == '"', 1)) {
        p = s + n + 1;
        o = n > 1 ? parse_short(s, n, v) : n ? porf_char_str(*s) : 0;
        ${put(TYPES.bytestring, 'o')}
        ${next}
      }
      x = parse_long(s, v);
      if (!x) return 0;
      p = parse.p;
      ${putText}
      ${next}
    }
    if (c - '0' < 10 || c == '-') {${array ? `
      number:;` : ''}
      // the sign counts as one of the digits
      const u32 minus = c == '-';
      memcpy(&x, p, 8);
      const u32 n = parse_count(x, 0x8080808080808000ull);
      ${array ? `// the next number waits for this, so it goes on with a quicker guess: what ends a number mostly has no 16 in it
      u64 end = ~x & 0x1010101010101000ull;
      end = end ? (u32)__builtin_ctzll(end) >> 3 : 8;
      PARSE_GUESS(end, n);
      const u8* e = p + end;` : 'const u8* e = p + n;'}
      f64 d;
      x = parse_value(x & ~(u64)(minus * 255) | minus * '0', n);
      if (__builtin_expect(x < parse_least[minus * 8 + n], 0)) goto ${array ? 'element' : 'member'}_far;
      if (*e == '.') {
        u64 y;
        u32 k = parse_digits(++e, &y);
        x = x * parse_tens[k] + y;
        if (k == 8) {
          const u32 more = parse_digits(e + 8, &y);
          if (more == 8 || n + 8 + more > 19) goto ${array ? 'element' : 'member'}_far;
          x = x * parse_tens[more] + y;
          k += more;
        }
        e += k;
        if (__builtin_expect(!k || (*e | 32) == 'e', 0)) goto ${array ? 'element' : 'member'}_far;
        d = __builtin_expect(x >> 53 == 0, 1) ? (f64)(i64)x / parse_powers[k] : parse_float(x, -(i32)k);
      } else {
        if (__builtin_expect((*e | 32) == 'e', 0)) goto ${array ? 'element' : 'member'}_far;
        d = (f64)(i64)x;
      }
      p = e;
      x = porf_f64_to_bits(d) ^ (u64)minus << 63;
      ${array ? `*v++ = x ? x : JV_ZERO_BITS;
      if (*p != ',' || v >= parse.limit) goto elements;
      PARSE_NEXT();
      c = *p;
      if (c - '0' < 10 || c == '-') goto number;
      goto element;` : `*t++ = ${TYPES.number}; *v++ = x;
      goto members;`}
      ${array ? 'element' : 'member'}_far:
      d = parse_number(p);
      if (!parse.p) return 0;
      p = parse.p;
      x = porf_f64_to_bits(d);
      ${array ? `*v++ = x ? x : JV_ZERO_BITS;` : `*t++ = ${TYPES.number}; *v++ = x;`}
      ${next}
    }
    in = ${array ? 1 : 0};
    if (c == '{') goto object;
    if (c == '[') goto array;
    u32 w;
    memcpy(&w, p, 4);
    if (w == ${word('true')}u) { p += 4; ${put(TYPES.boolean, 1)} ${next} }
    if (w == ${word('null')}u) { p += 4; ${put(TYPES.object, 0)} ${next} }
    if (w == ${word('fals')}u && p[4] == 'e') { p += 5; ${put(TYPES.boolean, 0)} ${next} }
    const u8* const s = parse_space(p);
    if (s == p) return 0;
    p = s;
  }`;
};

// goes over a value from its brace or bracket on, 0 if it isn't valid. sources: with the text of everything else in it
const NESTED = sources => `static PORF_NOINLINE u64 ${sources ? 'parse_sources' : 'parse_nested'}(const u8* p) {
  u64 *v = parse.base, *from = v, x, in = 0;
  u8* t = (u8*)v;
  parse_key* k = &parse_root;
  u64 gap = 1; // from the last comma of an array to the value after it
  u32 o;
  if (*p == '[') goto array;
object:
  PARSE_ROOM();
  // where to go on after it: the key, whether it is in an array, and where the values of that begin
  v[0] = (u64)(uintptr_t)k | in;
  v[1] = (u64)(from - parse.base);
  t = (u8*)(v + 2);
  v += 10;
  from = v;
  if (parse_same(p, k->inner[0])) {
    k = k->inner[0];
    p += k->glue_n;
    goto member;
  }
find:
  k = parse_find(p, k, from, v);
  if (!k) return 0;
  p = parse.p;
  v = parse.v;
  t = (u8*)(from - 8) + (v - from);
  if (k == &parse_none) goto object_end;
member:
  for (;;) ${VALUE(false, sources)}
members:
  if (__builtin_expect(*p == ',', 1)) {
    if (parse_same(p, k->next[0])) {
      k = k->next[0];
      p += k->glue_n;
      goto member;
    }
    goto find;
  }
  if (*p != '}') {
    const u8* const s = parse_space(p);
    if (s == p) return 0;
    p = s;
    goto members;
  }
  p++;
object_end:
  if (k->shape) o = parse_object(from, (u32)(v - from), k->head, v);
  else {
    parse_add(from, v);
    o = (u32)from[-2];
  }
  v = from - 10;
  k = (parse_key*)(uintptr_t)(v[0] & ~1ull);
  from = parse.base + v[1];
  if (v[0] & 1) {
    *v++ = ${box(TYPES.object)} | o;
    goto elements;
  }
  parse.p = p;
  if (k == &parse_root) return ${box(TYPES.object)} | o;
  t = (u8*)(from - 8) + (v - from);
  *t++ = ${TYPES.object};
  *v++ = porf_f64_to_bits((f64)o);
  goto members;

array:
  PARSE_ROOM();
  v[0] = (u64)(uintptr_t)k | in;
  v[1] = (u64)(from - parse.base);
  v += 2;
  from = v;
  p = parse_space(p + 1);
  if (*p == ']') goto array_end;
element:
  for (;;) ${VALUE(true, sources)}
elements:
  if (__builtin_expect(*p == ',', 1)) {
    PARSE_ROOM();
    PARSE_NEXT();
    goto element;
  }
  if (*p != ']') {
    const u8* const s = parse_space(p);
    if (s == p) return 0;
    p = s;
    goto elements;
  }
array_end:
  p++;
  o = parse_array(from, (u32)(v - from), v);
  v = from - 2;
  k = (parse_key*)(uintptr_t)(v[0] & ~1ull);
  from = parse.base + v[1];
  if (v[0] & 1) {
    *v++ = ${box(TYPES.array)} | o;
    goto elements;
  }
  parse.p = p;
  if (k == &parse_root) return ${box(TYPES.array)} | o;
  t = (u8*)(from - 8) + (v - from);
  *t++ = ${TYPES.array};
  *v++ = porf_f64_to_bits((f64)o);
  goto members;
}`;

// calls a function for every value in what was parsed, the innermost first
const REVIVE = (call, split) => `
PORF_CC i32 ${call('__Porffor_object_shapeKind')}(i32);
PORF_CC jsval ${call('__Porffor_object_get')}(jsval, jsval);
PORF_CC jsval ${call('__Object_keys')}(jsval);
PORF_CC jsval ${call('__Porffor_json_put')}(jsval, jsval, jsval);
PORF_CC jsval ${call('__Porffor_json_reviveProxy')}(jsval, jsval);
${split ? '' : 'static inline '}PORF_CC jsval porf_call2(jsval, jsval, jsval, jsval);
static PORF_NOINLINE void revive_inside(jsval of, jsval fn);
#define REVIVE_INSIDE(v) if (v.type >= ${TYPES.function} && (v.type & 127) != ${TYPES.string & 127} && (v.type != ${TYPES.object} || v.val != 0)) revive_inside(v, fn);
#define REVIVE_OTHER(v, r) (v.type != r.type || porf_f64_to_bits(v.val) != porf_f64_to_bits(r.val))
static jsval porf_json_revive(jsval of, jsval name, jsval v, jsval fn) {
  REVIVE_INSIDE(v)
  return porf_call2(fn, of, name, v);
}
static inline jsval revive_index(u32 i) {
  if (i < 10) return porf_box((f64)porf_char_str('0' + i), ${TYPES.bytestring});
  const u32 n = porf_digits(i), s = porf_alloc(4 + n, ${TYPES.bytestring});
  *(u32*)(MEM + s) = n;
  porf_write_u32(MEM + s + 4, i);
  return porf_box((f64)s, ${TYPES.bytestring});
}
// a member of a dictionary, as long as it is where it was
static inline u8* revive_entry(jsval of, jsval name, u32 i) {
  const u8* const o = MEM + (u32)of.val;
  if (of.type != ${TYPES.object} || *(const u16*)(o + 6) || i >= *(const u32*)o) return NULL;
  u8* const e = MEM + *(const u32*)(o + 12) + i * 20ull;
  return *(const u32*)(e + 4) == (u32)name.val && e[18] == name.type && e[16] == 14 && e[17] != ${TYPES.__porffor_rope} ? e : NULL;
}
static PORF_NOINLINE jsval revive_get(jsval of, jsval name, u32 i) {
  const u8* const e = revive_entry(of, name, i);
  if (!e) return ${call('__Porffor_object_get')}(of, name);
  f64 v;
  memcpy(&v, e + 8, 8);
  return porf_box(v, e[17]);
}
static PORF_NOINLINE void revive_put(jsval of, jsval name, u32 i, jsval v) {
  u8* const e = v.type ? revive_entry(of, name, i) : NULL;
  if (!e) { ${call('__Porffor_json_put')}(of, name, v); return; }
  memcpy(e + 8, &v.val, 8);
  e[17] = (u8)v.type;
  if (porf_gc_type_can_reference(v.type)) porf_gc_card_fast((u32)of.val);
}
static void revive_array(jsval of, jsval fn) {
  const u32 a = (u32)of.val, n = (u32)PORF_ARR_LEN(a);
  for (u32 i = 0; i < n; i++) {
    const jsval name = revive_index(i), v = !PORF_ARR_UNDERLYING(a) && porf_arr_has_own(a, i) ? porf_arr_get(a, i) : ${call('__Porffor_object_get')}(of, name);
    REVIVE_INSIDE(v)
    const jsval r = porf_call2(fn, of, name, v);
    if (!r.type || PORF_ARR_UNDERLYING(a) || !porf_arr_has_own(a, i)) ${call('__Porffor_json_put')}(of, name, r);
      else if (REVIVE_OTHER(v, r)) porf_arr_set(a, i, r);
  }
}
// the keys of a shape stay even if the object gets another one
static void revive_members(jsval of, u32 shape, jsval fn) {
  const u32 o = (u32)of.val, n = *(const u16*)(MEM + o);
  const u8* d = MEM + (u32)${call('__Porffor_object_shapeDescriptors')}((i32)shape) + 8;
#define REVIVE_SAME() (*(const u16*)(MEM + o + 6) == shape)
#define REVIVE_VALUES() (MEM + *(const u32*)(MEM + o + 12) + (i >> 3) * 72)
  for (u32 i = 0; i < n; i++, d += 12) {
    if (d[9] == ${TYPES.symbol}) continue;
    const jsval name = porf_box((f64)*(const u32*)(d + 4), d[9]);
    jsval v;
    if (__builtin_expect(REVIVE_SAME(), 1)) {
      const u8* const at = REVIVE_VALUES();
      v = porf_box(((const f64*)at)[(i & 7) + 1], at[i & 7]);
    } else v = revive_get(of, name, i);
    REVIVE_INSIDE(v)
    const jsval r = porf_call2(fn, of, name, v);
    if (!r.type || !REVIVE_SAME()) revive_put(of, name, i, r);
    else if (REVIVE_OTHER(v, r)) {
      u8* const at = REVIVE_VALUES();
      ((f64*)at)[(i & 7) + 1] = r.val;
      at[i & 7] = (u8)r.type;
      if (porf_gc_type_can_reference(r.type)) porf_gc_card_fast(o);
    }
  }
}
static PORF_NOINLINE void revive_inside(jsval of, jsval fn) {
  PORF_STACK();
  if (of.type == ${TYPES.array}) { revive_array(of, fn); return; }
  if (of.type == ${TYPES.object}) {
    const u32 shape = *(const u16*)(MEM + (u32)of.val + 6);
    if (shape && !${call('__Porffor_object_shapeKind')}((i32)shape)) { revive_members(of, shape, fn); return; }
  }
  if (of.type == ${TYPES.proxy}) { ${call('__Porffor_json_reviveProxy')}(of, fn); return; }
  const volatile u32 keys = (u32)${call('__Object_keys')}(of).val;
  for (u32 i = 0; i < (u32)PORF_ARR_LEN(keys); i++) {
    const jsval name = porf_arr_get(keys, i);
    revive_put(of, name, i, porf_json_revive(of, name, revive_get(of, name, i), fn));
  }
}
`;

// revive: with a function, sources: that can ask for the text of a value
export default (call, { gc, split, revive, sources }) => `
// @file json_parse
PORF_CC jsval ${call('__Porffor_object_define')}(jsval, jsval, jsval, i32);
PORF_CC i32 ${call('__Porffor_object_hash')}(jsval);
PORF_CC i32 ${call('__Porffor_object_shapeTransition')}(i32, jsval, i32, i32);
PORF_CC i32 ${call('__Porffor_object_shapeDescriptors')}(i32);
// a key and the shape of an object that ends with it
typedef struct parse_key {
  u8 glue[64];                          // the text from the comma or brace before it up to its value
  u32 glue_n, shape, key, before;       // before: the shape without it
  u64 head;                             // what such an object begins with
  struct parse_key *next[2], *inner[2]; // what came after it, and as the first key of an object in its value, the last ones
  struct parse_key* twin;               // the same key with other white space, a ring of up to 8
} parse_key;
#define PARSE_KEY(shape) { { 0 }, 1, shape, 0, 0, PARSE_HEAD(0, shape), { &parse_none, &parse_none }, { &parse_none, &parse_none } }
#define PARSE_HEAD(n, shape) ((n) | (u64)((n) > 8 ? ((n) + 7) & ~7u : (n) < 8 ? (n) | 1 : 8) << 16 | (u64)(shape) << 48)
static parse_key parse_none = PARSE_KEY(1); // the text is never like this
static parse_key parse_root = PARSE_KEY(1); // of the outermost value
static parse_key parse_many = PARSE_KEY(0); // of objects without a shape
static parse_key* parse_keys[256]; // by shape, 256 each
static parse_key* parse_known[1024];
#define PARSE_STACK 1024
#define PARSE_SPARE 96 // an object can fill this much without asking
static u64 parse_stack[PARSE_STACK];
typedef struct {
  u64 *base, *limit, *top;  // the stack, up to top for the collector
  const u8 *p, *end;        // p: where something that was called has got to
  u64* v;
  const u16* wide;          // the text p goes over a copy of, where a 1 is any character above 255
  u8 *copy, *out;
  u64 copy_n, out_n;
} parse_state;
static parse_state parse = { parse_stack, parse_stack + PARSE_STACK - PARSE_SPARE, parse_stack };
static const u64 parse_tens[] = { ${Array.from({ length: 20 }, (_, i) => `${10n ** BigInt(i)}ull`).join(', ')} };
static const f64 parse_powers[] = { ${Array.from({ length: 23 }, (_, i) => `1e${i}`).join(', ')} };
static const signed char parse_hexes[] = { ${bytes(hex)} };
static const u8 parse_escapes[] = { ${bytes(c => ESCAPES[c] ?? 0)} };
${gc ? 'static void parse_mark(void) { porf_gc_cons_scan_range(parse.base, parse.top); }' : ''}
static PORF_NOINLINE i64 parse_grow(const u64* v) {
  u64* const was = parse.base;
  const size_t size = (size_t)(parse.limit - was + PARSE_SPARE) * 2;
  u64* const now = (u64*)realloc(was == parse_stack ? NULL : was, size * 8);
  if (!now) abort();
  if (was == parse_stack) memcpy(now, was, (size_t)(v - was) * 8);
  parse.base = parse.top = now;
  parse.limit = now + size - PARSE_SPARE;
  return (i64)((uintptr_t)now - (uintptr_t)was);
}
static PORF_NOINLINE u32 parse_alloc(u32 n, u32 type, u64* v) {
  parse.top = v;
  const u32 o = porf_alloc(n, type);
  parse.top = parse.base;
  return o;
}

// text is looked at 16 bytes at a time
#ifdef __TINYC__
#define PARSE_ALL(c) ((c) * 0x0101010101010101ull)
#define PARSE_NOT(x, c) ((((x) ^ PARSE_ALL(c)) & PARSE_ALL(127)) + PARSE_ALL(127) | ((x) ^ PARSE_ALL(c)))
static inline u32 parse_plain(const u8* s) {
  for (u32 i = 0; i < 16; i += 8) {
    u64 x;
    memcpy(&x, s + i, 8);
    x = ~(((x & PARSE_ALL(127)) + PARSE_ALL(96) | x) & PARSE_NOT(x, 34) & PARSE_NOT(x, 92)) & PARSE_ALL(128);
    if (x) return i + ((u32)__builtin_ctzll(x) >> 3);
  }
  return 16;
}
static const u8* parse_space(const u8* p) {
  while (*p == 32 || *p == 10 || *p == 13 || *p == 9) p++;
  return p;
}
static inline int parse_same(const u8* p, const parse_key* k) { return !memcmp(p, k->glue, k->glue_n); }
#else
typedef u8 porf_8x8 __attribute__((vector_size(8)));
// 4 bits for each byte
static inline u64 parse_bits(porf_16x8 x) {
  const porf_8x8 y = __builtin_convertvector((porf_8x16)x >> 4, porf_8x8);
  u64 z;
  memcpy(&z, &y, 8);
  return z;
}
// how many characters can be taken as they are
static inline u32 parse_plain(const u8* s) {
  porf_16x8 x;
  memcpy(&x, s, 16);
  const u64 odd = parse_bits((porf_16x8)(((x ^ 2) <= 32) | (x == '\\\\')));
  return odd ? (u32)__builtin_ctzll(odd) >> 2 : 16;
}
static inline const u8* parse_space(const u8* p) {
  for (;; p += 16) {
    if (*p > 32) return p;
    porf_16x8 x;
    memcpy(&x, p, 16);
    const u64 odd = ~parse_bits((porf_16x8)((x == 32) | (x == 10) | (x == 13) | (x == 9)));
    if (odd) return p + ((u32)__builtin_ctzll(odd) >> 2);
  }
}
static const u8 parse_masks[] = { ${'255, '.repeat(64)}${'0, '.repeat(63)}0 };
static inline int parse_same(const u8* p, const parse_key* k) {
  const u32 n = k->glue_n;
  const u8* const m = parse_masks + 64 - n;
  porf_2x64 x[2], y[2], z[2];
  memcpy(x, p, 32); memcpy(y, k->glue, 32); memcpy(z, m, 32);
  porf_2x64 odd = ((x[0] ^ y[0]) & z[0]) | ((x[1] ^ y[1]) & z[1]);
  if (__builtin_expect(n > 32, 0)) {
    memcpy(x, p + 32, 32); memcpy(y, k->glue + 32, 32); memcpy(z, m + 32, 32);
    odd |= ((x[0] ^ y[0]) & z[0]) | ((x[1] ^ y[1]) & z[1]);
  }
  return !(odd[0] | odd[1]);
}
#endif

static u64 parse_text(const u8* s, u32 n, u64* v) {
  if (n < 2) return ${box(TYPES.bytestring)} | (n ? porf_char_str(*s) : 0);
  const u32 o = parse_alloc(4 + n, ${TYPES.bytestring}, v);
  *(u32*)(MEM + o) = n;
  porf_copy(MEM + o + 4, s, n);
  return ${box(TYPES.bytestring)} | o;
}
// 2 to 16 characters
static inline u32 parse_short(const u8* s, u32 n, u64* v) {
${gc ? `  const u32 i = (n + 3) >> 4;
  struct porf_gc_window* const w = &porf_gc_active[i];
  const u32 o = w->cur;
  if (__builtin_expect(o + 32 <= w->end, 1)) {
    w->cur = o + (i + 1) * 16;
    porf_gc_kinds[o >> 4] = ${TYPES.bytestring};
    memcpy(MEM + o, s - 4, 32);
    *(u32*)(MEM + o) = n;
    return o;
  }
` : ''}  return (u32)parse_text(s, n, v);
}
#define PARSE_HEX(p) (parse_hexes[(p)[0]] * 4096 | parse_hexes[(p)[1]] * 256 | parse_hexes[(p)[2]] * 16 | parse_hexes[(p)[3]])
// a text with a character above 255, after n others in out
static PORF_NOINLINE u64 parse_wide(const u8* p, const u8* out, u32 n, u64* v) {
  u16* const all = (u16*)parse.out;
  for (u32 i = 0; i < n; i++) all[i] = out[i];
  while (*p != '"') {
    if (p > parse.end) return 0;
    if (*p == '\\\\') {
      i32 c = parse_escapes[p[1]];
      if (c) p += 2;
      else {
        if (p[1] != 'u' || (c = PARSE_HEX(p + 2)) < 0) return 0;
        p += 6;
      }
      all[n++] = (u16)c;
      continue;
    }
    const u16* const from = parse.wide ? parse.wide + (p - parse.copy) : NULL;
    const u32 was = n;
#ifndef __TINYC__
    porf_8x16 x;
    if (from) memcpy(&x, from, 16);
    else {
      porf_8x8 y;
      memcpy(&y, p, 8);
      x = __builtin_convertvector(y, porf_8x16);
    }
    memcpy(all + n, &x, 16);
    const u64 odd = parse_bits((porf_16x8)((x < 32) | (x == '"') | (x == '\\\\')));
    if (!odd) { n += 8; p += 8; continue; }
    n += (u32)__builtin_ctzll(odd) >> 3;
#else
    const u32 c = from ? *from : *p;
    if (c >= 32) all[n++] = (u16)c;
#endif
    if (n == was) return 0;
    p += n - was;
  }
  parse.p = p + 1;
  const u32 o = parse_alloc(4 + n * 2, ${TYPES.string}, v);
  *(u32*)(MEM + o) = n;
  memcpy(MEM + o + 4, all, (size_t)n * 2);
  return ${box(TYPES.string)} | o;
}
// a text with escapes
static PORF_NOINLINE u64 parse_odd(const u8* p, u64* v) {
  if (!parse.out) {
    parse.out_n = (u64)(parse.end - p) * 2 + 256;
    parse.out = (u8*)malloc(parse.out_n);
    if (!parse.out) abort();
  }
  // as far back as parse_wide needs it
  u8* const out = parse.out + parse.out_n / 2;
  u8* o = out;
  for (;;) {
    if (p > parse.end) return 0;
#ifndef __TINYC__
    porf_16x8 x;
    memcpy(&x, p, 16);
    memcpy(o, &x, 16);
    u64 odd = parse_bits((porf_16x8)(((x ^ 2) <= 32) | (x == '\\\\')));
    if (!odd) { o += 16; p += 16; continue; }
    // short escapes one after the other without looking at the same 16 again
    u32 at = 0, n;
    while (n = (u32)__builtin_ctzll(odd) >> 2, p[n] == '\\\\' && n < 15 && parse_escapes[p[n + 1]]) {
      o += n - at;
      *o++ = parse_escapes[p[n + 1]];
      at = n + 2;
      memcpy(o, p + at, 16);
      odd = at < 16 ? odd >> at * 4 << at * 4 : 0;
      if (!odd) { n = 16; break; }
    }
    o += n - at; p += n;
    if (n == 16) continue;
#else
    memcpy(o, p, 16);
    const u32 n = parse_plain(p);
    o += n; p += n;
    if (n == 16) continue;
#endif
    if (*p == '"') break;
    if (*p != '\\\\') return *p == 1 && parse.wide && parse.wide[p - parse.copy] > 255 ? parse_wide(p, out, (u32)(o - out), v) : 0;
    i32 c = parse_escapes[p[1]];
    if (!c) {
      if (p[1] != 'u' || (c = PARSE_HEX(p + 2)) < 0) return 0;
      if (c > 255) return parse_wide(p, out, (u32)(o - out), v);
      p += 4;
    }
    p += 2;
    *o++ = (u8)c;
  }
  parse.p = p + 1;
  return parse_text(out, (u32)(o - out), v);
}
static PORF_NOINLINE u64 parse_long(const u8* s, u64* v) {
  const u8* p = s;
  u32 n;
  while ((n = parse_plain(p)) == 16) p += 16;
  p += n;
  if (*p != '"') return parse_odd(s, v);
  parse.p = p + 1;
  return parse_text(s, (u32)(p - s), v);
}

// how many digits 8 characters begin with. all: 128 for each that is looked at
static inline u32 parse_count(u64 w, u64 all) {
  const u64 odd = (((w ^ 0x3030303030303030ull) + 0x7676767676767676ull) | w) & all;
  return odd ? (u32)__builtin_ctzll(odd) >> 3 : 8;
}
static inline u64 parse_value(u64 w, u32 n) {
  w = (w ^ 0x3030303030303030ull) << (32 - n * 4) << (32 - n * 4);
  w = w * 10 + (w >> 8);
  return (u32)(((w & 0xff000000ffull) * 0xf424000000064ull + ((w >> 16) & 0xff000000ffull) * 0x271000000001ull) >> 32);
}
static inline u32 parse_digits(const u8* p, u64* x) {
  u64 w;
  memcpy(&w, p, 8);
  const u32 n = parse_count(w, 0x8080808080808080ull);
  *x = parse_value(w, n);
  return n;
}
// what a whole number of n characters is at least, and one with a sign: nothing is for none and for 8, there can be more
static const u32 parse_least[] = { 1, 0, 10, 100, 1000, 10000, 100000, 1000000, ~0u, 1, 0, 10, 100, 1000, 10000, 100000, ~0u };
// m * 10^q by the method of Eisel and Lemire, https://arxiv.org/abs/2101.11408, NaN when it can't tell
static f64 parse_scaled(u64 m, i32 q) {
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
static PORF_NOINLINE f64 parse_float(u64 m, i32 q) {
  if (m >> 53 == 0) {
    if (q >= -22 && q <= 0) return (f64)(i64)m / parse_powers[-q];
    if (q > 0 && q <= 22) return (f64)(i64)m * parse_powers[q];
    if (!m) return 0;
  }
  const f64 d = parse_scaled(m, q);
  if (d == d) return d;
  char text[32];
  snprintf(text, sizeof text, "%llue%d", (unsigned long long)m, (int)q);
  return strtod(text, NULL);
}
// any number, no parse.p for something else
static PORF_NOINLINE f64 parse_number(const u8* p) {
  const u8* const text = p;
  const int minus = *p == '-';
  parse.p = NULL;
  p += minus;
  if (*p == '0' && (u32)p[1] - '0' < 10) return 0;
  u64 m = 0, x;
  i32 q = 0;
  u32 all = 0, more = 0; // digits in m, whether there are others
  for (int part = 0;; part++) {
    const u8* const from = p;
    u32 n;
    while (all + (n = parse_digits(p, &x)) <= 19) {
      m = m * parse_tens[n] + x;
      p += n;
      if (part) q -= (i32)n;
      if (m) all += n;
      if (n < 8) break;
    }
    for (u32 c; (c = (u32)*p - '0') < 10; p++) {
      if (all < 19) { m = m * 10 + c; all++; q -= part; }
      else { more |= c; q += !part; }
    }
    if (p == from) return 0;
    if (part || *p != '.') break;
    p++;
  }
  if ((*p | 32) == 'e') {
    const int less = *++p == '-';
    if (less || *p == '+') p++;
    if ((u32)*p - '0' > 9) return 0;
    i32 e = 0;
    for (u32 c; (c = (u32)*p - '0') < 10; p++) if (e < 100000000) e = e * 10 + (i32)c;
    q += less ? -e : e;
  }
  parse.p = p;
  if (more) return strtod((const char*)text, NULL);
  const f64 d = parse_float(m, q);
  return minus ? -d : d;
}

static PORF_NOINLINE u32 parse_large(const u64* from, u32 n, u64 head, u64* v) {
  const u32 room = (u16)(head >> 16);
  const u32 o = parse_alloc(16 + (room > 8 ? room * 9 : 8 + room * 8), ${TYPES.object}, v);
  *(u64*)(MEM + o) = head;
  *(u64*)(MEM + o + 8) = (u64)(o + 16) << 32;
  u8* to = MEM + o + 16;
  const u8* types = (const u8*)(from - 8);
  for (u32 i = 0; !i || i < n; i += 8, to += 72, types += 8) {
    const u32 k = n - i < 8 ? n - i : 8;
    memset(to, 0, 8);
    memcpy(to, types, k);
    memcpy(to + 8, from + i, (size_t)k * 8);
  }
  return o;
}
// an object with the last n values
static inline u32 parse_object(const u64* from, u32 n, u64 head, u64* v) {
${gc ? `  if (__builtin_expect(n <= 8, 1)) {
    const u32 i = (n >> 1) + 1;
    struct porf_gc_window* const w = &porf_gc_active[i];
    const u32 o = w->cur;
    if (__builtin_expect(o + 96 <= w->end, 1)) {
      u64 types;
      w->cur = o + (i + 1) * 16;
      porf_gc_kinds[o >> 4] = ${TYPES.object};
      *(u64*)(MEM + o) = head;
      *(u64*)(MEM + o + 8) = (u64)(o + 16) << 32;
      memcpy(&types, from - 8, 8);
      *(u64*)(MEM + o + 16) = types & ((1ull << n * 4 << n * 4) - 1);
      memcpy(MEM + o + 24, from, 64);
      return o;
    }
  }
` : ''}  return parse_large(from, n, head, v);
}
static PORF_NOINLINE u32 parse_large_array(const u64* from, u32 n, u64* v) {
  const u32 room = n > 4 ? n + (n & 1) : 4;
  const u32 o = parse_alloc(16 + room * 8, ${TYPES.array}, v);
  *(u64*)(MEM + o) = n | (u64)(o + 16) << 32;
  *(u64*)(MEM + o + 8) = room;
  memcpy(MEM + o + 16, from, (size_t)room * 8);
  return o;
}
static inline u32 parse_array(const u64* from, u32 n, u64* v) {
  v[0] = v[1] = v[2] = v[3] = 0;
${gc ? `  if (n <= 4) {
    struct porf_gc_window* const w = &porf_gc_active[2];
    const u32 o = w->cur;
    if (__builtin_expect(o < w->end, 1)) {
      w->cur = o + 48;
      porf_gc_kinds[o >> 4] = ${TYPES.array};
      *(u64*)(MEM + o) = n | (u64)(o + 16) << 32;
      *(u64*)(MEM + o + 8) = 4;
      memcpy(MEM + o + 16, from, 32);
      return o;
    }
  }
` : ''}  return parse_large_array(from, n, v);
}

static parse_key* parse_new(u32 n) {
  parse_key* const all = (parse_key*)calloc(n, sizeof(parse_key));
  if (!all) abort();
  for (u32 i = 0; i < n; i++) {
    parse_key* const k = all + i;
    k->glue_n = 1;
    k->next[0] = k->next[1] = k->inner[0] = k->inner[1] = &parse_none;
    k->twin = k;
  }
  return all;
}
static PORF_NOINLINE parse_key* parse_key_of(u32 shape, u32 before, u32 at) {
  parse_key** const some = &parse_keys[shape >> 8];
  if (!*some) *some = parse_new(256);
  parse_key* const k = *some + (shape & 255);
  if (!k->shape) {
    // 12 bytes each: hash, key, flags, type of the key
    const u8* const d = MEM + (u32)${call('__Porffor_object_shapeDescriptors')}((i32)shape) + 8 + at * 12;
    k->shape = shape;
    k->key = *(const u32*)(d + 4);
    k->head = PARSE_HEAD(at + 1, shape);
    if (d[9] == ${TYPES.bytestring}) k->before = before;
  }
  return k;
}
static inline int parse_is(const parse_key* k, u32 before, const u8* s, u32 n) {
  const u8* const key = MEM + k->key;
  return k->before == before && *(const u32*)key == n && !memcmp(key + 4, s, n);
}
// the last value of an object without a shape
static void parse_add(const u64* from, u64* v) {
  parse.top = v;
  ${call('__Porffor_object_define')}(porf_unpack(from[-2]), porf_unpack(from[-1]), porf_box(porf_bits_to_f64(*from), *(const u8*)(from - 8)), 14);
  parse.top = parse.base;
}
// a key that isn't the expected one, after a comma or the brace an object begins with. parse_none when that one is empty
static PORF_NOINLINE parse_key* parse_find(const u8* at, parse_key* k, u64* from, u64* v) {
  const int first = *at == '{';
  parse_key** const link = first ? k->inner : k->next;
  parse_key* to = link[1];
  parse.v = v;
  if (parse_same(at, to)) {
    link[1] = link[0];
    parse.p = at + to->glue_n;
    return link[0] = to;
  }
  const u32 before = first ? 1 : k->shape, count = (u32)(v - from);
  const u8* s = parse_space(at + 1);
  if (*s != '"') {
    parse.p = s + 1;
    return first && *s == '}' ? &parse_none : NULL;
  }
  const u8* p = ++s;
  u32 n;
  while ((n = parse_plain(p)) == 16) p += 16;
  p += n;
  n = (u32)(p - s);
  parse_key** known = NULL;
  u64 key = 0;
  to = NULL;
  if (*p == '"') {
    p++;
    if (before && (first || count < 64)) {
      to = link[0];
      if (!parse_is(to, before, s, n)) {
        u64 a = 0, b = 0;
        memcpy(&a, s, n < 8 ? n : 8);
        if (n > 8) memcpy(&b, p - 9, 8);
        known = &parse_known[((a ^ b * 31) * 0x9e3779b97f4a7c15ull ^ (n + before * 64) * 0xd6e8feb86659fd93ull) >> 54];
        to = *known;
        if (to && !parse_is(to, before, s, n)) to = NULL;
      }
    }
  } else {
    key = parse_odd(s, v);
    if (!key) return NULL;
    p = parse.p;
  }
  p = parse_space(p);
  if (*p != ':') return NULL;
  p = parse_space(p + 1);
  parse.p = p;
  if (!to) {
    if (!key) key = parse_text(s, n, v);
    if (before && (first || count < 64)) {
      const jsval text = porf_unpack(key);
      const i32 hash = ${call('__Porffor_object_hash')}(text);
      parse.top = v;
      const u32 shape = (u32)${call('__Porffor_object_shapeTransition')}((i32)before, text, hash, 14);
      if (shape) {
        to = parse_key_of(shape, before, first ? 0 : count);
        if (known) *known = to;
      }
      parse.top = parse.base;
    }
    if (!to) {
      // one by one from here on
      if (first || before) from[-2] = ${box(TYPES.object)} | parse_large(from, first ? 0 : count, first ? PARSE_HEAD(0, 1) : k->head, v);
      else parse_add(from, v);
      from[-1] = key;
      parse.v = from;
      return &parse_many;
    }
  }
  if (p - at <= 64 && (!key || (u8)(key >> 43) == ${TYPES.bytestring})) {
    n = (u32)(p - at);
    const parse_key* const last = to;
    for (u32 i = 0; to->glue_n != n || memcmp(to->glue, at, n); to = to->twin) {
      if (to->glue_n == 1 || i == 8) {
        memcpy(to->glue, at, 64);
        to->glue_n = n;
        break;
      }
      if (++i == 8 || to->twin != last) continue;
      parse_key* const twin = parse_new(1);
      twin->shape = to->shape; twin->key = to->key; twin->before = to->before; twin->head = to->head;
      twin->twin = to->twin;
      to->twin = twin;
    }
  }
  link[1] = link[0];
  return link[0] = to;
}

// x = y where they mostly are the same already. the asm keeps the branch, so what comes after it doesn't wait for y
#define PARSE_GUESS(x, y) if (__builtin_expect(x != y, 0)) { x = y; __asm__ volatile("" : "+r"(x)); }
// from a comma to the value after it, mostly as far away as the last one was
#define PARSE_NEXT() do { \\
  const u64 by = p[1] > 32 ? 1 : p[1] == 32 && p[2] > 32 ? 2 : (u64)(parse_space(p + 1) - p); \\
  PARSE_GUESS(gap, by); \\
  p += gap; \\
} while (0)
#define PARSE_ROOM() if (__builtin_expect(v >= parse.limit, 0)) { const i64 by = parse_grow(v); v = (u64*)((u8*)v + by); from = (u64*)((u8*)from + by); }
${NESTED(false)}
${sources ? `// the text of a value that is no object or array
static PORF_NOINLINE u64 parse_source(const u8* p, u64* v) {
  const u8* e = p;
  if (*p == '"') {
    while (*++e != '"') e += *e == '\\\\';
    e++;
  } else while (*e > 32 && *e != ',' && *e != ']' && *e != '}') e++;
  parse.p = e;
  const u32 n = (u32)(e - p);
  const u16* const from = parse.wide ? parse.wide + (p - parse.copy) : NULL;
  u32 all = 0;
  if (from) for (u32 i = 0; i < n; i++) all |= from[i];
  if (all < 256) return parse_text(p, n, v);
  const u32 o = parse_alloc(4 + n * 2, ${TYPES.string}, v);
  *(u32*)(MEM + o) = n;
  memcpy(MEM + o + 4, from, (size_t)n * 2);
  return ${box(TYPES.string)} | o;
}
${NESTED(true)}` : ''}
// what is wrong with a text, see __Porffor_json_error
static PORF_COLD i32 parse_fault(const u8* s, u32 n, u32 wide) {
#define PARSE_AT(i) ((i) >= n ? 65536 : wide ? ((const u16*)s)[i] : s[i])
#define PARSE_SPACE() while (c = PARSE_AT(i), c == 32 || c == 10 || c == 13 || c == 9) i++
#define PARSE_DIGITS() while ((c = PARSE_AT(i)) - '0' < 10) i++
  u8* const nest = (u8*)malloc((size_t)n + 1); // 1 in an array
  if (!nest) abort();
  u32 i = 0, deep = 0, c, from;
  i32 what = 0;
value:
  PARSE_SPACE();
  if (c == '"') {
    from = 0;
  text:
    for (i++; (c = PARSE_AT(i)) != '"'; i++) {
      if (i >= n) { what = 3; goto end; }
      if (c < 32) { what = 4; goto end; }
      if (c != '\\\\') continue;
      i++;
      c = PARSE_AT(i);
      if (i >= n) { what = 3; goto end; }
      if (c == 'u') for (u32 k = 0; k < 4; k++) {
        i++;
        c = PARSE_AT(i);
        if (c > 255 || parse_hexes[c] < 0) { what = 6; goto end; }
      } else if (c > 255 || !parse_escapes[c]) { what = 5; goto end; }
    }
    i++;
    if (from) goto colon;
  } else if (c == '-' || c - '0' < 10) {
    if (c == '-') i++;
    from = i;
    PARSE_DIGITS();
    if (i == from || (PARSE_AT(from) == '0' && i > from + 1)) what = 13;
    if (c == '.') { from = ++i; PARSE_DIGITS(); if (i == from) what = 13; }
    if ((c | 32) == 'e') {
      i++;
      c = PARSE_AT(i);
      if (c == '+' || c == '-') i++;
      from = i;
      PARSE_DIGITS();
      if (i == from) what = 13;
    }
    if (what) goto end;
  } else if (c == '[' || c == '{') {
    nest[deep++] = c == '[';
    i++;
    PARSE_SPACE();
    if (c != (nest[deep - 1] ? ']' : '}')) {
      if (nest[deep - 1]) goto value;
      goto key;
    }
    i++;
    deep--;
  } else {
    const char* const word = c == 't' ? "true" : c == 'f' ? "false" : "null";
    for (from = 0; word[from]; from++) if (PARSE_AT(i + from) != (u8)word[from]) { what = i >= n ? 1 : 2; goto end; }
    i += from;
  }
after:
  PARSE_SPACE();
  if (!deep) { what = i < n ? 14 : 0; goto end; }
  if (i >= n) { what = nest[deep - 1] ? 7 : 8; goto end; }
  i++;
  if (nest[deep - 1]) {
    if (c == ',') goto value;
    if (c != ']') { what = 12; goto end; }
  } else {
    if (c == ',') goto key;
    if (c != '}') { what = 11; goto end; }
  }
  deep--;
  goto after;
key:
  PARSE_SPACE();
  from = 1;
  if (c == '"') goto text;
  what = 9;
  goto end;
colon:
  PARSE_SPACE();
  i++;
  if (c == ':') goto value;
  what = 10;
end:
  free(nest);
  return what;
}

// a value that is no object or array, 0 for what is better looked at as part of one
static u64 parse_bare(const u8* p, const u8* end) {
  while (end > p && (end[-1] == 32 || (end[-1] < 14 && end[-1] > 8 && end[-1] != 11 && end[-1] != 12))) end--;
  const u32 n = (u32)(end - p);
  if (n < 1) return 0;
  if (*p == '"') {
    const u8* s = p + 1;
    u32 k;
    if (n < 2 || end[-1] != '"') return 0;
    while ((k = parse_plain(s)) == 16) s += 16;
    return s + k == end - 1 ? parse_text(p + 1, n - 2, parse.base) : 0;
  }
  if ((*p == '-' || *p - '0' < 10u) && n < 48) {
    u8 text[64] = { 0 };
    memcpy(text, p, n);
    const u64 x = porf_f64_to_bits(parse_number(text));
    return parse.p != text + n ? 0 : x ? x : JV_ZERO_BITS;
  }
  if (n == 4 && !memcmp(p, "true", 4)) return ${box(TYPES.boolean)} | 1;
  if (n == 5 && !memcmp(p, "false", 5)) return ${box(TYPES.boolean)};
  if (n == 4 && !memcmp(p, "null", 4)) return ${box(TYPES.object)};
  return 0;
}
// what is behind a text that isn't complete also gets parsed, up to a character that is valid nowhere. a header of a
// block has one
static inline int parse_stops(const u8* s) {
  for (u32 i = 0; i < 64; i++) if (s[i] < 9) return 1;
  return 0;
}
// undefined with the number of an error if it isn't valid
static PORF_NOINLINE jsval porf_json_parse(jsval text, int sources) {
  const volatile u32 keep = (u32)text.val;
  const u32 n = *(const u32*)(MEM + keep), wide = text.type == ${TYPES.string};
  const u8* p = MEM + keep + 4;
  u32 c, i = 0;
  while (c = i < n ? wide ? ((const u16*)p)[i] : p[i] : 0, c == 32 || c == 10 || c == 13 || c == 9) i++;
  const u32 bare = c != '[' && c != '{';
  if (bare && !wide && !sources) {
    const u64 x = parse_bare(p + i, p + n);
    if (x) return porf_unpack(x);
  }
  parse.wide = NULL;
  parse.end = p + n;
  // what isn't in an object or array is put into one
  if (wide || bare || n >> 27 || !parse_stops(p + n)) {
    if (parse.copy_n < (u64)n + 80) {
      parse.copy_n = (u64)n + n / 4 + 256;
      free(parse.copy);
      parse.copy = (u8*)malloc(parse.copy_n);
      if (!parse.copy) abort();
    }
    u8* const to = parse.copy + 8;
    if (wide) {
      const u16* const q = (const u16*)p;
      for (u32 k = 0; k < n; k++) to[k] = q[k] > 255 ? 1 : (u8)q[k];
      parse.wide = q - 8;
    } else memcpy(to, p, n);
    memset(to + n, 0, 64);
    parse.end = to + n;
    p = to;
    if (bare) {
      p--;
      parse.copy[7] = '[';
      to[n] = ']';
      parse.end++;
    }
  }
  if (!bare) p += i;
  u64 x = ${sources ? 'sources ? parse_sources(p) : ' : ''}parse_nested(p);
  if (x && (parse.p > parse.end || parse_space(parse.p) < parse.end)) x = 0;
  jsval out = porf_unpack(x);
  if (x && bare) {
    if (PORF_ARR_LEN((u32)x) == 1) out = porf_unpack(*(const u64*)(MEM + (u32)x + 16));
      else x = 0;
  }
  if (!x) {
    const i32 what = parse_fault(MEM + keep + 4, n, wide);
    out = porf_box(what ? what : 2, ${TYPES.undefined});
  }
  free(parse.out);
  parse.out = NULL;
  if (parse.copy_n > 1 << 22) { free(parse.copy); parse.copy = NULL; parse.copy_n = 0; }
  if (parse.base != parse_stack && parse.limit - parse.base > 1 << 17) {
    free(parse.base);
    parse.base = parse.top = parse_stack;
    parse.limit = parse_stack + PARSE_STACK - PARSE_SPARE;
  }
  return out;
}
${revive ? REVIVE(call, split) : ''}`;
