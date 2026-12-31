import { sizeOf, roomOf, base64ByteLength, writeBase64, writeUtf8, encodeLatin1, writeLatin1, writeUtf16le, writeHex, utf8Length, utf8DecodedLength, decodeUtf8, decodeLatin1, decodeAscii, decodeUtf16le, normalizeEncoding, isUtf8Bytes, findBytes, findByte, fillBytes, repeatBytes, swapBytes, compareAt, moveBytes, readIntAt, writeIntAt, readFloatAt, writeFloatAt } from './internal/bytes.js';
import { codedError, errBufferOutOfBounds, errInvalidArgType, errInvalidBufferSize, errInvalidArgValue, errMissingArgs, errOutOfRange, errStringTooLong, errUnknownEncoding } from './internal/errors.js';
import { validateInteger, validateNumber, validateString } from './internal/validators.js';
import { Blob, File } from './internal/blob.js';
import { DOMException } from './internal/domexception.js';

// programs can replace or remove these
const toBase64 = Uint8Array.prototype.toBase64, toHex = Uint8Array.prototype.toHex, fill = Uint8Array.prototype.fill;
const fromBase64 = Uint8Array.fromBase64;

export const kMaxLength = 2 ** 53 - 1;
export const kStringMaxLength = 2 ** 29 - 24;
export const constants = Object.defineProperties({}, {
  MAX_LENGTH: { value: kMaxLength, writable: false, enumerable: true },
  MAX_STRING_LENGTH: { value: kStringMaxLength, writable: false, enumerable: true }
});

const validateOffset = (value, name, min = 0, max = kMaxLength) => validateInteger(value, name, min, max);

const isAnyArrayBuffer = value => value instanceof ArrayBuffer || value instanceof SharedArrayBuffer;

class FastBuffer extends Uint8Array {}

// others are made like it, with bytes that are 0 unless all of them get written
let first;
const like = () => first ??= new FastBuffer();
const make = (size, written = false) => {
  if (!(size >= 0 && size <= 0x7fffff00)) return new FastBuffer(size);
  let out;
  Porffor.c`${out} = porf_node_make(${like()}, (size_t)porf_jv_val(${size}), porf_jv_val(${written}) == 0);`;
  return out;
};

// the bytes of any view
const bytesOf = view => {
  if (sizeOf(view) >= 0) return view;
  if (!ArrayBuffer.isView(view)) throw codedError(TypeError, 'ERR_INVALID_ARG_TYPE', 'argument must be a buffer');
  return view.byteLength > 0 ? new Uint8Array(view.buffer, view.byteOffset, view.byteLength) : make(0);
};

// how many bytes a view has, whatever a program makes of its `length`
const lengthOf = view => {
  const n = sizeOf(view);
  return n < 0 ? sizeOf(bytesOf(view)) : n;
};

// some bytes of a buffer in the same memory, undefined where that takes the constructor
const part = (buf, start, length) => {
  let out;
  Porffor.c`${out} = porf_node_part(${like()}, ${buf}, porf_jv_val(${start}), porf_jv_val(${length}));`;
  return out;
};

// size: bytes a string takes at most, write: puts it into a buffer, unit: bytes per code unit
const encodingOps = {
  utf8: { encoding: 'utf8', size: utf8Length, write: writeUtf8, unit: 1 },
  utf16le: { encoding: 'utf16le', size: s => s.length * 2, write: writeUtf16le, unit: 2 },
  latin1: { encoding: 'latin1', size: s => s.length, write: writeLatin1, unit: 1 },
  ascii: { encoding: 'ascii', size: s => s.length, write: writeLatin1, unit: 1 },
  base64: { encoding: 'base64', size: base64ByteLength, write: writeBase64, unit: 1 },
  base64url: { encoding: 'base64url', size: base64ByteLength, write: writeBase64, unit: 1 },
  hex: { encoding: 'hex', size: s => s.length >>> 1, write: writeHex, unit: 1 }
};

const encode = (string, ops) => {
  const size = ops.size(string), out = make(size, true), n = ops.write(out, string, 0, size);
  // less where not all of it is valid
  if (n < size) Porffor.c`*(u32*)(MEM + porf_jv_ptr(${out})) = *(u32*)(porf_node_u8(${out}) - 8) = (u32)porf_jv_val(${n});`;
  return out;
};

const getEncodingOps = encoding => {
  if (encoding === 'utf8') return encodingOps.utf8;
  encoding += '';
  return encoding === '' ? undefined : encodingOps[normalizeEncoding(encoding)];
};

