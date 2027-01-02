import '../c-helpers.js';

Porffor.c`#include <poll.h>`;

const copyFree = (view, p, n) => {
  Porffor.c`memcpy(porf_node_u8(${view}), (char*)(u64)porf_jv_val(${p}), (size_t)porf_jv_val(${n})); free((void*)(u64)porf_jv_val(${p}));`;
};

// malloc'd bytes (from c) -> new Uint8Array, freeing them
export const adoptBytes = (p, n) => {
  const out = new Uint8Array(n);
  copyFree(out, p, n);
  return out;
};

// malloc'd utf-8 (from c) -> js string, freeing it
export const adoptString = (p, n) => {
  let out;
  Porffor.c`${out} = porf_node_str((char*)(u64)porf_jv_val(${p}), (size_t)porf_jv_val(${n})); free((void*)(u64)porf_jv_val(${p}));`;
  return out;
};

export const utf8Length = s => {
  let n = 0;
  Porffor.c`${n} = porf_node_utf8_len(${s});`;
  return n;
};

export const encodeUtf8 = s => {
  const n = utf8Length(s), out = new Uint8Array(n);
  Porffor.c`porf_node_utf8_write(${s}, (u8*)porf_node_u8(${out}), (size_t)porf_jv_val(${n}));`;
  return out;
};

// whole characters that fit, returns the bytes written
export const writeUtf8 = (view, s, at, length) => {
  let n = 0;
  Porffor.c`${n} = porf_node_utf8_into(${s}, (u8*)porf_node_u8(${view}) + (size_t)porf_jv_val(${at}), (size_t)porf_jv_val(${length}), NULL);`;
  return n;
};

// how many bytes a Uint8Array has, whatever a program made of its length, -1 for others and where there are none any more
export const sizeOf = view => {
  let n = -1;
  Porffor.c`${n} = porf_node_size(${view});`;
  return n;
};

// the same for a view that gets written to
export const roomOf = view => {
  let n = 0;
  Porffor.c`${n} = porf_node_room(${view});`;
  if (n === -2) throw new TypeError('Cannot write to an immutable ArrayBuffer');
  return n;
};

// how many bytes any view or buffer has, none where they are gone, without the getters a program puts in front of the language's
export const byteSize = x => {
  let n = 0;
  Porffor.c`{
  const u8 *bytes;
  ${n} = porf_node_source(${x}, &bytes);
}`;
  return n;
};

// all of them as a Uint8Array in the same memory
export const bytesOf = x => {
  const n = byteSize(x);
  if (n === 0) return new Uint8Array(0);
  if (!ArrayBuffer.isView(x)) return new Uint8Array(x);
  return Porffor.type(x) == Porffor.TYPES.dataview
    ? new Uint8Array(Porffor.callThis(__DataView_prototype_buffer$get, x), Porffor.callThis(__DataView_prototype_byteOffset$get, x), n)
    : new Uint8Array(Porffor.callThis(__TypedArray_prototype_buffer$get, x), Porffor.callThis(__TypedArray_prototype_byteOffset$get, x), n);
};

// these do nothing and return false where a view doesn't have the bytes or can't change
export const moveBytes = (to, at, from, start, n) => {
  let done = 0;
  Porffor.c`{
  const f64 n = porf_jv_val(${n});
  u8 *p = porf_node_span(${to}, porf_jv_val(${at}), n, 1), *s = porf_node_span(${from}, porf_jv_val(${start}), n, 0);
  if (p != NULL && s != NULL) {
    memmove(p, s, (size_t)n);
    ${done} = 1;
  }
}`;
  return done === 1;
};

export const fillBytes = (view, start, end, byte) => {
  let done = 0;
  Porffor.c`{
  const f64 start = porf_jv_val(${start}), n = porf_jv_val(${end}) - start;
  u8 *p = porf_node_span(${view}, start, n, 1);
  if (p != NULL) {
    memset(p, (i32)porf_jv_val(${byte}), (size_t)n);
    ${done} = 1;
  }
}`;
  return done === 1;
};

