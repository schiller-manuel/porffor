// JSON.stringify in c. emit/json.js writes a function for every layout on top of the first part, the second one goes over
// anything else
import { TYPES } from './types.js';

// how far after json_end the text can get: a function is called with at most CALLED and returns with at most RETURNED
export const SPARE = 1024, CALLED = 128, RETURNED = 512;
// what the second part calls
export const JSON_CALLS = [ '__Porffor_json_fail', '__Porffor_json_getValue', '__Porffor_json_read', '__Porffor_json_parts', '__Porffor_json_clean', '__Porffor_object_shapeDescriptors', '__Porffor_object_icEpoch' ];

const BASE = call => `
// @file json
PORF_CC jsval ${call('__Porffor_json_fail')}(i32);
// the text is put together outside the heap. wide characters are a 2, their number, then themselves
typedef struct { u64 more; u32 gap_n, gap_more, depth, base, distinct, mode; jsval replacer, keys; u8 gap[32]; } json_state;
static json_state json; // more: bytes that are no characters, mode: 1 with a list of keys, 2 with a replacer
static u8* json_buf = NULL;
static u8* json_end = NULL; // with ${SPARE} bytes after it
static u32* json_stack = NULL;
static u32 json_room = 0;
static u8 json_lines[64]; // a new line and what it starts with
static u32 json_lines_n = 0;
#define JSON_LEN(s) (*(const u32*)(MEM + (u32)(s)))
#define JSON_CHARS(s) ((const u8*)MEM + (u32)(s) + 4)
#define JSON_WIDE(s) (!((s) >> 50 & 1))
#define JSON_TEXT(p, type) ((u64)(type) << 43 | (u32)(p))
static PORF_COLD u8* json_grow(u8* p, u64 n) {
  const u64 at = (u64)(p - json_buf), size = (at + n) * 2 + 4096;
  if (at + n > 0x7ffff000u) ${call('__Porffor_json_fail')}(0);
  json_buf = (u8*)realloc(json_buf, size + ${SPARE});
  if (!json_buf) abort();
  json_end = json_buf + size;
  return json_buf + at;
}
// where the text of a call begins: after what the calls around it have so far
static PORF_NOINLINE u64 json_start(void) {
  u32 k = porf_join_count;
  while (k && !(porf_joins[k - 1].of & 1)) k--;
  const u64 from = k ? porf_joins[k - 1].of & ~1u : 0, at = k ? from + 8 : 0;
  json.base = json.depth = json.distinct = k ? *(const u32*)(json_buf + from) : 0;
  json.more = json.gap_n = json.gap_more = json.mode = 0;
  json.replacer = json.keys = JV_UNDEFINED;
  if (json_buf + at >= json_end) json_grow(json_buf + at, 0);
  return at;
}
static PORF_NOINLINE jsbits json_finish(u8* p, u64 at) {
  const u8* q = json_buf + at;
  const u64 n = (u64)(p - q) - json.more, type = json.more ? ${TYPES.string} : ${TYPES.bytestring};
  if (n > 536870888) ${call('__Porffor_json_fail')}(0);
  const u32 s = porf_alloc(4 + ((u32)n << (json.more != 0)), (u32)type);
  *(u32*)(MEM + s) = (u32)n;
  u8* out = MEM + s + 4;
  if (!json.more) porf_copy(out, q, n);
  else while (q < p) {
    const u8* const r = (const u8*)memchr(q, 2, (size_t)(p - q));
    const u64 k = (u64)((r ? r : p) - q);
    for (u64 i = 0; i < k; i++) ((u16*)out)[i] = q[i];
    out += k * 2; q += k;
    if (r) { u32 m; memcpy(&m, q + 1, 4); memcpy(out, q + 5, (size_t)m * 2); out += (u64)m * 2; q += 5 + (u64)m * 2; }
  }
  if (!at && json_end - json_buf > 1 << 22) { free(json_buf); json_buf = json_end = NULL; }
  return JV_PATTERN | type << 43 | s;
}
static u8* json_put(u8* p, const char* s, u32 n) {
  if (json_end - p < (i64)n) p = json_grow(p, n);
  memcpy(p, s, n);
  return p + n;
}
// bytes that are no plain characters, the lowest is always right
#define JSON_ODD(x) (((((x) - 0x2020202020202020ull) & ~(x)) | ((((x) ^ 0x2222222222222222ull) - 0x0101010101010101ull) & ~((x) ^ 0x2222222222222222ull)) | ((((x) ^ 0x5C5C5C5C5C5C5C5Cull) - 0x0101010101010101ull) & ~((x) ^ 0x5C5C5C5C5C5C5C5Cull))) & 0x8080808080808080ull)
#define JSON_SPECIAL(c) ((c) < 32 || (c) == '"' || (c) == '\\\\')
static u8* json_escape(u8* p, u32 c) {
  *p++ = '\\\\';
  if (c == '"' || c == '\\\\') *p++ = (u8)c;
    else if (c >= 8 && c <= 13 && c != 11) *p++ = (u8)"btn.fr"[c - 8];
    else { memcpy(p, "u00", 3); p[3] = (u8)('0' + (c >> 4)); p[4] = (u8)"0123456789abcdef"[c & 15]; p += 5; }
  return p;
}
static PORF_NOINLINE u8* json_wide(u8* p, u64 s) {
  const u32 n = JSON_LEN(s);
  const u16* const q = (const u16*)JSON_CHARS(s);
  u32 all = 0;
  for (u32 i = 0; i < n; i++) all |= q[i];
  if (json_end - p < (i64)n * 2 + 16) p = json_grow(p, (u64)n * 2 + 16);
  if (all < 256) {
    for (u32 i = 0; i < n; i++) {
      if (!JSON_SPECIAL(q[i])) { *p++ = (u8)q[i]; continue; }
      if (json_end - p < (i64)(n - i) + 24) p = json_grow(p, (u64)(n - i) + 24);
      p = json_escape(p, q[i]);
    }
    return p;
  }
  const u64 head = (u64)(p - json_buf);
  *p = 2; p += 5;
  for (u32 i = 0; i < n; i++) {
    const u16 c = q[i];
    if (!JSON_SPECIAL(c) && (c & 0xF800) != 0xD800) { memcpy(p, &c, 2); p += 2; continue; }
    if ((c & 0xFC00) == 0xD800 && i + 1 < n && (q[i + 1] & 0xFC00) == 0xDC00) { memcpy(p, q + i++, 4); p += 4; continue; }
    u8 e[8];
    u32 k = 6;
    if (c < 128) k = (u32)(json_escape(e, c) - e);
      else { e[0] = '\\\\'; e[1] = 'u'; for (u32 j = 0; j < 4; j++) e[2 + j] = (u8)"0123456789abcdef"[c >> (12 - j * 4) & 15]; }
    if (json_end - p < (i64)(n - i) * 2 + 32) p = json_grow(p, (u64)(n - i) * 2 + 32);
    for (u32 j = 0; j < k; j++, p += 2) { const u16 u = e[j]; memcpy(p, &u, 2); }
  }
  const u32 count = (u32)((u64)(p - json_buf) - head - 5) / 2;
  memcpy(json_buf + head + 1, &count, 4);
  json.more += 5 + (u64)count;
  return p;
}
static PORF_NOINLINE u8* json_long(u8* p, u64 s) {
  if (JSON_WIDE(s)) return json_wide(p, s);
  const u32 n = JSON_LEN(s);
  const u8* const q = JSON_CHARS(s);
  if (json_end - p < (i64)n + 16) p = json_grow(p, (u64)n + 16);
  for (u32 i = 0; i < n;) {
    const u32 left = n - i;
    u64 x;
    memcpy(&x, q + i, 8);
    memcpy(p, &x, 8);
    u64 odd = JSON_ODD(x);
    if (left < 8) odd &= (1ull << left * 8) - 1;
    const u32 k = odd ? (u32)__builtin_ctzll(odd) >> 3 : left < 8 ? left : 8;
    p += k; i += k;
    if (__builtin_expect(!odd, 1)) continue;
    if (json_end - p < (i64)(n - i) + 24) p = json_grow(p, (u64)(n - i) + 24);
    p = json_escape(p, q[i++]);
  }
  return p;
}
static inline u8* json_str(u8* p, u64 s) {
  const u32 n = JSON_LEN(s);
  if (__builtin_expect(n <= 16 && !JSON_WIDE(s), 1)) {
    const u8* const q = JSON_CHARS(s);
    u64 a, z, odd;
    memcpy(&a, q, 8);
    memcpy(p, &a, 8);
    odd = JSON_ODD(a);
    if (n < 8) odd &= (1ull << n * 8) - 1;
      else { memcpy(&z, q + n - 8, 8); memcpy(p + n - 8, &z, 8); odd |= JSON_ODD(z); }
    if (__builtin_expect(!odd, 1)) return p + n;
  }
  return json_long(p, s);
}
static inline u8* json_text(u8* p, u64 s) {
  *p = '"';
  p = json_str(p + 1, s);
  *p = '"';
  return p + 1;
}
static inline u8* json_null(u8* p) { memcpy(p, "null", 4); return p + 4; }
static inline u8* json_bool(u8* p, int x) { memcpy(p, x ? "true\\0\\0\\0" : "false\\0\\0", 8); return p + 5 - x; }
static inline u8* json_int(u8* p, int x) {
  const u32 v = x < 0 ? -(u32)x : (u32)x;
  *p = '-'; p += x < 0;
  return __builtin_expect(v < 100000000, 1) ? porf_write_8(p, v) : porf_num_write(p, v);
}
// not whole or from 10^8 on
static PORF_NOINLINE u8* json_double(u8* p, f64 d) {
  if (d - d != 0) return json_null(p);
  *p = '-'; p += d < 0;
  d = fabs(d);
  return d < 1e8 ? porf_num_write_short(p, d) : porf_num_write(p, d);
}
static inline PORF_ALWAYS_INLINE u8* json_number(u8* p, f64 d) {
  const int x = fabs(d) < 1e8 ? (int)d : 0;
  if (__builtin_expect((f64)x != d, 0)) return json_double(p, d);
  *p = '-'; p += x < 0;
  return porf_write_8(p, x < 0 ? -(u32)x : (u32)x);
}
static inline u8* json_num(u8* p, f64 d) { return json_number(p, d); }
// 0 when it is something else
static PORF_NOINLINE u8* json_box(u8* p, jsbits x) {
  const jsval v = porf_unpack(x);
  if ((v.type | 128) == ${TYPES.bytestring}) return json_text(p, x);
  if (v.type == ${TYPES.number}) return json_num(p, v.val);
  if (v.type == ${TYPES.boolean}) return json_bool(p, v.val != 0);
  return v.type == ${TYPES.object} && v.val == 0 ? json_null(p) : NULL;
}
// an object or array begins, json.depth-- when it ends. until then something else at its address would look like a circle,
// so it has to be kept. deep down it is not always seen the first time around that it is inside itself
static PORF_COLD void json_deeper(void) {
  json_room = json_room * 2 + 64;
  json_stack = (u32*)realloc(json_stack, (size_t)json_room * 4);
  if (!json_stack) abort();
}
static inline void json_open(u32 o) {
  const u32 n = json.depth;
  if (__builtin_expect(n >= json_room, 0)) json_deeper();
  if (json.distinct > n) json.distinct = n;
  if (!(n & (n - 1))) for (u32 i = json.base; i < n; i++) if (json_stack[i] == o) ${call('__Porffor_json_fail')}(1);
  json_stack[n] = o;
  json.depth = n + 1;
}
static void json_lined(void) {
  const u32 n = json.gap_n;
  if (!n || json.gap_more || (n == json_lines_n && !memcmp(json_lines + 1, json.gap, n))) return;
  json_lines_n = n;
  json_lines[0] = '\\n';
  for (u32 i = 1; i < sizeof json_lines; i++) json_lines[i] = i > n ? json_lines[i - n] : json.gap[i - 1];
}
static void json_gap(jsbits x) {
  const jsval v = porf_unpack(x);
  if (v.type == ${TYPES.number}) { json.gap_n = v.val >= 10 ? 10 : v.val >= 1 ? (u32)v.val : 0; memset(json.gap, ' ', 10); }
  if ((v.type | 128) == ${TYPES.bytestring}) {
    const u32 n = JSON_LEN(x) < 10 ? JSON_LEN(x) : 10, wide = JSON_WIDE(x);
    const u8* const q = JSON_CHARS(x);
    json.gap_n = n;
    if (n && (wide || memchr(q, 2, n))) {
      json.gap_more = 5 + n; json.gap_n += json.gap_more;
      json.gap[0] = 2; memcpy(json.gap + 1, &n, 4);
      for (u32 i = 0; i < n; i++) { const u16 c = wide ? ((const u16*)q)[i] : q[i]; memcpy(json.gap + 5 + i * 2, &c, 2); }
    } else memcpy(json.gap, q, n);
  }
  json_lined();
}
static PORF_NOINLINE u8* json_line_long(u8* p, u32 level) {
  if (json_end - p <= (i64)level * 32) p = json_grow(p, (u64)level * 32 + 1);
  *p++ = '\\n';
  for (u32 i = 0; i < level; i++) { memcpy(p, json.gap, 32); p += json.gap_n; }
  json.more += (u64)level * json.gap_more;
  return p;
}
// ends at most 64 bytes after json_end
static inline u8* json_line(u8* p, u32 level) {
  const u32 n = level * json.gap_n + 1;
  if (__builtin_expect(n > 64 || json.gap_more || p > json_end, 0)) return json_line_long(p, level);
  memcpy(p, json_lines, 16);
  if (n > 16) memcpy(p + 16, json_lines + 16, 48);
  return p + n;
}
`;