// the length of the string bytes decode to
const decodedLength = (buf, encoding, start, end) => {
  const n = end - start;
  switch (encoding) {
    case 'utf8': return n > kStringMaxLength ? utf8DecodedLength(buf, start, end) : n;
    case 'utf16le': return n >>> 1;
    case 'hex': return n * 2;
    case 'base64': return Math.ceil(n / 3) * 4;
    case 'base64url': return Math.ceil(n * 4 / 3);
  }
  return n;
};

const slice = (buf, encoding, start, end) => {
  buf = bytesOf(buf);
  // converting the arguments can have made it shorter
  const size = sizeOf(buf);
  if (size === 0) return '';
  if (!(end <= size)) throw codedError(RangeError, 'ERR_OUT_OF_RANGE', 'Index out of range');
  if (decodedLength(buf, encoding, start, end) > kStringMaxLength) throw errStringTooLong();
  switch (encoding) {
    case 'utf8': return decodeUtf8(buf, start, end);
    case 'latin1': return decodeLatin1(buf, start, end);
    case 'ascii': return decodeAscii(buf, start, end);
    case 'utf16le': return decodeUtf16le(buf, start, end - (end - start) % 2);
  }
  const bytes = part(buf, start, end - start) ?? new Uint8Array(buf.buffer, buf.byteOffset + start, end - start);
  if (encoding === 'hex') return toHex.call(bytes);
  return encoding === 'base64' ? toBase64.call(bytes) : toBase64.call(bytes, { alphabet: 'base64url', omitPadding: true });
};

// writes whole characters only, returning the bytes written
const writeString = (buf, string, offset, length, ops) => {
  if (typeof string !== 'string') throw codedError(TypeError, 'ERR_INVALID_ARG_TYPE', 'argument must be a string');
  buf = bytesOf(buf);
  const size = roomOf(buf);
  if (!(offset >= 0 && offset <= size)) throw errBufferOutOfBounds('offset');
  if (!(length >= 0 && length <= size - offset)) throw errBufferOutOfBounds('length');

  return ops.write(buf, string, offset, length);
};

const toInteger = (n, defaultVal) => {
  n = +n;
  if (!Number.isNaN(n) && n >= Number.MIN_SAFE_INTEGER && n <= Number.MAX_SAFE_INTEGER) return n % 1 === 0 ? n : Math.floor(n);
  return defaultVal;
};

export function Buffer(arg, encodingOrOffset, length) {
  return typeof arg === 'number' ? Buffer.alloc(arg) : Buffer.from(arg, encodingOrOffset, length);
}

FastBuffer.prototype.constructor = Buffer;
Buffer.prototype = FastBuffer.prototype;
Object.setPrototypeOf(Buffer, Uint8Array);
Object.defineProperty(Buffer, Symbol.species, { enumerable: false, configurable: true, get() { return FastBuffer; } });

Buffer.poolSize = 64 * 1024;

const fromString = (string, encoding) => {
  if (encoding && encoding !== 'utf8' && typeof encoding === 'string') {
    const ops = getEncodingOps(encoding);
    if (ops === undefined) throw errUnknownEncoding(encoding);
    if (ops !== encodingOps.utf8) return encode(string, ops);
  }
  let out;
  Porffor.c`${out} = porf_node_encode(${like()}, ${string});`;
  return out;
};

const fromArrayBuffer = (obj, byteOffset, length) => {
  if (byteOffset === undefined) {
    byteOffset = 0;
  } else {
    byteOffset = +byteOffset;
    if (Number.isNaN(byteOffset)) byteOffset = 0;
  }

  const maxLength = obj.byteLength - byteOffset;
  if (maxLength < 0) throw errBufferOutOfBounds('offset');

  if (length !== undefined) {
    length = +length;
    if (length > 0) {
      if (length > maxLength) throw errBufferOutOfBounds('length');
    } else {
      length = 0;
    }
  }
  return new FastBuffer(obj, byteOffset, length);
};

const fromArrayLike = obj => {
  if (obj.length <= 0) return make(0);
  let out;
  Porffor.c`${out} = porf_node_copy(${like()}, ${obj});`;
  return out ?? new FastBuffer(obj);
};

const fromObject = obj => {
  if (obj.length !== undefined || isAnyArrayBuffer(obj.buffer)) {
    if (typeof obj.length !== 'number') return new FastBuffer();
    return fromArrayLike(obj);
  }
  if (obj.type === 'Buffer' && Array.isArray(obj.data)) return fromArrayLike(obj.data);
};