export const repeatBytes = (view, start, end, pattern, patternLength) => {
  let done = 0;
  Porffor.c`{
  const f64 start = porf_jv_val(${start}), n = porf_jv_val(${end}) - start;
  u8 *p = porf_node_span(${view}, start, n, 1), *s = porf_node_span(${pattern}, 0, porf_jv_val(${patternLength}), 0);
  if (p != NULL && s != NULL) {
    const size_t length = (size_t)n, first = (size_t)porf_jv_val(${patternLength});
    memmove(p, s, first < length ? first : length);
    for (size_t filled = first; filled < length; filled *= 2) memcpy(p + filled, p, filled < length - filled ? filled : length - filled);
    ${done} = 1;
  }
}`;
  return done === 1;
};

export const concatBytes = chunks => {
  let length = 0;
  for (const chunk of chunks) length += chunk.byteLength;
  const out = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.byteLength;
  }
  return out;
};

// these write what fits into length and return how many bytes that was
export const writeLatin1 = (view, s, at, length) => {
  let n = 0;
  Porffor.c`{
  const u32 units = *(u32*)(MEM + porf_jv_ptr(${s})), room = (u32)porf_jv_val(${length}), n = units < room ? units : room;
  porf_node_latin1_write(${s}, (u8*)porf_node_u8(${view}) + (size_t)porf_jv_val(${at}), n);
  ${n} = n;
}`;
  return n;
};

export const encodeLatin1 = s => {
  const out = new Uint8Array(s.length);
  writeLatin1(out, s, 0, out.length);
  return out;
};

export const writeUtf16le = (view, s, at, length) => {
  let n = 0;
  Porffor.c`{
  const u32 ptr = porf_jv_ptr(${s}), units = *(u32*)(MEM + ptr), room = (u32)porf_jv_val(${length}) / 2, n = units < room ? units : room;
  const u8 *b = (const u8*)(MEM + ptr + 4);
  u8 *out = (u8*)porf_node_u8(${view}) + (size_t)porf_jv_val(${at});
  if (porf_jv_type(${s}) != PORF_NODE_BYTESTRING) memcpy(out, b, (size_t)n * 2);
    else for (u32 i = 0; i < n; i++) {
      out[i * 2] = b[i];
      out[i * 2 + 1] = 0;
    }
  ${n} = n * 2;
}`;
  return n;
};

// stops at the first invalid pair
export const writeHex = (view, s, at, length) => {
  let n = 0;
  Porffor.c`{
  const u32 ptr = porf_jv_ptr(${s}), pairs = *(u32*)(MEM + ptr) / 2, room = (u32)porf_jv_val(${length}), n = pairs < room ? pairs : room;
  const u8 *b = (const u8*)(MEM + ptr + 4);
  const u16 *w = porf_jv_type(${s}) == PORF_NODE_BYTESTRING ? NULL : (const u16*)b;
  u8 *out = (u8*)porf_node_u8(${view}) + (size_t)porf_jv_val(${at});
  u32 i = 0;
  // vectors
  while (!w && n - i >= 16) {
    u8 bytes[16], bad = 0;
    for (u32 k = 0; k < 16; k++) {
      const u8 high = porf_node_hex(b[(i + k) * 2]), low = porf_node_hex(b[(i + k) * 2 + 1]);
      bad |= high | low;
      bytes[k] = (u8)(high << 4 | low);
    }
    if (bad & 128) break;
    memcpy(out + i, bytes, 16);
    i += 16;
  }
  for (; i < n; i++) {
    const u8 high = porf_node_hex(w ? w[i * 2] : b[i * 2]), low = porf_node_hex(w ? w[i * 2 + 1] : b[i * 2 + 1]);
    if (((high | low) & 128) || (w && (w[i * 2] | w[i * 2 + 1]) > 255)) break;
    out[i] = (u8)(high << 4 | low);
  }
  ${n} = i;
}`;
  return n;
};

export const base64ByteLength = s => {
  let chars = s.length;
  if (s.charCodeAt(chars - 1) === 0x3D) chars--;
  if (chars > 1 && s.charCodeAt(chars - 1) === 0x3D) chars--;
  return (chars * 3) >>> 2;
};

