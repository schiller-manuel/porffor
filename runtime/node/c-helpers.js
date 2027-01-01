// native helpers shared by the node builtins
Porffor.c`
#include <errno.h>
#include <fcntl.h>
#include <sys/resource.h>
#include <sys/utsname.h>

// TYPES.number, TYPES.string, TYPES.bytestring, TYPES.array, TYPES.arraybuffer, TYPES.sharedarraybuffer, TYPES.dataview
#define PORF_NODE_NUMBER 1
#define PORF_NODE_STRING 67
#define PORF_NODE_BYTESTRING 195
#define PORF_NODE_ARRAY 72
#define PORF_NODE_ARRAYBUFFER 13
#define PORF_NODE_SHAREDARRAYBUFFER 14
#define PORF_NODE_DATAVIEW 15
// TYPES.uint8clampedarray to TYPES.float64array, those from the float16array on have no whole numbers
#define PORF_NODE_UINT8CLAMPEDARRAY 80
#define PORF_NODE_UINT8ARRAY 81
#define PORF_NODE_FLOAT16ARRAY 89
#define PORF_NODE_FLOAT64ARRAY 91

// the top bit of every byte, and what is set in units that are not ascii
#define PORF_NODE_HIGH 0x8080808080808080ull
#define PORF_NODE_WIDE_HIGH 0xff80ff80ff80ff80ull

extern char **environ;

// how many bytes are ascii before the first that is not
static size_t porf_node_ascii(const u8 *s, size_t len) {
  size_t i = 0;
  if (len < 8) {
    while (i < len && s[i] < 0x80) i++;
    return i;
  }
  for (u64 x[8]; i + 64 <= len; i += 64) {
    memcpy(x, s + i, 64);
    if ((x[0] | x[1] | x[2] | x[3] | x[4] | x[5] | x[6] | x[7]) & PORF_NODE_HIGH) break;
  }
  u64 x;
  for (; i + 8 <= len; i += 8) {
    memcpy(&x, s + i, 8);
    x &= PORF_NODE_HIGH;
    if (x) return i + (__builtin_ctzll(x) >> 3);
  }
  // the last word overlaps with what is known to be ascii
  memcpy(&x, s + len - 8, 8);
  x &= PORF_NODE_HIGH;
  return x ? len - 8 + (__builtin_ctzll(x) >> 3) : len;
}

// the same for the text of a js string. its length is read as well if it is shorter than a word, that is ascii too
static size_t porf_node_text_ascii(const u8 *b, u32 n) {
  if (n >= 8) return porf_node_ascii(b, n);
  u64 x = 0;
  if (n >= 4) memcpy(&x, b + n - 8, 8);
    else memcpy((u8*)&x + 4, b + n - 4, 4);
  x &= PORF_NODE_HIGH;
  return x == 0 ? n : n - 8 + (__builtin_ctzll(x) >> 3);
}

// utf-8 length of a js string
static size_t porf_node_utf8_len(jsval v) {
  const u32 ptr = porf_jv_ptr(v), n = *(u32*)(MEM + ptr);
  const u8 *b = (const u8*)(MEM + ptr + 4);
  size_t len = n;
  if (porf_jv_type(v) == PORF_NODE_BYTESTRING) {
    u32 i = (u32)porf_node_text_ascii(b, n);
    for (u64 x; i + 8 <= n; i += 8) {
      memcpy(&x, b + i, 8);
      len += (size_t)(((x & PORF_NODE_HIGH) >> 7) * 0x0101010101010101ull >> 56);
    }
    for (; i < n; i++) len += b[i] >> 7;
    return len;
  }
  if (n == 0) return 0;
  // one byte more from 0x80 and from 0x800 on, but a surrogate pair only takes four
  const u16 *w = (const u16*)b;
#ifdef __TINYC__
  len += (w[0] > 0x7f) + (w[0] > 0x7ff);
  for (u32 i = 1; i < n;) {
    const u32 end = n - i > 8192 ? i + 8192 : n;
    int16_t more = 0;
    for (; i < end; i++) more += (w[i] > 0x7f) + (w[i] > 0x7ff) - (((w[i - 1] & 0xfc00) == 0xd800) & ((w[i] & 0xfc00) == 0xdc00)) * 2;
    len += more;
  }
#else
  typedef u16 units __attribute__((vector_size(16)));
  static const units places = { 0, 1, 2, 3, 4, 5, 6, 7 };
  for (u32 i = 0; i < n;) {
    units two = { 0 }, three = { 0 };
    for (const u32 end = n - i > 1u << 18 ? i + (1u << 18) : n; i < end; i += 8) {
      // texts can be read past their end, and before the first unit comes the length
      units x, before;
      memcpy(&x, w + i, 16);
      memcpy(&before, w + i - 1, 16);
      if (n - i < 8) x &= (units)(places < (u16)(n - i));
      // no more bytes for the second half of a pair
      x &= (units)(((before - 0xd800) | (x - 0xdc00)) > 0x3ff);
      two -= (units)(x > 0x7f);
      three -= (units)(x > 0x7ff);
    }
    for (int k = 0; k < 8; k++) len += (u32)two[k] + three[k];
  }
#endif
  return len;
}

// all of a js string as utf-8 into out, where it fits into room, returns the length
static size_t porf_node_utf8_write(jsval v, u8 *out, size_t room) {
  const u32 ptr = porf_jv_ptr(v), n = *(u32*)(MEM + ptr);
  const u8 *b = (const u8*)(MEM + ptr + 4);
  u8 *o = out;
  // one byte for every unit, so all of it is ascii
  if (room == n) {
    if (porf_jv_type(v) == PORF_NODE_BYTESTRING) porf_copy(out, b, n);
      else for (u32 i = 0; i < n; i++) out[i] = (u8)((const u16*)b)[i];
    return n;
  }
  // eight units take eight bytes or more, so what comes before the first other one can be written as eight
  if (porf_jv_type(v) == PORF_NODE_BYTESTRING) {
    size_t i = porf_node_text_ascii(b, n);
    porf_copy(o, b, i);
    o += i;
    while (i < n) {
      if (n - i >= 8) {
        u64 x;
        memcpy(&x, b + i, 8);
        memcpy(o, &x, 8);
        x &= PORF_NODE_HIGH;
        const u32 run = x == 0 ? 8 : __builtin_ctzll(x) >> 3;
        i += run;
        o += run;
        if (x == 0) continue;
      } else if (b[i] < 0x80) {
        *o++ = b[i++];
        continue;
      }
      *o++ = 0xc0 | b[i] >> 6;
      *o++ = 0x80 | (b[i++] & 0x3f);
    }
    return o - out;
  }

  const u16 *w = (const u16*)b;
  for (u32 i = 0; i < n;) {
    if (n - i >= 8) {
      u64 x[2];
      memcpy(x, w + i, 16);
      if (((x[0] | x[1]) & PORF_NODE_WIDE_HIGH) == 0) {
        u8 bytes[8];
        for (i32 k = 0; k < 8; k++) bytes[k] = (u8)w[i + k];
        memcpy(o, bytes, 8);
        i += 8;
        o += 8;
        continue;
      }
    }
    for (const u32 stop = n - i >= 8 ? i + 8 : n; i < stop;) {
      u32 c = w[i++];
      if (c < 0x80) {
        *o++ = c;
        continue;
      }
      if (c < 0x800) {
        *o++ = 0xc0 | c >> 6;
        *o++ = 0x80 | (c & 0x3f);
        continue;
      }
      if ((c & 0xf800) == 0xd800) {
        if (c < 0xdc00 && i < n && (w[i] & 0xfc00) == 0xdc00) {
          c = 0x10000 + ((c - 0xd800) << 10) + (w[i++] - 0xdc00);
          *o++ = 0xf0 | c >> 18;
          *o++ = 0x80 | (c >> 12 & 0x3f);
          *o++ = 0x80 | (c >> 6 & 0x3f);
          *o++ = 0x80 | (c & 0x3f);
          continue;
        }
        c = 0xfffd;
      }
      *o++ = 0xe0 | c >> 12;
      *o++ = 0x80 | (c >> 6 & 0x3f);
      *o++ = 0x80 | (c & 0x3f);
    }
  }
  return o - out;
}

// js string as utf-8 into out, whole characters while they fit, *read gets the code units used
static size_t porf_node_utf8_into(jsval v, u8 *out, size_t cap, u32 *read) {
  const u32 ptr = porf_jv_ptr(v), n = *(u32*)(MEM + ptr);
  if ((size_t)n * 3 <= cap || (n <= cap && porf_node_utf8_len(v) <= cap)) {
    if (read) *read = n;
    return porf_node_utf8_write(v, out, cap);
  }

  const u8 *b = (const u8*)(MEM + ptr + 4);
  const u16 *w = porf_jv_type(v) == PORF_NODE_BYTESTRING ? NULL : (const u16*)b;
  size_t p = 0;
  u32 i = 0;
  for (; i < n; i++) {
    // runs of ascii copy straight across, a word at a time
    if (w) {
      for (u64 x; i + 4 <= n && p + 4 <= cap && (memcpy(&x, w + i, 8), (x & PORF_NODE_WIDE_HIGH) == 0); i += 4, p += 4) {
        out[p] = (u8)x; out[p + 1] = (u8)(x >> 16); out[p + 2] = (u8)(x >> 32); out[p + 3] = (u8)(x >> 48);
      }
    } else {
      for (u64 x; i + 8 <= n && p + 8 <= cap && (memcpy(&x, b + i, 8), (x & PORF_NODE_HIGH) == 0); i += 8, p += 8) memcpy(out + p, &x, 8);
    }
    if (i >= n) break;
    u32 c = w ? w[i] : b[i];
    if (c < 0x80) {
      if (p == cap) break;
      out[p++] = c;
      continue;
    }
    u32 units = 1;
    if (w && c >= 0xd800 && c < 0xdc00 && i + 1 < n && (w[i + 1] & 0xfc00) == 0xdc00) {
      c = 0x10000 + ((c - 0xd800) << 10) + (w[i + 1] - 0xdc00);
      units = 2;
    } else if (w && c >= 0xd800 && c < 0xe000) c = 0xfffd;
    const size_t size = c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
    if (p + size > cap) break;
    if (size == 2) { out[p++] = 0xc0 | c >> 6; out[p++] = 0x80 | (c & 0x3f); }
      else if (size == 3) { out[p++] = 0xe0 | c >> 12; out[p++] = 0x80 | (c >> 6 & 0x3f); out[p++] = 0x80 | (c & 0x3f); }
      else { out[p++] = 0xf0 | c >> 18; out[p++] = 0x80 | (c >> 12 & 0x3f); out[p++] = 0x80 | (c >> 6 & 0x3f); out[p++] = 0x80 | (c & 0x3f); }
    i += units - 1;
  }
  if (read) *read = i;
  return p;
}

// js string -> malloc'd nul-terminated utf-8
static char *porf_node_bytes(jsval v, size_t *len) {
  const size_t n = porf_node_utf8_len(v);
  char *out = malloc(n + 1);
  out[porf_node_utf8_write(v, (u8*)out, n)] = 0;
  if (len) *len = n;
  return out;
}

// the first n code units of a js string as bytes (latin1)
static void porf_node_latin1_write(jsval v, u8 *out, u32 n) {
  const u8 *b = (const u8*)(MEM + porf_jv_ptr(v) + 4);
  if (porf_jv_type(v) == PORF_NODE_BYTESTRING) porf_copy(out, b, n);
    else for (u32 i = 0; i < n; i++) out[i] = (u8)((const u16*)b)[i];
}

// typed array data
static char *porf_node_u8(jsval v) {
  return (char*)(MEM + *(u32*)(MEM + porf_jv_ptr(v) + 4) + 4);
}

// the value of a digit, 255 for other characters; made of sums and selects so that loops become vectors
static inline u8 porf_node_hex(u8 c) {
  const u8 digit = c - '0', letter = (u8)((c | 32) - 'a');
  return digit < 10 ? digit : letter < 6 ? letter + 10 : 255;
}
static inline u8 porf_node_base64(u8 c, u8 minus, u8 line) {
  const u8 up = c - 'A', low = c - 'a', digit = c - '0';
  return (up < 26 ? up : 255) & (low < 26 ? low + 26 : 255) & (digit < 10 ? digit + 52 : 255) & (((c == '+') | (c == minus)) ? 62 : 255) & (((c == '/') | (c == line)) ? 63 : 255);
}
// tab, line feed, form feed, carriage return, space
static inline int porf_node_space(u32 c) {
  return c == 32 || (c >= 9 && c <= 13 && c != 11);
}

// the first len characters of a text in base64 -> bytes, as many as fit; gives how many that were
// either alphabet, others are skipped, stops at =; strict: only the usual one and white space, -1 for others, -2 if a single digit is left
static i64 porf_node_from_base64(jsval s, u32 len, u8 *start, const u8 *end, const int strict) {
  // each character's value + 1
  static const u8 values[256] = {
    ['+'] = 63, ['-'] = 63, ['/'] = 64, ['_'] = 64,
    ['0'] = 53, 54, 55, 56, 57, 58, 59, 60, 61, 62,
    ['A'] = 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26,
    ['a'] = 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52
  };
  const u8 *b = (const u8*)(MEM + porf_jv_ptr(s) + 4);
  const u16 *w = porf_jv_type(s) == PORF_NODE_BYTESTRING ? NULL : (const u16*)b;
  const u8 minus = strict ? '+' : '-', line = strict ? '/' : '_';
  u8 *p = start, digits[260];
  u32 have = 0;
  for (u32 i = 0; i < len && have < 4 && (strict || p < end);) {
    // up to 256 characters at a time, 255 for those that are skipped
    u8 *const to = digits + have, bad = 0;
    const u32 m = len - i < 256 ? len - i : 256, wide = w ? 0 : m & ~15u;
    for (u32 k = 0; k < wide; k++) bad |= to[k] = porf_node_base64(b[i + k], minus, line);
    for (u32 k = wide; k < m; k++) {
      const u32 c = w ? w[i + k] : b[i + k];
      bad |= to[k] = c < 256 && !(strict && (c == '-' || c == '_')) ? (u8)(values[c] - 1) : 255;
    }
    u32 kept = m;
    if (bad & 128) {
      kept = 0;
      for (u32 k = 0; k < m;) {
        u64 eight = ~0ull;
        if (m - k >= 8) memcpy(&eight, to + k, 8);
        if (!(eight & 0x8080808080808080ull)) {
          memcpy(to + kept, &eight, 8);
          kept += 8;
          k += 8;
          continue;
        }
        for (const u32 stop = m - k < 8 ? m : k + 8; k < stop; k++) {
          const u32 c = w ? w[i + k] : b[i + k];
          if (strict && to[k] > 127 && !porf_node_space(c)) return -1;
          if (c == '=') {
            len = 0;
            k = m;
            break;
          }
          to[kept] = to[k];
          kept += to[k] < 128;
        }
      }
    }
    i += m;
    have += kept;
    const u32 room = (u32)((end - p) / 3), groups = have / 4 < room ? have / 4 : room;
    u8 *restrict out = p;
    for (u32 k = 0; k < groups; k++) {
      const u8 one = digits[k * 4], two = digits[k * 4 + 1], three = digits[k * 4 + 2], four = digits[k * 4 + 3];
      out[k * 3] = (u8)(one << 2 | two >> 4);
      out[k * 3 + 1] = (u8)(two << 4 | three >> 2);
      out[k * 3 + 2] = (u8)(three << 6 | four);
    }
    p += groups * 3;
    have -= groups * 4;
    memmove(digits, digits + groups * 4, 4);
  }
  if (strict && have == 1) return -2;
  if (have > 1 && p < end) *p++ = (u8)(digits[0] << 2 | digits[1] >> 4);
  if (have > 2 && p < end) *p++ = (u8)(digits[1] << 4 | digits[2] >> 2);
  return p - start;
}

// bytes in base64, url: with its alphabet and without = at the end
static inline u8 porf_node_letter(u8 v, u8 last, u8 lastBut) {
  return (u8)(v + 65 + (v > 25 ? 6 : 0) - (v > 51 ? 75 : 0) - (v > 61 ? lastBut : 0) + (v > 62 ? last : 0));
}
static jsval porf_node_to_base64(const u8 *in, u32 n, int url) {
  static const char both[2][65] = { "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_" };
  const char *const letters = both[url];
  const u32 left = n % 3, wide = n / 3 & ~15u, s = porf_bstr_new(n / 3 * 4 + (left == 0 ? 0 : url ? left + 1 : 4));
  const u8 last = url ? 49 : 3, lastBut = url ? 13 : 15;
  u8 *restrict to = MEM + s + 4;
  for (u32 i = 0; i < wide; i++) {
    const u8 a = in[i * 3], b = in[i * 3 + 1], c = in[i * 3 + 2];
    to[i * 4] = porf_node_letter(a >> 2, last, lastBut);
    to[i * 4 + 1] = porf_node_letter((u8)((a & 3) << 4 | b >> 4), last, lastBut);
    to[i * 4 + 2] = porf_node_letter((u8)((b & 15) << 2 | c >> 6), last, lastBut);
    to[i * 4 + 3] = porf_node_letter(c & 63, last, lastBut);
  }
  for (u32 i = wide; i < n / 3; i++) {
    const u32 bits = (u32)in[i * 3] << 16 | (u32)in[i * 3 + 1] << 8 | in[i * 3 + 2];
    to[i * 4] = letters[bits >> 18];
    to[i * 4 + 1] = letters[bits >> 12 & 63];
    to[i * 4 + 2] = letters[bits >> 6 & 63];
    to[i * 4 + 3] = letters[bits & 63];
  }
  if (left) {
    const u32 bits = (u32)in[n - left] << 16 | (left > 1 ? (u32)in[n - 1] << 8 : 0);
    to += n / 3 * 4;
    to[0] = letters[bits >> 18];
    to[1] = letters[bits >> 12 & 63];
    if (left > 1) to[2] = letters[bits >> 6 & 63];
    for (u32 k = left + 1; k < 4 && !url; k++) to[k] = '=';
  }
  return porf_box((f64)s, PORF_NODE_BYTESTRING);
}

// how many bytes a Uint8Array has now, -1 for others, detached ones and those that end outside of their buffer
static i32 porf_node_size(jsval v) {
  if (porf_jv_type(v) != PORF_NODE_UINT8ARRAY) return -1;
  // the buffer starts with its length, which is -1 once detached
  const i32 *view = (const i32*)(MEM + porf_jv_ptr(v)), n = view[0], all = *(const i32*)(MEM + (u32)(view[1] - view[2] - 4));
  if (n >= 0 || all < 0) return all < 0 ? -1 : n;
  // -1 goes to the end of the buffer, -2 - length can get outside of it
  const i32 rest = all - view[2], size = n == -1 ? rest : -2 - n;
  return size <= rest && rest >= 0 ? size : -1;
}

// the same for C that takes any length, none instead of -1
static inline u32 porf_node_length(jsval v) {
  const i32 n = porf_node_size(v);
  return n < 0 ? 0 : (u32)n;
}

// how many bytes any view or buffer has and where they are, -1 for other values, none for detached ones
static i32 porf_node_source(jsval v, const u8 **bytes) {
  const u32 type = (u32)porf_jv_type(v), typed = type - PORF_NODE_UINT8CLAMPEDARRAY;
  const i32 *const view = (const i32*)(MEM + porf_jv_ptr(v));
  *bytes = NULL;
  if (type == PORF_NODE_ARRAYBUFFER || type == PORF_NODE_SHAREDARRAYBUFFER) {
    *bytes = (const u8*)(view + 2);
    return view[0] < 0 ? 0 : view[0];
  }
  if (typed > PORF_NODE_FLOAT64ARRAY - PORF_NODE_UINT8CLAMPEDARRAY && type != PORF_NODE_DATAVIEW) return -1;
  *bytes = (const u8*)porf_node_u8(v);
  // the bytes of an element as a power of two, two bits for each kind
  const u32 shift = type == PORF_NODE_DATAVIEW ? 0 : 0xe7e940u >> typed * 2 & 3;
  const i64 all = *(const i32*)(MEM + (u32)(view[1] - view[2] - 4)), rest = all - view[2];
  if (all < 0 || rest < 0) return 0;
  if (view[0] == -1) return (i32)(rest >> shift << shift);
  const i64 n = (i64)(view[0] < 0 ? -2 - view[0] : view[0]) << shift;
  return n > rest ? 0 : (i32)n;
}

// how many of them can be written, -2 where the memory can't change
static i32 porf_node_room(jsval v) {
  const i32 n = porf_node_size(v), *view = (const i32*)(MEM + porf_jv_ptr(v));
  // an immutable buffer has this maximum length, its views a length below 0
  return n > 0 && view[0] < 0 && *(const i32*)(MEM + (u32)(view[1] - view[2])) == 0x7ffffffe ? -2 : n;
}

// where n bytes of a Uint8Array are, NULL unless all of them are there (and can change)
static u8 *porf_node_span(jsval v, f64 at, f64 n, int write) {
  return at >= 0 && n >= 0 && at + n <= (write ? porf_node_room(v) : porf_node_size(v)) ? (u8*)porf_node_u8(v) + (size_t)at : NULL;
}

// the same for a number at any offset, NULL also where that isn't a whole number
static u8 *porf_node_at(jsval v, jsval offset, u32 size, int write) {
  const f64 at = porf_jv_val(offset);
  u8 *p = porf_jv_type(offset) == PORF_NODE_NUMBER ? porf_node_span(v, at, size, write) : NULL;
  return p != NULL && at == (u32)at ? p : NULL;
}

// a view of n bytes, inheriting from what another one without own properties does
static jsval porf_node_view(jsval like, u32 n, u32 data, u32 offset) {
  const u32 type = (u32)porf_jv_type(like), out = porf_alloc(16, type);
  u32 *view = (u32*)(MEM + out);
  view[0] = n;
  view[1] = data;
  view[2] = offset;
  view[3] = ((u32*)(MEM + porf_jv_ptr(like)))[3];
  return porf_box((f64)out, type);
}

// the same with bytes of its own, which are cleared unless all of them get written
static jsval porf_node_make(jsval like, size_t n, int clear) {
  const u32 buffer = porf_alloc((u32)n + 8, clear ? 0 : PORF_NODE_BYTESTRING);
  ((u32*)(MEM + buffer))[0] = (u32)n;
  ((u32*)(MEM + buffer))[1] = 0x7fffffff;
  return porf_node_view(like, (u32)n, buffer + 4, 0);
}

// n bytes of a Uint8Array from start on in the same memory, undefined where that needs more checks
static jsval porf_node_part(jsval like, jsval v, f64 start, f64 n) {
  const u32 *view = (const u32*)(MEM + porf_jv_ptr(v));
  if (!(start >= 0 && n >= 0 && start + n <= porf_node_size(v)) || (i32)view[0] < 0) return JV_UNDEFINED;
  return porf_node_view(like, (u32)n, view[1] + (u32)start, view[2] + (u32)start);
}

// a copy of a Uint8Array, undefined likewise
static jsval porf_node_copy(jsval like, jsval v) {
  const i32 n = porf_node_size(v);
  if (n < 0) return JV_UNDEFINED;
  const jsval out = porf_node_make(like, (size_t)n, 0);
  porf_copy((u8*)porf_node_u8(out), (const u8*)porf_node_u8(v), (size_t)n);
  return out;
}

// js string -> its utf-8 in a view like another one
static jsval porf_node_encode(jsval like, jsval v) {
  const size_t n = porf_node_utf8_len(v);
  const jsval out = porf_node_make(like, n, 0);
  porf_node_utf8_write(v, (u8*)porf_node_u8(out), n);
  return out;
}

// where the n bytes of a needle start in the size bytes at h, from i on and at a multiple of step, -1 for nowhere
static i64 porf_node_find(const u8 *h, i64 size, const u8 *needle, i64 n, i64 i, i64 step) {
  const i64 last = size - n;
  const u8 first = needle[0], end = needle[n - 1];
#ifndef __TINYC__
  // 16 places at once that have the first and the last byte
  typedef u8 bytes16 __attribute__((vector_size(16)));
  typedef u16 units8 __attribute__((vector_size(16)));
  typedef u8 bytes8 __attribute__((vector_size(8)));
  if (last - i >= 15) for (i32 none = 0, most = 4;; i = i + 16 > last - 15 ? last - 15 : i + 16) {
    bytes16 a, b;
    memcpy(&a, h + i, 16);
    memcpy(&b, h + i + n - 1, 16);
    const bytes8 found = __builtin_convertvector((units8)(((a ^ first) | (b ^ end)) == (bytes16){ 0 }) >> 4, bytes8);
    u64 x;
    memcpy(&x, &found, 8);
    none = x == 0 ? none + 1 : 0;
    for (x &= 0x1111111111111111ull; x != 0; x &= x - 1) {
      const i64 at = i + (__builtin_ctzll(x) >> 2);
      if (at % step == 0 && memcmp(h + at, needle, (size_t)n) == 0) return at;
    }
    if (i == last - 15) return -1;
    // faster where the first byte is rare
    if (none == most) {
      const u8 *p = memchr(h + i + 16, first, (size_t)(last - i - 15));
      if (p == NULL) return -1;
      none = 0;
      if (p - h - i < 80) most *= 2;
      i = p - h - 16;
    }
  }
#endif
  for (; i <= last; i++) if (h[i] == first && h[i + n - 1] == end && i % step == 0 && memcmp(h + i, needle, (size_t)n) == 0) return i;
  return -1;
}

// turns the bytes of each number around; a loop for each size, since those become vectors
static inline __attribute__((always_inline)) void porf_node_turn(u8 *p, size_t length, i32 size) {
  for (const u8 *end = p + length; p < end; p += size) {
    for (i32 i = 0, k = size - 1; i < k; i++, k--) {
      const u8 byte = p[i];
      p[i] = p[k];
      p[k] = byte;
    }
  }
}
static void porf_node_swap(u8 *p, size_t length, i32 size) {
  if (size == 2) porf_node_turn(p, length, 2);
    else if (size == 4) porf_node_turn(p, length, 4);
    else porf_node_turn(p, length, 8);
}

// next code point of utf-8, invalid sequences become U+FFFD
static u32 porf_node_utf8_next(const u8 *s, size_t len, size_t *i) {
  const u8 b = s[(*i)++];
  if (b < 0x80) return b;
  const i32 n = b >= 0xf0 ? 3 : b >= 0xe0 ? 2 : b >= 0xc2 ? 1 : 0;
  if (n == 0 || b > 0xf4) return 0xfffd;

  const u8 lo = b == 0xe0 ? 0xa0 : b == 0xf0 ? 0x90 : 0x80;
  const u8 hi = b == 0xed ? 0x9f : b == 0xf4 ? 0x8f : 0xbf;
  u32 c = b & (0x3f >> n);
  for (i32 k = 0; k < n; k++) {
    if (*i >= len || s[*i] < (k == 0 ? lo : 0x80) || s[*i] > (k == 0 ? hi : 0xbf)) return 0xfffd;
    c = c << 6 | (s[(*i)++] & 0x3f);
  }
  return c;
}

static jsval porf_node_wide(u32 units, u16 **data) {
  const u32 out = porf_alloc(4 + units * 2, PORF_NODE_STRING);
  *(u32*)(MEM + out) = units;
  *data = (u16*)(MEM + out + 4);
  return porf_box((f64)out, PORF_NODE_STRING);
}

// the utf-16 length of utf-8 from its byte i on
static size_t porf_node_utf8_units(const u8 *s, size_t len, size_t i) {
  size_t units = 0;
  while (i < len) {
    if (s[i] < 0x80) {
      const size_t run = porf_node_ascii(s + i, len - i);
      units += run;
      i += run;
    } else units += porf_node_utf8_next(s, len, &i) > 0xffff ? 2 : 1;
  }
  return units;
}

// utf-8 that is ascii up to i -> js string
static jsval porf_node_str_wide(const u8 *s, size_t len, size_t i) {
  // if all of it is valid, every byte that starts a character is one unit and those of four bytes are two
  size_t units = i, at = i;
  for (u64 x; at + 8 <= len; at += 8) {
    memcpy(&x, s + at, 8);
    const u64 starts = (~x | x << 1) & PORF_NODE_HIGH, four = x & x << 1 & x << 2 & x << 3 & PORF_NODE_HIGH;
    units += ((starts >> 7) + (four >> 7)) * 0x0101010101010101ull >> 56;
  }
  for (; at < len; at++) units += ((s[at] & 0xc0) != 0x80) + (s[at] >= 0xf0);

  u16 *start;
  jsval out = porf_node_wide((u32)units, &start);
  u16 *d = start + i;
  for (size_t k = 0; k < i; k++) start[k] = s[k];

  i32 counted = 0;
  while (i < len) {
    if (len - i >= 8) {
      u64 x;
      memcpy(&x, s + i, 8);
      if ((x & PORF_NODE_HIGH) == 0) {
        u16 wide[8];
        for (i32 k = 0; k < 8; k++) wide[k] = s[i + k];
        memcpy(d, wide, 16);
        i += 8;
        d += 8;
        continue;
      }
    }
    for (const size_t stop = len - i >= 8 ? i + 8 : len; i < stop;) {
      const u32 b = s[i];
      if (b < 0x80) {
        *d++ = b;
        i++;
        continue;
      }
      if (b >= 0xc2 && b < 0xe0 && i + 1 < len && (s[i + 1] & 0xc0) == 0x80) {
        *d++ = (b & 0x1f) << 6 | (s[i + 1] & 0x3f);
        i += 2;
        continue;
      }
      if ((b & 0xf0) == 0xe0 && i + 2 < len && (s[i + 1] & 0xc0) == 0x80 && (s[i + 2] & 0xc0) == 0x80) {
        const u32 c = (b & 0xf) << 12 | (s[i + 1] & 0x3f) << 6 | (s[i + 2] & 0x3f);
        if (c >= 0x800 && (c & 0xf800) != 0xd800) {
          *d++ = c;
          i += 3;
          continue;
        }
      }

      const size_t from = i;
      u32 c = porf_node_utf8_next(s, len, &i);
      if (c > 0xffff) {
        c -= 0x10000;
        *d++ = 0xd800 | c >> 10;
        *d++ = 0xdc00 | (c & 0x3ff);
        continue;
      }
      // invalid, so the units have to be counted
      if (!counted) {
        const size_t done = d - start, all = done + porf_node_utf8_units(s, len, from);
        if (all != units) {
          const u16 *old = start;
          out = porf_node_wide((u32)all, &start);
          memcpy(start, old, done * 2);
          d = start + done;
        }
        counted = 1;
      }
      *d++ = c;
    }
  }
  return out;
}

// utf-8 bytes -> js string, a bytestring when ascii
static jsval porf_node_str(const char *buf, size_t len) {
  const size_t ascii = porf_node_ascii((const u8*)buf, len);
  return ascii == len ? porf_bstr_of(buf, (u32)len) : porf_node_str_wide((const u8*)buf, len, ascii);
}

// nul-terminated utf-8 -> js string
static jsval porf_node_cstr(const char *s) {
  return porf_node_str(s, strlen(s));
}

// utf-16le bytes -> js string
static jsval porf_node_utf16le(const char *buf, size_t len) {
  u16 *d;
  const jsval out = porf_node_wide((u32)(len / 2), &d);
  memcpy(d, buf, len & ~(size_t)1);
  return out;
}

// all of a stream -> malloc'd bytes
static char *porf_node_slurp(FILE *f, size_t *len) {
  size_t cap = 65536, n = 0, got;
  char *buf = malloc(cap);
  while ((got = fread(buf + n, 1, cap - n, f)) > 0) {
    n += got;
    if (n == cap) buf = realloc(buf, cap *= 2);
  }
  *len = n;
  return buf;
}

// in the order of signalNames (internal/bytes.js)
static const i32 porf_node_signals[] = {
  SIGHUP, SIGINT, SIGQUIT, SIGILL, SIGTRAP, SIGABRT, SIGBUS, SIGFPE, SIGKILL, SIGUSR1, SIGSEGV, SIGUSR2, SIGPIPE, SIGALRM, SIGTERM,
  SIGCHLD, SIGCONT, SIGSTOP, SIGTSTP, SIGTTIN, SIGTTOU, SIGURG, SIGXCPU, SIGXFSZ, SIGVTALRM, SIGPROF, SIGWINCH, SIGIO, SIGSYS
};

// errno -> libuv's name and message
typedef struct { i32 err; const char *name, *message; } porf_node_error;
static const porf_node_error porf_node_errors[] = {
  { EPERM, "EPERM", "operation not permitted" },
  { ENOENT, "ENOENT", "no such file or directory" },
  { ESRCH, "ESRCH", "no such process" },
  { EINTR, "EINTR", "interrupted system call" },
  { EIO, "EIO", "i/o error" },
  { ENXIO, "ENXIO", "no such device or address" },
  { E2BIG, "E2BIG", "argument list too long" },
  { ENOEXEC, "ENOEXEC", "exec format error" },
  { EBADF, "EBADF", "bad file descriptor" },
  { ENOMEM, "ENOMEM", "not enough memory" },
  { EACCES, "EACCES", "permission denied" },
  { EFAULT, "EFAULT", "bad address in system call argument" },
  { EBUSY, "EBUSY", "resource busy or locked" },
  { EEXIST, "EEXIST", "file already exists" },
  { EXDEV, "EXDEV", "cross-device link not permitted" },
  { ENODEV, "ENODEV", "no such device" },
  { ENOTDIR, "ENOTDIR", "not a directory" },
  { EISDIR, "EISDIR", "illegal operation on a directory" },
  { EINVAL, "EINVAL", "invalid argument" },
  { ENFILE, "ENFILE", "file table overflow" },
  { EMFILE, "EMFILE", "too many open files" },
  { ENOTTY, "ENOTTY", "inappropriate ioctl for device" },
  { ETXTBSY, "ETXTBSY", "text file is busy" },
  { EFBIG, "EFBIG", "file too large" },
  { ENOSPC, "ENOSPC", "no space left on device" },
  { ESPIPE, "ESPIPE", "invalid seek" },
  { EROFS, "EROFS", "read-only file system" },
  { EMLINK, "EMLINK", "too many links" },
  { EPIPE, "EPIPE", "broken pipe" },
  { ERANGE, "ERANGE", "result too large" },
  { EAGAIN, "EAGAIN", "resource temporarily unavailable" },
  { EALREADY, "EALREADY", "connection already in progress" },
  { ENOTSOCK, "ENOTSOCK", "socket operation on non-socket" },
  { EDESTADDRREQ, "EDESTADDRREQ", "destination address required" },
  { EMSGSIZE, "EMSGSIZE", "message too long" },
  { EPROTOTYPE, "EPROTOTYPE", "protocol wrong type for socket" },
  { ENOPROTOOPT, "ENOPROTOOPT", "protocol not available" },
  { EPROTONOSUPPORT, "EPROTONOSUPPORT", "protocol not supported" },
  { ESOCKTNOSUPPORT, "ESOCKTNOSUPPORT", "socket type not supported" },
  { ENOTSUP, "ENOTSUP", "operation not supported on socket" },
  { EAFNOSUPPORT, "EAFNOSUPPORT", "address family not supported" },
  { EADDRINUSE, "EADDRINUSE", "address already in use" },
  { EADDRNOTAVAIL, "EADDRNOTAVAIL", "address not available" },
  { ENETDOWN, "ENETDOWN", "network is down" },
  { ENETUNREACH, "ENETUNREACH", "network is unreachable" },
  { ECONNABORTED, "ECONNABORTED", "software caused connection abort" },
  { ECONNRESET, "ECONNRESET", "connection reset by peer" },
  { ENOBUFS, "ENOBUFS", "no buffer space available" },
  { EISCONN, "EISCONN", "socket is already connected" },
  { ENOTCONN, "ENOTCONN", "socket is not connected" },
  { ESHUTDOWN, "ESHUTDOWN", "cannot send after transport endpoint shutdown" },
  { ETIMEDOUT, "ETIMEDOUT", "connection timed out" },
  { ECONNREFUSED, "ECONNREFUSED", "connection refused" },
  { ELOOP, "ELOOP", "too many symbolic links encountered" },
  { ENAMETOOLONG, "ENAMETOOLONG", "name too long" },
  { EHOSTDOWN, "EHOSTDOWN", "host is down" },
  { EHOSTUNREACH, "EHOSTUNREACH", "host is unreachable" },
  { ENOTEMPTY, "ENOTEMPTY", "directory not empty" },
  { ENOSYS, "ENOSYS", "function not implemented" },
  { EOVERFLOW, "EOVERFLOW", "value too large for defined data type" },
  { ECANCELED, "ECANCELED", "operation canceled" },
  { EILSEQ, "EILSEQ", "illegal byte sequence" },
  { ENODATA, "ENODATA", "no data available" },
  { EPROTO, "EPROTO", "protocol error" },
#ifdef EFTYPE
  { EFTYPE, "EFTYPE", "inappropriate file type or format" },
#endif
#ifdef ENONET
  { ENONET, "ENONET", "machine is not on the network" },
#endif
#ifdef EREMOTEIO
  { EREMOTEIO, "EREMOTEIO", "remote I/O error" },
#endif
#ifdef EUNATCH
  { EUNATCH, "EUNATCH", "protocol driver not attached" },
#endif
};

static const porf_node_error *porf_node_errinfo(i32 err) {
  static const porf_node_error unknown = { 0, "UNKNOWN", "unknown error" };
  for (u32 i = 0; i < sizeof(porf_node_errors) / sizeof(porf_node_errors[0]); i++) {
    if (porf_node_errors[i].err == err) return &porf_node_errors[i];
  }
  return &unknown;
}
`;