Buffer.from = function from(value, encodingOrOffset, length) {
  if (typeof value === 'string') return fromString(value, encodingOrOffset);

  if (typeof value === 'object' && value !== null) {
    if (isAnyArrayBuffer(value)) return fromArrayBuffer(value, encodingOrOffset, length);

    const valueOf = value.valueOf && value.valueOf();
    if (valueOf != null && valueOf !== value && (typeof valueOf === 'string' || typeof valueOf === 'object')) return from(valueOf, encodingOrOffset, length);

    const b = fromObject(value);
    if (b) return b;

    if (typeof value[Symbol.toPrimitive] === 'function') {
      const primitive = value[Symbol.toPrimitive]('string');
      if (typeof primitive === 'string') return fromString(primitive, encodingOrOffset);
    }
  }

  throw errInvalidArgType('first argument', [ 'string', 'Buffer', 'ArrayBuffer', 'Array', 'Array-like Object' ], value);
};

Buffer.alloc = function alloc(size, fill, encoding) {
  validateNumber(size, 'size', 0, kMaxLength);
  const buf = make(size);
  if (fill !== undefined && fill !== 0 && size > 0) return _fill(buf, fill, 0, buf.length, encoding);
  return buf;
};

Buffer.allocUnsafe = function allocUnsafe(size) {
  validateNumber(size, 'size', 0, kMaxLength);
  return make(size);
};
Buffer.allocUnsafeSlow = Buffer.allocUnsafe;

// deprecated, but packages still read its prototype when loading
export function SlowBuffer(size) {
  return Buffer.allocUnsafeSlow(size);
}
SlowBuffer.prototype = Buffer.prototype;

Buffer.isBuffer = function isBuffer(b) {
  return b instanceof Buffer;
};

const compareBytes = (a, aStart, aEnd, b, bStart, bEnd) => {
  const n = Math.min(aEnd - aStart, bEnd - bStart);
  return Math.sign(compareAt(a, aStart, b, bStart, n) || (aEnd - aStart) - (bEnd - bStart));
};

const validateBytes = (value, name) => {
  if (!(value instanceof Uint8Array)) throw errInvalidArgType(name, [ 'Buffer', 'Uint8Array' ], value);
};

Buffer.compare = function compare(buf1, buf2) {
  validateBytes(buf1, 'buf1');
  validateBytes(buf2, 'buf2');
  return compareBytes(buf1, 0, lengthOf(buf1), buf2, 0, lengthOf(buf2));
};

Buffer.isEncoding = function isEncoding(encoding) {
  return typeof encoding === 'string' && encoding.length !== 0 && normalizeEncoding(encoding) !== undefined;
};

Buffer.concat = function concat(list, length) {
  if (!Array.isArray(list)) throw errInvalidArgType('list', 'Array', list);
  if (list.length === 0) return make(0);
  if (length !== undefined) validateOffset(length, 'length');
  let total = 0;
  for (let i = 0; i < list.length; i++) {
    const buf = list[i], n = sizeOf(buf);
    if (n > 0) total += n;
      else if (!(buf instanceof Uint8Array)) throw errInvalidArgType(`list[${i}]`, [ 'Buffer', 'Uint8Array' ], buf);
  }
  length ??= total;

  const buffer = make(length, true);
  let pos = 0;
  for (let i = 0; i < list.length && pos <= length; i++) {
    const buf = list[i], n = Math.max(sizeOf(buf), 0), rest = length - pos;
    if (!moveBytes(buffer, pos, buf, 0, Math.min(n, rest))) {
      fill.call(buffer, 0, pos, pos + n).set(n > rest ? buf.subarray(0, rest) : buf, pos);
    }
    pos += n;
  }
  if (pos < length) fill.call(buffer, 0, pos);
  return buffer;
};

const byteLength = (string, encoding) => {
  if (typeof string !== 'string') {
    if (ArrayBuffer.isView(string) || isAnyArrayBuffer(string)) return string.byteLength;
    throw errInvalidArgType('string', [ 'string', 'Buffer', 'ArrayBuffer' ], string);
  }
  const ops = encoding && encoding !== 'utf8' ? getEncodingOps(encoding) : undefined;
  return ops === undefined ? utf8Length(string) : ops.size(string);
};
Buffer.byteLength = byteLength;

const proto = Buffer.prototype;