// lenient like node: either alphabet, junk skipped, stops at =
export const writeBase64 = (view, s, at, length) => {
  let n = 0;
  Porffor.c`{
  u8 *start = (u8*)porf_node_u8(${view}) + (size_t)porf_jv_val(${at});
  ${n} = porf_node_from_base64(${s}, *(u32*)(MEM + porf_jv_ptr(${s})), start, start + (size_t)porf_jv_val(${length}), 0);
}`;
  return n;
};

export const decodeUtf8 = (view, start, end) => {
  let out;
  Porffor.c`${out} = porf_node_str(porf_node_u8(${view}) + (size_t)porf_jv_val(${start}), (size_t)(porf_jv_val(${end}) - porf_jv_val(${start})));`;
  return out;
};

// the utf-16 length utf-8 bytes decode to
export const utf8DecodedLength = (view, start, end) => {
  let out = 0;
  Porffor.c`{
  const u8 *s = (const u8*)porf_node_u8(${view}) + (size_t)porf_jv_val(${start});
  ${out} = porf_node_utf8_units(s, (size_t)(porf_jv_val(${end}) - porf_jv_val(${start})), 0);
}`;
  return out;
};

export const decodeLatin1 = (view, start, end) => {
  let out;
  Porffor.c`${out} = porf_bstr_of(porf_node_u8(${view}) + (size_t)porf_jv_val(${start}), (u32)(porf_jv_val(${end}) - porf_jv_val(${start})));`;
  return out;
};

export const decodeAscii = (view, start, end) => {
  let out;
  Porffor.c`{
  const size_t n = (size_t)(porf_jv_val(${end}) - porf_jv_val(${start}));
  char *tmp = malloc(n + 1);
  const char *src = porf_node_u8(${view}) + (size_t)porf_jv_val(${start});
  for (size_t i = 0; i < n; i++) tmp[i] = src[i] & 0x7f;
  ${out} = porf_bstr_of(tmp, (u32)n);
  free(tmp);
}`;
  return out;
};

export const decodeUtf16le = (view, start, end) => {
  let out;
  Porffor.c`${out} = porf_node_utf16le(porf_node_u8(${view}) + (size_t)porf_jv_val(${start}), (size_t)(porf_jv_val(${end}) - porf_jv_val(${start})));`;
  return out;
};

export const decodeHex = (view, start, end) => {
  let out;
  Porffor.c`{
  const u8 *in = (const u8*)porf_node_u8(${view}) + (size_t)porf_jv_val(${start});
  const u32 n = (u32)(porf_jv_val(${end}) - porf_jv_val(${start})), s = porf_bstr_new(n * 2);
  u8 *restrict to = MEM + s + 4;
  for (u32 i = 0; i < n; i++) {
    const u8 high = in[i] >> 4, low = in[i] & 15;
    to[i * 2] = (u8)(high + (high > 9 ? 87 : 48));
    to[i * 2 + 1] = (u8)(low + (low > 9 ? 87 : 48));
  }
  ${out} = porf_box((f64)s, PORF_NODE_BYTESTRING);
}`;
  return out;
};

export const decodeBase64 = (view, start, end, url) => {
  let out;
  Porffor.c`${out} = porf_node_to_base64((const u8*)porf_node_u8(${view}) + (size_t)porf_jv_val(${start}), (u32)(porf_jv_val(${end}) - porf_jv_val(${start})), porf_jv_val(${url}) != 0);`;
  return out;
};

// btoa, undefined for characters above 0xff
export const latin1ToBase64 = s => {
  let out;
  Porffor.c`{
  const u32 ptr = porf_jv_ptr(${s}), n = *(u32*)(MEM + ptr);
  const u16 *w = (const u16*)(MEM + ptr + 4);
  if (porf_jv_type(${s}) == PORF_NODE_BYTESTRING) ${out} = porf_node_to_base64((const u8*)w, n, 0);
  else {
    u16 all = 0;
    for (u32 i = 0; i < n; i++) all |= w[i];
    if (all < 256) {
      u8 *bytes = malloc((size_t)n + 1);
      porf_node_latin1_write(${s}, bytes, n);
      ${out} = porf_node_to_base64(bytes, n, 0);
      free(bytes);
    }
  }
}`;
  return out;
};