const ALL = call => `
PORF_CC jsval ${call('__Porffor_json_getValue')}(jsval, jsval, jsval, jsval);
PORF_CC jsval ${call('__Porffor_json_read')}(jsval, jsval, jsval);
PORF_CC jsval ${call('__Porffor_json_parts')}(jsval, jsval);
PORF_CC i32 ${call('__Porffor_json_clean')}(jsval);
PORF_CC i32 ${call('__Porffor_object_shapeDescriptors')}(i32);
PORF_CC i32 ${call('__Porffor_object_icEpoch')}(void);
// the enumerable keys of a shape, index keys first. text: "key": or nothing when it has to be quoted
typedef struct { const u8* text; u32 len, key, key_type, value_at, type_at; i32 index; } json_key;
typedef struct { u32 count, to_json, clean, spare; json_key keys[]; } json_shape;
static json_shape* json_shapes[65536];
// what is known of prototypes holds while this stays
static u32 json_now = 1;
static u32 json_epoch = 0;
static u32 json_arrays = 0; // they have no toJSON
static u32 json_ran = 0; // how often user code did
#define JSON_READ ((jsval){ 0, 255 }) // still to get from the object, as accessors are
static u8* json_member(u8* p, jsval of, jsval key, jsval v, u32 level);
static u8* json_slow(u8* p, jsval of, jsval key, jsval v, u32 level);
static u8* json_array(u8* p, u32 arr, u32 level);
static inline void json_look(void) {
  const u32 e = (u32)${call('__Porffor_object_icEpoch')}();
  if (e != json_epoch) { json_epoch = e; json_now++; }
}
static PORF_NOINLINE json_shape* json_shape_new(u32 shape, u32 size) {
  // 12 bytes each: hash, key, flags, type of the key
  const u8* const all = MEM + (u32)${call('__Porffor_object_shapeDescriptors')}((i32)shape) + 8;
  u32 chars = 16;
  for (u32 i = 0; i < size; i++) if (all[i * 12 + 9] == ${TYPES.bytestring} && JSON_LEN(*(const u32*)(all + i * 12 + 4)) < 250) chars += JSON_LEN(*(const u32*)(all + i * 12 + 4)) + 3;
  json_shape* const s = (json_shape*)malloc(sizeof(json_shape) + size * sizeof(json_key) + chars);
  if (!s) abort();
  s->count = s->to_json = s->clean = 0;
  u8* text = (u8*)(s->keys + size);
  u32 indexes = 0;
  for (u32 i = 0; i < size; i++) {
    const u8* const d = all + i * 12;
    const u32 key = *(const u32*)(d + 4), type = d[9], wide = type == ${TYPES.string};
    if (type == ${TYPES.symbol}) continue;
    const u32 n = JSON_LEN(key);
    const u8* const q = JSON_CHARS(key);
    u32 same = n == 6, plain = !wide && n < 250;
    for (u32 k = 0; same && k < 6; k++) same = (wide ? ((const u16*)q)[k] : q[k]) == "toJSON"[k];
    if (same) s->to_json = 1;
    if ((d[8] & 20) != 4) continue;
    u32 at = s->count++;
    const i32 index = porf_text_index(key, (i32)wide);
    if (index >= 0) {
      at = indexes++;
      while (at && s->keys[at - 1].index > index) at--;
      memmove(s->keys + at + 1, s->keys + at, (s->count - 1 - at) * sizeof(json_key));
    }
    for (u32 k = 0; plain && k < n; k++) plain = !JSON_SPECIAL(q[k]);
    s->keys[at] = (json_key){ text, plain ? n + 3 : 0, key, type, 8 + i * 8 + (i >> 3) * 8, i + (i >> 3) * 64, index };
    if (!plain) continue;
    *text++ = '"'; memcpy(text, q, n); text += n; *text++ = '"'; *text++ = ':';
  }
  return json_shapes[shape] = s;
}
static inline json_shape* json_shape_of(u32 obj) {
  json_shape* const s = json_shapes[*(const u16*)(MEM + obj + 6)];
  return s ? s : json_shape_new(*(const u16*)(MEM + obj + 6), *(const u16*)(MEM + obj));
}
// with a shape and no raw JSON
static inline int json_shaped(u32 obj) { return *(const u16*)(MEM + obj + 6) && !(MEM[obj + 4] & 4); }
// NULL when it could have a toJSON, own or inherited
static inline const json_shape* json_known(u32 obj) {
  const json_shape* const s = json_shapes[*(const u16*)(MEM + obj + 6)];
  return s && s->clean == json_now && !(MEM[obj + 4] & 4) ? s : NULL;
}
static inline u8* json_name(u8* p, jsval key, u32 level) {
  if (json.gap_n) p = json_line(p, level);
  p = json_text(p, JSON_TEXT(key.val, key.type));
  *p++ = ':';
  if (json.gap_n) *p++ = ' ';
  return p;
}
static inline u8* json_key_name(u8* p, const json_key* k, u32 level) {
  const u32 n = k->len;
  if (!n) return json_name(p, (jsval){ k->key, k->key_type }, level);
  if (json.gap_n) p = json_line(p, level);
  memcpy(p, k->text, 16);
  for (u32 i = 16; i < n; i += 16) memcpy(p + i, k->text + i, 16);
  p += n;
  if (json.gap_n) *p++ = ' ';
  return p;
}
// in place of the last comma, if any
static inline u8* json_close(u8* p, u32 bracket, u32 level) {
  json.depth--;
  if (p[-1] == ',') {
    p--;
    if (json.gap_n) p = json_line(p, level);
  }
  *p = (u8)bracket;
  return p + 1;
}
// around user code, which would notice when an object is written that is inside itself. what it writes comes after the
// text so far
static PORF_NOINLINE u64 json_leave(u8* p) {
  for (u32 n = json.distinct; n < json.depth; n++) {
    for (u32 i = json.base; i < n; i++) if (json_stack[i] == json_stack[n]) ${call('__Porffor_json_fail')}(1);
    json.distinct = n + 1;
  }
  const u32 to = (u32)((u64)(p - json_buf) + 7) & ~7u;
  *(u32*)(json_buf + to) = json.depth;
  porf_join_enter(to | 1);
  return (u64)(p - json_buf);
}
static PORF_NOINLINE u8* json_back(const json_state* was, u64 at) {
  porf_join_leave();
  json = *was;
  json_lined();
  json_ran++;
  json_look();
  return json_buf + at;
}
// the members from i on of an object that can change in between, or has
static PORF_NOINLINE u8* json_members(u8* p, u32 obj, u32 shape, const json_shape* s, u32 i, u32 level) {
  volatile u32 keep = obj;
  for (; i < s->count; i++) {
    const json_key* const k = &s->keys[i];
    jsval v = JSON_READ;
    if (*(const u16*)(MEM + obj + 6) == shape) {
      const u8* const values = MEM + *(const u32*)(MEM + obj + 12);
      v = (jsval){ *(const f64*)(values + k->value_at), values[k->type_at] };
    }
    if (p >= json_end) p = json_grow(p, 0);
    const u64 at = (u64)(p - json_buf), more = json.more;
    p = json_member(json_key_name(p, k, level + 1), (jsval){ obj, ${TYPES.object} }, (jsval){ k->key, k->key_type }, v, level + 1);
    if (p) *p++ = ',';
      else { p = json_buf + at; json.more = more; }
  }
  return json_close(p, '}', level);
}
static PORF_NOINLINE u8* json_object(u8* p, u32 obj, const json_shape* s, u32 level) {
  volatile u32 keep = obj;
  json_open(obj);
  const u32 count = s->count, ran = json_ran, shape = *(const u16*)(MEM + obj + 6);
  const u8* const values = MEM + *(const u32*)(MEM + obj + 12);
  *p++ = '{';
  for (u32 i = 0; i < count; i++) {
    const json_key* const k = &s->keys[i];
    const u32 type = values[k->type_at];
    const f64 v = *(const f64*)(values + k->value_at);
    if (type == ${TYPES.undefined} || type == ${TYPES.symbol}) continue;
    if (__builtin_expect(p >= json_end, 0)) p = json_grow(p, 0);
    const u64 at = (u64)(p - json_buf), more = json.more;
    p = json_key_name(p, k, level + 1);
    if (type == ${TYPES.number}) p = json_number(p, v);
    else if (type == ${TYPES.bytestring}) p = json_text(p, JSON_TEXT(v, type));
    else if (type == ${TYPES.boolean}) p = json_bool(p, v != 0);
    else if (type == ${TYPES.object} && v == 0) p = json_null(p);
    else {
      p = json_member(p, (jsval){ obj, ${TYPES.object} }, (jsval){ k->key, k->key_type }, (jsval){ v, type }, level + 1);
      if (p) *p++ = ',';
        else { p = json_buf + at; json.more = more; }
      if (json_ran != ran) return json_members(p, obj, shape, s, i + 1, level);
      continue;
    }
    *p++ = ',';
  }
  return json_close(p, '}', level);
}
// an array from its element i on. they are read as they come
static PORF_NOINLINE u8* json_rest(u8* p, u32 arr, u32 i, u32 level) {
  volatile u32 keep = arr;
  json_open(arr);
  const u32 n = (u32)PORF_ARR_LEN(arr), lined = json.gap_n;
  while (i < n) {
    // only user code can change it
    const u32 ran = json_ran, has = (u32)(PORF_ARR_LEN(arr) < PORF_ARR_CAP(arr) ? PORF_ARR_LEN(arr) : PORF_ARR_CAP(arr));
    const jsbits* const x = (const jsbits*)(MEM + PORF_ARR_ENT(arr));
    do {
      if (__builtin_expect(p >= json_end, 0)) p = json_grow(p, 0);
      if (lined) p = json_line(p, level + 1);
      const jsbits b = i < has ? x[i] : 0;
      if (b - 1 < JV_PATTERN - 1) p = json_number(p, porf_bits_to_f64(b));
      else if (b >> 32 == (JV_PATTERN | ${TYPES.bytestring}ull << 43) >> 32) p = json_text(p, b);
      else if (b >> 32 == (JV_PATTERN | ${TYPES.array}ull << 43) >> 32 && json_arrays == json_now && !PORF_ARR_UNDERLYING((u32)b)) p = json_array(p, (u32)b, level + 1);
      else if (b == JV_ZERO_BITS) *p++ = '0';
      else {
        const u64 at = (u64)(p - json_buf);
        const jsval v = !b ? porf_arr_plain(arr) ? JV_UNDEFINED : JSON_READ : porf_unpack(b);
        p = json_member(p, (jsval){ arr, ${TYPES.array} }, porf_box_num(i), v, level + 1);
        if (!p) p = json_null(json_buf + at);
      }
      *p++ = ',';
    } while (++i < n && json_ran == ran);
  }
  return json_close(p, ']', level);
}
// numbers in a row need less
static PORF_NOINLINE u8* json_array(u8* p, u32 arr, u32 level) {
  PORF_STACK();
  const u32 n = (u32)PORF_ARR_LEN(arr);
  const u32 has = json.gap_n ? 0 : (u32)(PORF_ARR_LEN(arr) < PORF_ARR_CAP(arr) ? PORF_ARR_LEN(arr) : PORF_ARR_CAP(arr));
  const jsbits* const x = (const jsbits*)(MEM + PORF_ARR_ENT(arr));
  *p++ = '[';
  u32 i = 0;
  for (; i < has && x[i] - 1 < JV_PATTERN - 1; i++) {
    if (__builtin_expect(p >= json_end, 0)) p = json_grow(p, 0);
    p = json_number(p, porf_bits_to_f64(x[i]));
    *p++ = ',';
  }
  if (i < n) return json_rest(p, arr, i, level);
  p -= n != 0;
  *p = ']';
  return p + 1;
}
// one with a replacer or a proxy of one. it is open already, as in json_list
static PORF_NOINLINE u8* json_elements(u8* p, jsval of, f64 n, u32 level) {
  volatile u32 keep = (u32)of.val;
  *p++ = '[';
  for (f64 i = 0; i < n; i++) {
    if (p >= json_end) p = json_grow(p, 0);
    if (json.gap_n) p = json_line(p, level + 1);
    const u64 at = (u64)(p - json_buf);
    const jsval v = of.type == ${TYPES.array} && porf_arr_has_own((u32)of.val, (u32)i) ? porf_arr_get((u32)of.val, (u32)i) : JSON_READ;
    p = json_member(p, of, porf_box_num(i), v, level + 1);
    if (!p) p = json_null(json_buf + at);
    *p++ = ',';
  }
  return json_close(p, ']', level);
}
// the value of an own property when it is found right after the last one
static inline jsval json_next(u32 obj, jsval key, u32* next) {
  const u8* const values = MEM + *(const u32*)(MEM + obj + 12);
  const u32 at = (u32)key.val;
  if (*(const u16*)(MEM + obj + 6)) {
    const json_shape* const s = json_shape_of(obj);
    for (u32 n = s->count, i = *next; n; n--) {
      const json_key* const k = &s->keys[i < s->count ? i : 0];
      i = (u32)(k - s->keys) + 1;
      if (k->key != at || k->key_type != key.type) continue;
      *next = i;
      return (jsval){ *(const f64*)(values + k->value_at), values[k->type_at] };
    }
    return JSON_READ;
  }
  // of a dictionary, 20 bytes each: hash, key, value, flags, type of the value and of the key
  const u32 size = *(const u32*)(MEM + obj);
  for (u32 i = *next; i < size && i < *next + 8; i++) {
    const u8* const e = values + (u64)i * 20;
    if (*(const u32*)(e + 4) != at || e[18] != (u8)key.type) continue;
    *next = i + 1;
    if (e[16] & 1) break;
    f64 v;
    memcpy(&v, e + 8, 8);
    return (jsval){ v, e[17] };
  }
  return JSON_READ;
}
static PORF_NOINLINE u8* json_list(u8* p, jsval of, u32 keys, u32 level) {
  volatile u32 keep[2] = { keys, (u32)of.val };
  const u32 n = (u32)PORF_ARR_LEN(keys);
  u32 next = 0;
  *p++ = '{';
  for (u32 i = 0; i < n; i++) {
    const jsval key = porf_arr_get(keep[0], i), v = of.type == ${TYPES.object} ? json_next((u32)of.val, key, &next) : JSON_READ;
    if (p >= json_end) p = json_grow(p, 0);
    const u64 at = (u64)(p - json_buf), more = json.more;
    p = json_member(json_name(p, key, level + 1), of, key, v, level + 1);
    if (p) *p++ = ',';
      else { p = json_buf + at; json.more = more; }
  }
  return json_close(p, '}', level);
}
static u8* json_raw(u8* p, jsbits s) {
  const u32 n = JSON_LEN(s), wide = JSON_WIDE(s);
  if (json_end - p < (i64)n * 2 + 8) p = json_grow(p, (u64)n * 2 + 8);
  if (wide) { *p = 2; memcpy(p + 1, &n, 4); p += 5; json.more += 5 + (u64)n; }
  memcpy(p, JSON_CHARS(s), (size_t)n << wide);
  return p + ((u64)n << wide);
}
// a value after its toJSON and the replacer
static PORF_NOINLINE u8* json_ready(u8* p, jsval v, u32 level) {
  const u32 type = (u32)v.type, ptr = (u32)v.val;
  if ((type | 128) == ${TYPES.bytestring}) return json_text(p, JSON_TEXT(ptr, type));
  if (type == ${TYPES.number}) return json_num(p, v.val);
  if (type == ${TYPES.boolean}) return json_bool(p, v.val != 0);
  if (type == ${TYPES.undefined} || type == ${TYPES.symbol} || type == ${TYPES.function}) return NULL;
  if (type == ${TYPES.object} && !ptr) return json_null(p);
  if (type == ${TYPES.array} && json.mode != 2) return json_array(p, ptr, level);
  if (type == ${TYPES.object} && json.mode != 1 && json_shaped(ptr)) {
    const json_shape* const s = json_shape_of(ptr);
    if (!json.mode) return json_object(p, ptr, s, level);
    json_open(ptr);
    *p++ = '{';
    return json_members(p, ptr, *(const u16*)(MEM + ptr + 6), s, 0, level);
  }
  json_open(ptr);
  const u64 at = json_leave(p);
  const json_state was = json;
  const jsval parts = ${call('__Porffor_json_parts')}(v, json.keys);
  p = json_back(&was, at);
  if (parts.type == ${TYPES.number}) return json_elements(p, v, parts.val, level);
  if (parts.type == ${TYPES.array}) return json_list(p, v, (u32)parts.val, level);
  json.depth--;
  return json_raw(p, porf_pack(parts));
}
// what can run user code
static PORF_NOINLINE u8* json_slow(u8* p, jsval of, jsval key, jsval v, u32 level) {
  const u32 type = (u32)v.type, ptr = (u32)v.val;
  if (type == ${TYPES.__porffor_rope}) return json_member(p, of, key, porf_rope_flat(v), level);
  if (json.mode != 2) {
    if (type == ${TYPES.undefined} || type == ${TYPES.symbol}) return NULL;
    u32* clean = NULL;
    if (type == ${TYPES.array} && !PORF_ARR_UNDERLYING(ptr)) clean = &json_arrays;
    if (type == ${TYPES.object} && json_shaped(ptr) && !json_shape_of(ptr)->to_json) clean = &json_shape_of(ptr)->clean;
    if (clean && ${call('__Porffor_json_clean')}(v)) {
      json_look();
      *clean = json_now;
      return json_ready(p, v, level);
    }
  }
  const u64 at = json_leave(p);
  const json_state was = json;
  v = type == 255 ? ${call('__Porffor_json_read')}(of, key, json.replacer) : ${call('__Porffor_json_getValue')}(of, key, v, json.replacer);
  return json_ready(json_back(&was, at), v, level);
}
// NULL when it has no text. level: how deep its own brackets are
static PORF_NOINLINE u8* json_member(u8* p, jsval of, jsval key, jsval v, u32 level) {
  PORF_STACK();
  const u32 type = (u32)v.type, ptr = (u32)v.val;
  if (json.mode == 2) return json_slow(p, of, key, v, level);
  if (type == ${TYPES.object}) {
    if (!ptr) return json_null(p);
    const json_shape* const s = json_known(ptr);
    if (!s) return json_slow(p, of, key, v, level);
    if (!json.mode) return json_object(p, ptr, s, level);
    json_open(ptr);
    return json_list(p, v, (u32)json.keys.val, level);
  }
  if (type == ${TYPES.array} && json_arrays == json_now && !PORF_ARR_UNDERLYING(ptr)) return json_array(p, ptr, level);
  if ((type | 128) == ${TYPES.bytestring}) return json_text(p, JSON_TEXT(ptr, type));
  if (type == ${TYPES.number}) return json_num(p, v.val);
  if (type == ${TYPES.boolean}) return json_bool(p, v.val != 0);
  return json_slow(p, of, key, v, level);
}
// something without a layout in an object that has one
static u8* json_inside(u8* p, jsbits x, jsbits key, u32 level) {
  json_look();
  return json_member(p, JV_UNDEFINED, porf_unpack(key), porf_unpack(x), level);
}
// ready: value has been through its toJSON and the replacer. undefined when it has no text
static jsval porf_json_stringify(jsval value, i32 ready, jsval replacer, jsval keys, jsval space) {
  PORF_STACK();
  volatile jsval keep[3];
  keep[0] = value; keep[1] = replacer; keep[2] = keys;
  const u64 at = json_start();
  json.mode = replacer.type != ${TYPES.undefined} ? 2 : keys.type != ${TYPES.undefined};
  json.replacer = replacer;
  json.keys = keys;
  if (space.type != ${TYPES.undefined}) json_gap(porf_pack(space));
  json_look();
  u8* const p = ready ? json_ready(json_buf + at, value, 0) : json_member(json_buf + at, JV_UNDEFINED, (jsval){ 0, ${TYPES.bytestring} }, value, 0);
  (void)keep[0].val;
  return p ? porf_unpack(json_finish(p, at)) : JV_UNDEFINED;
}
`;

// call: the c name of a built-in. all: for more than objects with a layout
export default (call, all) => BASE(call) + (all ? ALL(call) : '') + '// @file\n';