proto.copy = function copy(target, targetStart, sourceStart, sourceEnd) {
  let source = this;
  if (sizeOf(source) < 0 || sizeOf(target) < 0) {
    if (!ArrayBuffer.isView(source)) throw errInvalidArgType('source', [ 'Buffer', 'Uint8Array' ], source);
    if (!ArrayBuffer.isView(target)) throw errInvalidArgType('target', [ 'Buffer', 'Uint8Array' ], target);
    source = bytesOf(source);
    target = bytesOf(target);
  }
  targetStart = targetStart === undefined ? 0 : toInteger(targetStart, 0);
  if (targetStart < 0) throw errOutOfRange('targetStart', '>= 0', targetStart);
  sourceStart = sourceStart === undefined ? 0 : toInteger(sourceStart, 0);
  const size = Math.max(sizeOf(source), 0);
  if (sourceStart < 0 || sourceStart > size) throw errOutOfRange('sourceStart', `>= 0 && <= ${size}`, sourceStart);
  sourceEnd = sourceEnd === undefined ? size : toInteger(sourceEnd, 0);
  if (sourceEnd < 0) throw errOutOfRange('sourceEnd', '>= 0', sourceEnd);

  const n = Math.min(sourceEnd - sourceStart, sizeOf(target) - targetStart, sizeOf(source) - sourceStart);
  return n > 0 && moveBytes(target, targetStart, source, sourceStart, n) ? n : 0;
};

proto.toString = function toString(encoding, start, end) {
  let bufferLength = sizeOf(this);
  if (bufferLength < 0) bufferLength = Math.min(this.length ?? Infinity, bytesOf(this).length);
  if (arguments.length === 0) return slice(this, 'utf8', 0, bufferLength);

  if (start <= 0) start = 0;
    else if (start >= bufferLength) return '';
    else start = Math.trunc(start) || 0;

  if (end === undefined || end > bufferLength) end = bufferLength;
    else end = Math.trunc(end) || 0;

  if (end <= start) return '';
  if (encoding === undefined) return slice(this, 'utf8', start, end);

  const ops = getEncodingOps(encoding);
  if (ops === undefined) throw errUnknownEncoding(encoding);
  return slice(this, ops.encoding, start, end);
};

proto.equals = function equals(otherBuffer) {
  validateBytes(otherBuffer, 'otherBuffer');
  const n = lengthOf(this);
  return n === lengthOf(otherBuffer) && compareAt(this, 0, otherBuffer, 0, n) === 0;
};

let INSPECT_MAX_BYTES = 50;
proto[Symbol.for('nodejs.util.inspect.custom')] = function inspect() {
  let str = slice(this, 'hex', 0, Math.min(INSPECT_MAX_BYTES, this.length)).replace(/(.{2})(?!$)/g, '$1 ');
  const remaining = this.length - INSPECT_MAX_BYTES;
  if (remaining > 0) str += ` ... ${remaining} more byte${remaining > 1 ? 's' : ''}`;
  return `<${this.constructor.name} ${str}>`;
};

proto.compare = function compare(target, targetStart = 0, targetEnd, sourceStart = 0, sourceEnd) {
  validateBytes(target, 'target');
  const size = lengthOf(this), targetSize = lengthOf(target);
  validateOffset(targetStart, 'targetStart');
  if (targetEnd === undefined) targetEnd = targetSize;
    else validateOffset(targetEnd, 'targetEnd', 0, targetSize);
  validateOffset(sourceStart, 'sourceStart');
  if (sourceEnd === undefined) sourceEnd = size;
    else validateOffset(sourceEnd, 'sourceEnd', 0, size);
  if (sourceStart >= sourceEnd) return targetStart >= targetEnd ? 0 : -1;
  if (targetStart >= targetEnd) return 1;
  return compareBytes(this, sourceStart, sourceEnd, target, targetStart, targetEnd);
};

// node's IndexOfOffset: where a search of needleLength bytes starts, -1 for none
const indexOfOffset = (length, offset, needleLength, forward) => {
  if (offset < 0) {
    if (offset + length >= 0) return length + offset;
    return forward || needleLength === 0 ? 0 : -1;
  }
  if (offset + needleLength <= length) return offset;
  if (needleLength === 0) return length;
  return forward ? -1 : length - 1;
};