// atob, instead of a text 1 for wrong characters and 2 for a wrong length
export const base64ToLatin1 = s => {
  let out;
  Porffor.c`{
  const u8 *b = (const u8*)(MEM + porf_jv_ptr(${s}) + 4);
  const u16 *w = porf_jv_type(${s}) == PORF_NODE_BYTESTRING ? NULL : (const u16*)b;
  u32 n = *(u32*)(b - 4), equals = 0;
  for (u32 c; n && ((c = w ? w[n - 1] : b[n - 1]) == '=' || porf_node_space(c)); n--) {
    if (c == '=' && ++equals > 2) break;
  }
  const u32 room = n / 4 * 3 + n % 4, text = porf_bstr_new(room);
  const i64 written = equals > 2 ? -1 : porf_node_from_base64(${s}, n, MEM + text + 4, MEM + text + 4 + room, 1);
  // with = the last group has to be whole
  if (written < 0 || (equals && written % 3 + equals != 3)) ${out} = porf_box(written == -2 ? 2.0 : 1.0, PORF_NODE_NUMBER);
  else {
    *(u32*)(MEM + text) = (u32)written;
    ${out} = porf_box((f64)text, PORF_NODE_BYTESTRING);
  }
}`;
  return out;
};

// node's normalizeEncoding: undefined when unknown
export const normalizeEncoding = enc => {
  if (enc == null || enc === 'utf8' || enc === 'utf-8') return 'utf8';
  if (typeof enc !== 'string') return;
  switch (enc.toLowerCase()) {
    case 'utf8': case 'utf-8': case '': return 'utf8';
    case 'ucs2': case 'ucs-2': case 'utf16le': case 'utf-16le': return 'utf16le';
    case 'latin1': case 'binary': return 'latin1';
    case 'base64': return 'base64';
    case 'base64url': return 'base64url';
    case 'hex': return 'hex';
    case 'ascii': return 'ascii';
  }
};

export const isUtf8Bytes = (view, length) => {
  let out = 1;
  Porffor.c`{
  const u8 *s = (const u8*)porf_node_u8(${view});
  const size_t n = (size_t)porf_jv_val(${length});
  for (size_t i = porf_node_ascii(s, n); i < n; i += porf_node_ascii(s + i, n - i)) {
    if (porf_node_utf8_next(s, n, &i) == 0xfffd && !(i >= 3 && s[i - 3] == 0xef && s[i - 2] == 0xbf && s[i - 1] == 0xbd)) {
      ${out} = 0;
      break;
    }
  }
}`;
  return out === 1;
};

const writeNative = (fd, data, bytes, len) => {
  let err = 0;
  Porffor.c`{
  size_t n = (size_t)porf_jv_val(${len});
  char *s = porf_jv_val(${bytes}) ? NULL : porf_node_bytes(${data}, &n);
  const char *p = s ? s : porf_node_u8(${data});
  const i32 f = (i32)porf_jv_val(${fd});
  // buffered console output goes first
  if (f == 1) fflush(stdout);
    else if (f == 2) fflush(stderr);
  for (size_t off = 0; off < n;) {
    const ssize_t w = write(f, p + off, n - off);
    if (w >= 0) off += w;
    else if (errno == EAGAIN) poll(&(struct pollfd){ f, POLLOUT, 0 }, 1, -1);
    else if (errno != EINTR) {
      ${err} = errno;
      break;
    }
  }
  free(s);
}`;
  return err;
};

// write a string (as utf-8) or byte view to an fd, returning errno
export const writeFd = (fd, data) => typeof data === 'string'
  ? writeNative(fd, data, 0, 0)
  : writeNative(fd, data instanceof Uint8Array ? data : bytesOf(data), 1, byteSize(data));