// step 2 keeps utf-16 searches on code unit boundaries: a text counts its offset from the last one and
// starts at the next, bytes start at the one before
const searchBytes = (haystack, length, needle, offset, forward, step, text = false) => {
  let n = lengthOf(needle);
  const whole = length - length % step, start = indexOfOffset(text ? whole : length, offset, n, forward);
  if (n === 0) return Math.min(start, whole);
  if (step === 2) {
    if (length < 2 || n < 2) return -1;
    length = whole;
    n -= n % 2;
  }
  if (length === 0 || start <= -1 || n > length || (forward && n + start > length)) return -1;

  return findBytes(haystack, length, needle, n, text ? start : start - start % step, forward, step);
};

const bidirectionalIndexOf = (buffer, val, byteOffset, encoding, dir) => {
  if (typeof byteOffset === 'string') {
    encoding = byteOffset;
    byteOffset = undefined;
  } else if (byteOffset > 0x7fffffff) {
    byteOffset = 0x7fffffff;
  } else if (byteOffset < -0x80000000) {
    byteOffset = -0x80000000;
  }
  byteOffset = +byteOffset;
  if (Number.isNaN(byteOffset)) byteOffset = dir ? 0 : lengthOf(buffer);
  byteOffset = Math.trunc(byteOffset);

  if (typeof val === 'number') {
    const length = lengthOf(buffer), start = indexOfOffset(length, byteOffset, 1, dir);
    return start < 0 ? -1 : findByte(buffer, length, val & 0xff, start, dir);
  }

  const ops = encoding === undefined ? encodingOps.utf8 : getEncodingOps(encoding), length = lengthOf(buffer);
  if (typeof val === 'string') {
    if (ops === undefined) throw errUnknownEncoding(encoding);
    return searchBytes(buffer, length, encode(val, ops), byteOffset, dir, ops.unit, true);
  }
  if (val instanceof Uint8Array) return searchBytes(buffer, length, val, byteOffset, dir, ops?.unit ?? 1);

  throw errInvalidArgType('value', [ 'number', 'string', 'Buffer', 'Uint8Array' ], val);
};

proto.indexOf = function indexOf(val, offset, encoding) {
  return bidirectionalIndexOf(this, val, offset, encoding, true);
};

proto.lastIndexOf = function lastIndexOf(val, offset, encoding) {
  return bidirectionalIndexOf(this, val, offset, encoding, false);
};

proto.includes = function includes(val, offset, encoding) {
  return bidirectionalIndexOf(this, val, offset, encoding, true) !== -1;
};

const _fill = (buf, value, offset, end, encoding) => {
  let ops;
  if (typeof value === 'string') {
    if (offset === undefined || typeof offset === 'string') {
      encoding = offset;
      offset = undefined;
    } else if (typeof end === 'string') {
      encoding = end;
      end = undefined;
    }
    ops = encodingOps[normalizeEncoding(encoding)];
    if (ops === undefined) {
      validateString(encoding, 'encoding');
      throw errUnknownEncoding(encoding);
    }
  }
  // an end alone doesn't count
  if (offset === undefined) {
    offset = 0;
    end = undefined;
  }
  const size = sizeOf(buf), length = size < 0 && !(buf instanceof Uint8Array) ? buf.length : Math.max(size, 0);
  if (end === undefined) end = length;
  validateOffset(offset, 'offset');
  validateOffset(end, 'end', 0, length);
  if (offset >= end) return buf;

  if (value === '' || (ops === undefined && !ArrayBuffer.isView(value))) {
    const byte = value & 0xff;
    // converting it can have made the buffer shorter
    if (end > lengthOf(buf)) throw errBufferOutOfBounds();
    return fillBytes(buf, offset, end, byte) ? buf : fill.call(buf, byte, offset, end);
  }
  const bytes = ops === undefined ? bytesOf(value) : encode(value, ops), n = sizeOf(bytes), to = bytesOf(buf);
  if (n === 0) throw errInvalidArgValue('value', value);
  if (end > roomOf(to)) throw errBufferOutOfBounds();
  repeatBytes(to, offset, end, bytes, n);
  return buf;
};

proto.fill = function fill(value, offset, end, encoding) {
  return _fill(this, value, offset, end, encoding);
};

proto.write = function write(string, offset, length, encoding) {
  const bufferLength = lengthOf(this);
  if (offset === undefined) return writeString(this, string, 0, bufferLength, encodingOps.utf8);

  if (length === undefined && typeof offset === 'string') {
    encoding = offset;
    length = bufferLength;
    offset = 0;
  } else {
    validateOffset(offset, 'offset', 0, bufferLength);
    const remaining = bufferLength - offset;
    if (length === undefined) {
      length = remaining;
    } else if (typeof length === 'string') {
      encoding = length;
      length = remaining;
    } else {
      validateOffset(length, 'length', 0, bufferLength);
      if (length > remaining) length = remaining;
    }
  }

  if (!encoding) return writeString(this, string, offset, length, encodingOps.utf8);
  const ops = getEncodingOps(encoding);
  if (ops === undefined) throw errUnknownEncoding(encoding);
  return writeString(this, string, offset, length, ops);
};

proto.toJSON = function toJSON() {
  const data = new Array(this.length);
  for (let i = 0; i < this.length; ++i) data[i] = this[i];
  return { type: 'Buffer', data };
};

const swap = (buf, size) => {
  const bytes = bytesOf(buf), length = roomOf(bytes);
  if (length % size !== 0) throw errInvalidBufferSize(size * 8);
  swapBytes(bytes, length, size);
  return buf;
};

proto.swap16 = function swap16() {
  return swap(this, 2);
};

proto.swap32 = function swap32() {
  return swap(this, 4);
};

proto.swap64 = function swap64() {
  return swap(this, 8);
};

const adjustOffset = (offset, length) => {
  offset = Math.trunc(offset);
  if (offset === 0) return 0;
  if (offset < 0) {
    offset += length;
    return offset > 0 ? offset : 0;
  }
  if (offset < length) return offset;
  return Number.isNaN(offset) ? 0 : length;
};

proto.subarray = function subarray(start, end) {
  const srcLength = this.length;
  start = adjustOffset(start, srcLength);
  end = end !== undefined ? adjustOffset(end, srcLength) : srcLength;
  const length = end > start ? end - start : 0;
  return part(this, start, length) ?? new FastBuffer(this.buffer, this.byteOffset + start, length);
};

// unlike Uint8Array, a Buffer slice shares memory
proto.slice = function slice(start, end) {
  return this.subarray(start, end);
};

const toIndex = (value, defaultVal) => {
  if (value === undefined) return defaultVal;
  value = Math.trunc(value) || 0;
  if (value < 0) throw codedError(RangeError, 'ERR_OUT_OF_RANGE', 'Index out of range');
  return value;
};

for (const [ name, encoding ] of [ [ 'ascii', 'ascii' ], [ 'base64', 'base64' ], [ 'base64url', 'base64url' ], [ 'latin1', 'latin1' ], [ 'hex', 'hex' ], [ 'ucs2', 'utf16le' ], [ 'utf8', 'utf8' ] ]) {
  proto[name + 'Slice'] = function (start, end) {
    const size = sizeOf(bytesOf(this));
    start = size && toIndex(start, 0);
    end = size && toIndex(end, size);
    return end <= start ? '' : slice(this, encoding, start, end);
  };
  const ops = encodingOps[encoding], cut = ops.unit === 2 || ops.write === writeHex || ops.write === writeBase64;
  proto[name + 'Write'] = function (string, offset, length) {
    const size = sizeOf(bytesOf(this));
    if (cut) {
      offset = toIndex(offset, 0);
      if (offset > size) throw errBufferOutOfBounds('offset');
      length = toIndex(length, size - offset);
    } else {
      offset = offset === undefined ? 0 : Number(offset);
      length = length === undefined ? size - offset : Number(length);
      if (offset < 0 || offset > size) throw errBufferOutOfBounds('offset');
      if (length < 0 || length > size - offset) throw errBufferOutOfBounds('length');
      offset = Math.trunc(offset) || 0;
      length = Math.trunc(length) || 0;
    }
    return writeString(this, string, offset, Math.min(length, size - offset), ops);
  };
}

// throws unless a number is in a view, for others than Uint8Array gives its bytes
const checkBounds = (buf, offset, size) => {
  validateNumber(offset, 'offset');
  if (Math.floor(offset) !== offset) throw errOutOfRange('offset', 'an integer', offset);
  buf = bytesOf(buf);
  const length = sizeOf(buf);
  if (length < size) throw errBufferOutOfBounds();
  if (offset < 0 || offset + size > length) throw errOutOfRange('offset', `>= 0 and <= ${length - size}`, offset);
  return buf;
};

const checkRoom = (buf, offset, size) => {
  buf = checkBounds(buf, offset, size);
  roomOf(buf);
  return buf;
};