// errno -> libuv's [ name, message ]
export const errnoName = err => {
  let code, message;
  Porffor.c`${code} = porf_node_cstr(porf_node_errinfo((i32)porf_jv_val(${err}))->name); ${message} = porf_node_cstr(porf_node_errinfo((i32)porf_jv_val(${err}))->message);`;
  return [ code, message ];
};

export const errnoCount = () => {
  let out = 0;
  Porffor.c`${out} = sizeof(porf_node_errors) / sizeof(porf_node_errors[0]);`;
  return out;
};

// [ name, errno ] of the ith known error
export const errnoAt = i => {
  let name, value = 0;
  Porffor.c`${name} = porf_node_cstr(porf_node_errors[(i32)porf_jv_val(${i})].name);
${value} = porf_node_errors[(i32)porf_jv_val(${i})].err;`;
  return [ name, value ];
};

// errno -> node-style system error
export const errnoError = (err, syscall, path, dest) => {
  const [ code, message ] = errnoName(err);
  const e = new Error(`${code}: ${message}, ${syscall}${path === undefined ? '' : ` '${path}'`}${dest === undefined ? '' : ` -> '${dest}'`}`);
  e.errno = -err;
  e.code = code;
  e.syscall = syscall;
  if (path !== undefined) e.path = path;
  if (dest !== undefined) e.dest = dest;
  return e;
};

export const writeError = errno => {
  const err = errnoError(errno, 'write');
  err.message = `write ${err.code}`;
  return err;
};

export const signalNames = [
  'SIGHUP', 'SIGINT', 'SIGQUIT', 'SIGILL', 'SIGTRAP', 'SIGABRT', 'SIGBUS', 'SIGFPE', 'SIGKILL', 'SIGUSR1', 'SIGSEGV', 'SIGUSR2', 'SIGPIPE', 'SIGALRM', 'SIGTERM',
  'SIGCHLD', 'SIGCONT', 'SIGSTOP', 'SIGTSTP', 'SIGTTIN', 'SIGTTOU', 'SIGURG', 'SIGXCPU', 'SIGXFSZ', 'SIGVTALRM', 'SIGPROF', 'SIGWINCH', 'SIGIO', 'SIGSYS'
];

export const signalNumber = name => {
  const i = signalNames.indexOf(name);
  if (i === -1) return -1;
  let out = 0;
  Porffor.c`${out} = porf_node_signals[(i32)porf_jv_val(${i})];`;
  return out;
};

export const signalName = number => signalNames.find(name => signalNumber(name) === number) ?? null;

// a nul-terminated char* array of strings, for exec
export const cStrings = strings => {
  let arr = 0, i = 0, s;
  const count = strings.length;
  Porffor.c`${arr} = (f64)(u64)calloc((size_t)porf_jv_val(${count}) + 1, sizeof(char*));`;
  for (; i < count; i++) {
    s = String(strings[i]);
    Porffor.c`((char**)(u64)${arr})[(i32)${i}] = porf_node_bytes(${s}, NULL);`;
  }
  return arr;
};

export const freeStrings = arr => {
  Porffor.c`{
  char **a = (char**)(u64)porf_jv_val(${arr});
  for (char **x = a; *x; x++) free(*x);
  free(a);
}`;
};

// length: how many bytes the view has
export const swapBytes = (view, length, size) => {
  Porffor.c`porf_node_swap((u8*)porf_node_u8(${view}), (size_t)porf_jv_val(${length}), (i32)porf_jv_val(${size}));`;
};

// 1 to 6 byte integers
export const readIntAt = (view, at, size, little, signed) => {
  let out = NaN;
  Porffor.c`{
  const i32 size = (i32)porf_jv_val(${size}), unused = 64 - size * 8;
  const u8 *p = porf_node_at(${view}, ${at}, (u32)size, 0);
  if (p != NULL) {
    u64 n = 0;
    if (porf_jv_val(${little}) != 0) for (i32 i = size - 1; i >= 0; i--) n = n << 8 | p[i];
      else for (i32 i = 0; i < size; i++) n = n << 8 | p[i];
    ${out} = porf_jv_val(${signed}) != 0 ? (f64)((i64)(n << unused) >> unused) : (f64)n;
  }
}`;
  return out;
};