const checkValue = (value, min, max, size) => {
  if (!(value > max || value < min)) return;
  const n = typeof min === 'bigint' ? 'n' : '', bits = min < 0 ? size * 8 - 1 : size * 8, most = `2${n} ** ${bits}${n}`;
  throw errOutOfRange('value', size > 4 ? `>= ${min < 0 ? `-(${most})` : `0${n}`} and < ${most}` : `>= ${min} and <= ${max}`, value);
};

const errMixedBigInt = () => new TypeError('Cannot mix BigInt and other types, use explicit conversions');

const view = (buf, offset) => {
  buf = checkBounds(buf, offset, 8);
  return new DataView(buf.buffer, buf.byteOffset, sizeOf(buf));
};

const readInt = (buf, offset, size, little, signed) => {
  const n = readIntAt(buf, offset, size, little, signed);
  return n === n ? n : readIntAt(checkBounds(buf, offset, size), offset, size, little, signed);
};

const writeInt = (buf, value, offset, size, little, min, max) => {
  value = +value;
  if (size === 1) validateNumber(offset, 'offset');
  checkValue(value, min, max, size);
  if (!writeIntAt(buf, value, offset, size, little)) writeIntAt(checkRoom(buf, offset, size), value, offset, size, little);
  return offset + size;
};

const readFloat = (buf, offset, size, little) => readFloatAt(buf, offset, size, little) ?? readFloatAt(checkBounds(buf, offset, size), offset, size, little);

const writeFloat = (buf, value, offset, size, little) => {
  value = +value;
  if (!writeFloatAt(buf, value, offset, size, little)) writeFloatAt(checkRoom(buf, offset, size), value, offset, size, little);
  return offset + size;
};

const checkByteLength = byteLength => {
  if (byteLength >= 1 && byteLength <= 6 && Math.floor(byteLength) === byteLength) return;
  validateNumber(byteLength, 'byteLength');
  throw errOutOfRange('byteLength', Math.floor(byteLength) === byteLength ? '>= 1 and <= 6' : 'an integer', byteLength);
};

for (const [ suffix, little ] of [ [ 'LE', true ], [ 'BE', false ] ]) {
  proto['readUInt' + suffix] = function (offset, byteLength) {
    if (offset === undefined) validateNumber(offset, 'offset');
    checkByteLength(byteLength);
    return readInt(this, offset, byteLength, little, false);
  };
  proto['readInt' + suffix] = function (offset, byteLength) {
    if (offset === undefined) validateNumber(offset, 'offset');
    checkByteLength(byteLength);
    return readInt(this, offset, byteLength, little, true);
  };
  proto['writeUInt' + suffix] = function (value, offset, byteLength) {
    checkByteLength(byteLength);
    return writeInt(this, value, offset, byteLength, little, 0, 2 ** (byteLength * 8) - 1);
  };
  proto['writeInt' + suffix] = function (value, offset, byteLength) {
    checkByteLength(byteLength);
    return writeInt(this, value, offset, byteLength, little, -(2 ** (byteLength * 8 - 1)), 2 ** (byteLength * 8 - 1) - 1);
  };

  for (const size of [ 2, 4 ]) {
    const range = 2 ** (size * 8), half = range / 2;
    proto[`readUInt${size * 8}${suffix}`] = function (offset = 0) {
      return readInt(this, offset, size, little, false);
    };
    proto[`readInt${size * 8}${suffix}`] = function (offset = 0) {
      return readInt(this, offset, size, little, true);
    };
    proto[`writeUInt${size * 8}${suffix}`] = function (value, offset = 0) {
      return writeInt(this, value, offset, size, little, 0, range - 1);
    };
    proto[`writeInt${size * 8}${suffix}`] = function (value, offset = 0) {
      return writeInt(this, value, offset, size, little, -half, half - 1);
    };
  }

  proto['readFloat' + suffix] = function (offset = 0) {
    return readFloat(this, offset, 4, little);
  };
  proto['readDouble' + suffix] = function (offset = 0) {
    return readFloat(this, offset, 8, little);
  };
  proto['writeFloat' + suffix] = function (value, offset = 0) {
    return writeFloat(this, value, offset, 4, little);
  };
  proto['writeDouble' + suffix] = function (value, offset = 0) {
    return writeFloat(this, value, offset, 8, little);
  };
}

const readBigUInt64 = little => function (offset = 0) {
  return view(this, offset).getBigUint64(offset, little);
};
const writeBigUInt64 = little => function (value, offset = 0) {
  checkValue(value, 0n, 0xffffffffffffffffn, 8);
  const to = view(this, offset);
  if (typeof value !== 'bigint') throw errMixedBigInt();
  to.setBigUint64(offset, value, little);
  return offset + 8;
};
const readBigInt64 = little => function (offset = 0) {
  return view(this, offset).getBigInt64(offset, little);
};
const writeBigInt64 = little => function (value, offset = 0) {
  checkValue(value, -0x8000000000000000n, 0x7fffffffffffffffn, 8);
  const to = view(this, offset);
  if (typeof value !== 'bigint') throw errMixedBigInt();
  to.setBigInt64(offset, value, little);
  return offset + 8;
};
// one statement each so programs without them have no BigInts, which slow arithmetic
proto.readBigUInt64LE = /* @__PURE__ */ readBigUInt64(true);
proto.readBigUInt64BE = /* @__PURE__ */ readBigUInt64(false);
proto.readBigInt64LE = /* @__PURE__ */ readBigInt64(true);
proto.readBigInt64BE = /* @__PURE__ */ readBigInt64(false);
proto.writeBigUInt64LE = /* @__PURE__ */ writeBigUInt64(true);
proto.writeBigUInt64BE = /* @__PURE__ */ writeBigUInt64(false);
proto.writeBigInt64LE = /* @__PURE__ */ writeBigInt64(true);
proto.writeBigInt64BE = /* @__PURE__ */ writeBigInt64(false);
proto.readBigUint64LE = Buffer.prototype.readBigUInt64LE;
proto.readBigUint64BE = Buffer.prototype.readBigUInt64BE;
proto.writeBigUint64LE = Buffer.prototype.writeBigUInt64LE;
proto.writeBigUint64BE = Buffer.prototype.writeBigUInt64BE;

proto.readUInt8 = function (offset = 0) {
  return readInt(this, offset, 1, true, false);
};
proto.readInt8 = function (offset = 0) {
  return readInt(this, offset, 1, true, true);
};
proto.writeUInt8 = function (value, offset = 0) {
  return writeInt(this, value, offset, 1, true, 0, 0xff);
};
proto.writeInt8 = function (value, offset = 0) {
  return writeInt(this, value, offset, 1, true, -0x80, 0x7f);
};

// node's lowercase Uint aliases
proto.readUint8 = Buffer.prototype.readUInt8;
proto.writeUint8 = Buffer.prototype.writeUInt8;
for (const name of Object.getOwnPropertyNames(proto)) {
  if (name.includes('UInt')) proto[name.replace('UInt', 'Uint')] = proto[name];
}

export function btoa(input) {
  if (arguments.length === 0) throw errMissingArgs('input');
  input = `${input}`;
  if (/[^\x00-\xff]/.test(input)) throw new DOMException('Invalid character', 'InvalidCharacterError');
  return toBase64.call(encodeLatin1(input));
}

// forgiving-base64 decode
export function atob(input) {
  if (arguments.length === 0) throw errMissingArgs('input');
  let s = `${input}`.replace(/[\t\n\f\r ]/g, '');
  if (s.length % 4 === 0) s = s.replace(/={1,2}$/, '');
  if (s.length % 4 === 1 || /[^A-Za-z0-9+/]/.test(s)) {
    throw new DOMException(/[^A-Za-z0-9+/=]/.test(s) ? 'Invalid character' : 'The string to be decoded is not correctly encoded.', 'InvalidCharacterError');
  }
  const bytes = fromBase64.call(Uint8Array, s, { lastChunkHandling: 'loose' });
  return decodeLatin1(bytes, 0, bytes.length);
}

export const isUtf8 = input => {
  const bytes = isAnyArrayBuffer(input) ? new Uint8Array(input) : bytesOf(input);
  return isUtf8Bytes(bytes, lengthOf(bytes));
};

export const isAscii = input => {
  const bytes = isAnyArrayBuffer(input) ? new Uint8Array(input) : bytesOf(input);
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] > 0x7f) return false;
  }
  return true;
};

export const isLatin1 = input => {
  validateString(input, 'input');
  return !/[^\x00-\xff]/.test(input);
};

export { Blob, File };

const buffer = { Buffer, SlowBuffer, isUtf8, isAscii, isLatin1, kMaxLength, kStringMaxLength, btoa, atob, constants, Blob, File };
Object.defineProperty(buffer, 'INSPECT_MAX_BYTES', {
  enumerable: true,
  get: () => INSPECT_MAX_BYTES,
  set: value => {
    INSPECT_MAX_BYTES = value;
  }
});
export default buffer;