export const writeIntAt = (view, value, at, size, little) => {
  let done = 0;
  Porffor.c`{
  const i32 size = (i32)porf_jv_val(${size});
  const f64 value = porf_jv_val(${value});
  u8 *p = porf_node_at(${view}, ${at}, (u32)size, 1);
  if (p != NULL) {
    i64 n = value == value ? (i64)value : 0;
    if (porf_jv_val(${little}) != 0) for (i32 i = 0; i < size; i++, n >>= 8) p[i] = (u8)n;
      else for (i32 i = size - 1; i >= 0; i--, n >>= 8) p[i] = (u8)n;
    ${done} = 1;
  }
}`;
  return done === 1;
};

// 4 or 8 byte floats, hosts are little endian
export const readFloatAt = (view, at, size, little) => {
  let out = 0, done = 0;
  Porffor.c`{
  const i32 size = (i32)porf_jv_val(${size}), little = porf_jv_val(${little}) != 0;
  const u8 *p = porf_node_at(${view}, ${at}, (u32)size, 0);
  if (p != NULL) {
    union { float narrow; f64 wide; u8 bytes[8]; } value;
    for (i32 i = 0; i < size; i++) value.bytes[i] = p[little ? i : size - 1 - i];
    ${out} = size == 4 ? value.narrow : value.wide;
    ${done} = 1;
  }
}`;
  return done === 1 ? out : undefined;
};

export const writeFloatAt = (view, value, at, size, little) => {
  let done = 0;
  Porffor.c`{
  const i32 size = (i32)porf_jv_val(${size}), little = porf_jv_val(${little}) != 0;
  u8 *p = porf_node_at(${view}, ${at}, (u32)size, 1);
  if (p != NULL) {
    union { float narrow; f64 wide; u8 bytes[8]; } value;
    if (size == 4) value.narrow = (float)porf_jv_val(${value});
      else value.wide = porf_jv_val(${value});
    for (i32 i = 0; i < size; i++) p[little ? i : size - 1 - i] = value.bytes[i];
    ${done} = 1;
  }
}`;
  return done === 1;
};

// memcmp of n bytes at each offset
export const compareAt = (a, aStart, b, bStart, n) => {
  let out = 0;
  Porffor.c`${out} = memcmp(porf_node_u8(${a}) + (size_t)porf_jv_val(${aStart}), porf_node_u8(${b}) + (size_t)porf_jv_val(${bStart}), (size_t)porf_jv_val(${n}));`;
  return out;
};

// first match of needle in haystack from start, walking back when not forward, -1 for none
export const findBytes = (haystack, length, needle, needleLength, start, forward, step) => {
  let at = -1;
  Porffor.c`{
  const u8 *h = (const u8*)porf_node_u8(${haystack}), *n = (const u8*)porf_node_u8(${needle});
  const i64 len = (i64)porf_jv_val(${length}), nlen = (i64)porf_jv_val(${needleLength}), st = (i64)porf_jv_val(${step});
  i64 i = (i64)porf_jv_val(${start});
  if (porf_jv_val(${forward}) != 0) {
    ${at} = (f64)porf_node_find(h, len, n, nlen, i, st);
  } else {
    if (i > len - nlen) i = len - nlen;
    for (; i >= 0; i--) if (h[i] == n[0] && i % st == 0 && memcmp(h + i, n, (size_t)nlen) == 0) { ${at} = (f64)i; break; }
  }
}`;
  return at;
};

// the same for a single one
export const findByte = (haystack, length, byte, start, forward) => {
  let at = -1;
  Porffor.c`{
  const u8 *h = (const u8*)porf_node_u8(${haystack}), byte = (u8)porf_jv_val(${byte});
  i64 i = (i64)porf_jv_val(${start});
  if (porf_jv_val(${forward}) != 0) {
    const u8 *p = memchr(h + i, byte, (size_t)((i64)porf_jv_val(${length}) - i));
    i = p == NULL ? -1 : p - h;
  } else while (i >= 0 && h[i] != byte) i--;
  ${at} = (f64)i;
}`;
  return at;
};
