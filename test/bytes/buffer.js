// Buffers: text in all encodings, copies, searches and numbers, with every kind of odd argument
import { Buffer } from 'node:buffer';

let failed = 0;
const same = (actual, expected, what) => {
  if (Object.is(actual, expected)) return;
  failed++;
  console.log(`${what}: ${String(actual).slice(0, 200)}, expected ${String(expected).slice(0, 200)}`);
};
const show = x => Buffer.isBuffer(x) ? `<${x.toString('hex')}>` : Array.isArray(x) ? x.map(show).join(' ') : typeof x === 'string' ? `'${x}'` : String(x);
// what f returns, or the name and code of its error
const run = f => {
  try { return show(f()); } catch (e) { return `${e.name} ${e.code}`; }
};

// the results of a group as one number, taken from Node
let hash = 0;
const add = text => {
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) % 1000000007;
  hash = (hash * 31 + 10) % 1000000007;
};
const group = (expected, what) => {
  same(hash, expected, what);
  hash = 0;
};
let seed = 7;
const random = n => {
  seed = (seed * 48271) % 2147483647;
  return seed % n;
};

const encodings = [ 'utf8', 'utf-8', 'UTF8', 'latin1', 'binary', 'ascii', 'ucs2', 'utf16le', 'UTF-16LE', 'hex', 'HEX', 'base64', 'base64url', undefined ];
const digits = [ '0123456789abcdefABCDEF', 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', 'ABCxyz019-_' ];
// kinds: ascii, latin1, any, surrogates, hex, base64, base64url, base64 with spaces and padding
const text = (kind, n) => {
  let out = '';
  while (out.length < n) {
    if (kind === 0) out += String.fromCharCode(32 + random(95));
    else if (kind === 1) out += String.fromCharCode(1 + random(255));
    else if (kind === 2) out += String.fromCharCode(random(3) === 0 ? 0x100 + random(0xff00) : 32 + random(95));
    else if (kind === 3) out += random(4) === 0 ? '\u{1f600}' : random(3) === 0 ? '\ud83d' : 'é';
    else if (kind === 7) out += random(9) === 0 ? ' ' : random(20) === 0 ? '=' : digits[1][random(64)];
    else out += digits[kind - 4][random(digits[kind - 4].length)];
  }
  return out;
};
for (let n = 0; n < 40; n++) for (let kind = 0; kind < 8; kind++) for (const encoding of encodings) {
  const s = text(kind, n), bytes = Buffer.from(s, encoding);
  add(bytes.join());
  add(String(Buffer.byteLength(s, encoding)));
  const into = Buffer.alloc(24, 1);
  if (kind === 0 || encoding !== 'hex') add(into.write(s, 3, 9, encoding) + ' ' + into.join());
}
group(273132979, 'from text');
for (let n = 0; n < 40; n++) for (const encoding of encodings) for (let round = 0; round < 4; round++) {
  const bytes = Buffer.alloc(n + 3).subarray(3);
  for (let i = 0; i < n; i++) bytes[i] = round === 0 ? 32 + random(95) : round === 1 && random(3) !== 0 ? 97 : random(256);
  add(bytes.toString(encoding));
  add(bytes.toString(encoding, random(n + 1), random(n + 1)));
  if (round === 3) add(JSON.stringify(bytes) + bytes.equals(Buffer.from(bytes)) + bytes.subarray(1).equals(bytes.subarray(0, -1)));
}
group(692751294, 'to text');
{
  const long = Buffer.alloc(5000);
  for (let i = 0; i < 5000; i++) long[i] = random(256);
  for (const encoding of [ 'hex', 'base64', 'base64url', 'latin1' ]) {
    const s = long.toString(encoding);
    add(s);
    same(Buffer.from(s, encoding).equals(long), true, `5000 bytes as ${encoding}`);
  }
}
group(308703144, 'long');

// concat, copy, compare, indexOf
for (let round = 0; round < 300; round++) {
  const list = [];
  let all = 0;
  for (let i = random(6); i > 0; i--) {
    const part = random(3) === 0 ? new Uint8Array(random(9)).fill(round) : Buffer.from(text(0, random(20)));
    list.push(part);
    all += part.length;
  }
  add(Buffer.concat(list).join());
  add(Buffer.concat(list, random(all + 9)).join());
  const a = Buffer.from(text(5, 1 + random(12))), b = Buffer.from(text(5, 1 + random(12)));
  add([ a.compare(b), Buffer.compare(b, a), a.compare(b, random(b.length), b.length, random(a.length)), a.equals(b) ].join());
  const to = Buffer.alloc(16);
  add(a.copy(to, random(16), random(a.length), random(14)) + ' ' + to.join());
  add(to.copy(to, random(16), random(9), 16) + ' ' + to.join());
  const bits = Buffer.alloc(30);
  for (let i = 0; i < 30; i++) bits[i] = 97 + random(2);
  const what = text(0, 0) + 'abbab'.slice(random(3), 2 + random(4));
  add([ bits.indexOf(what), bits.indexOf(what, random(30)), bits.indexOf(what, -random(30)), bits.lastIndexOf(what), bits.lastIndexOf(what, random(30)), bits.includes(what, random(30)), bits.indexOf(97 + random(3), random(30)) ].join());
}
group(955919095, 'concat, copy, compare, search');

// numbers at every place
const numbers = Buffer.alloc(24);
for (let i = 0; i < 24; i++) numbers[i] = i * 37 + 129;
for (let at = 0; at < 16; at++) {
  for (const kind of [ 'UInt8', 'Int8', 'UInt16LE', 'UInt16BE', 'Int16LE', 'Int16BE', 'UInt32LE', 'UInt32BE', 'Int32LE', 'Int32BE', 'FloatLE', 'FloatBE', 'DoubleLE', 'DoubleBE', 'BigInt64LE', 'BigUInt64BE' ]) {
    const x = numbers['read' + kind](at);
    add(String(x));
    const into = Buffer.alloc(24);
    same(into['write' + kind](x, at), at + parseInt(kind.replace(/\D*(\d*).*/, '$1') || (kind[0] === 'F' ? 32 : 64)) / 8, `write${kind} at ${at}`);
    add(into.join());
  }
  for (let size = 1; size <= 6; size++) {
    add([ numbers.readUIntLE(at, size), numbers.readUIntBE(at, size), numbers.readIntLE(at, size), numbers.readIntBE(at, size) ].join());
    const into = Buffer.alloc(24);
    into.writeUIntBE(numbers.readUIntLE(at, size), at, size);
    into.writeIntLE(numbers.readIntBE(at, size), at + 2, size);
    add(into.join());
  }
}
group(716603884, 'numbers');

const b = Buffer.from('abcdef');

const cases = [
  () => Buffer.from('\u0141\u0142\u0143\u0144', 'base64'), '<>',
  () => Buffer.from('QUJD\u4e00REVG', 'base64'), '<414243444546>',
  () => Buffer.from('3031\u4e00\u4e0132', 'hex'), '<3031>',
  () => Buffer.from('30313', 'hex'), '<3031>',
  () => Buffer.from('30zz31', 'hex'), '<30>',
  () => Buffer.from('QU JD\nREVG!RQ', 'base64'), '<41424344454645>',
  () => Buffer.from('QUI=REVG', 'base64'), '<4142>',
  () => Buffer.from('QQ==REVG', 'base64'), '<41>',
  () => Buffer.from('-_+/', 'base64'), '<fbffbf>',
  () => Buffer.from('QUJDR', 'base64'), '<414243>',
  () => Buffer.from('=QUJD', 'base64'), '<>',
  () => Buffer.from('QUJDRA===', 'base64'), '<41424344>',
  () => Buffer.from('Q=UJD', 'base64'), '<>',
  () => [ 'QUI=REVG', 'QUJDR', '====', 'QU JD', '=' ].map(x => Buffer.byteLength(x, 'base64')), '6 3 1 3 0',
  () => Buffer.from('abc').toString('HEX'), '\'616263\'',
  () => Buffer.from('abc').toString('hex', -1, 9), '\'616263\'',
  () => Buffer.from('abc').toString('hex', NaN, '2'), '\'6162\'',
  () => Buffer.from('abc').toString(undefined, 1), '\'bc\'',
  () => Buffer.from('abc').toString(null), 'TypeError ERR_UNKNOWN_ENCODING',
  () => Buffer.from('abc').toString('nope'), 'TypeError ERR_UNKNOWN_ENCODING',
  () => Buffer.from('abc').toString(''), 'TypeError ERR_UNKNOWN_ENCODING',
  () => Buffer.from('abc', null), '<616263>',
  () => Buffer.from('abc', 5), '<616263>',
  () => Buffer.from('abc', ''), '<616263>',
  () => Buffer.from('abc', 'nope'), 'TypeError ERR_UNKNOWN_ENCODING',
  () => Buffer.from([ 1, 2.5, -1, '7', 300, NaN, null, 'x' ]), '<0102ff072c000000>',
  () => Buffer.from(new Uint16Array([ 1, 300 ])), '<012c>',
  () => Buffer.from(new Uint8Array([ 1, 2, 3, 4 ]).buffer, 1, 2), '<0203>',
  () => Buffer.from(new Uint8Array([ 1, 2, 3, 4 ]).buffer, NaN, NaN), '<>',
  () => Buffer.from(new Uint8Array([ 1, 2, 3, 4 ]).buffer, 1.5), '<020304>',
  () => Buffer.from(new ArrayBuffer(4), 5), 'RangeError ERR_BUFFER_OUT_OF_BOUNDS',
  () => Buffer.from(new ArrayBuffer(4), 1, 9), 'RangeError ERR_BUFFER_OUT_OF_BOUNDS',
  () => Buffer.from({ type: 'Buffer', data: [ 1, 2 ] }), '<0102>',
  () => Buffer.from(new String('abc')), '<616263>',
  () => Buffer.from({ [Symbol.toPrimitive]() { return 'prim'; } }), '<7072696d>',
  () => Buffer.from({ length: 2, 0: 5, 1: 6 }), '<0506>',
  () => Buffer.from({ length: '2', 0: 5, 1: 6 }), '<>',
  () => Buffer.from(5), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.from(null), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.from(), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.from(Symbol()), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.alloc(2.5), '<0000>',
  () => Buffer.alloc(-0), '<>',
  () => Buffer.alloc(-1), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc('3'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.alloc(NaN), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc(2 ** 53), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc(5, 'ab'), '<6162616261>',
  () => Buffer.alloc(5, 3), '<0303030303>',
  () => Buffer.alloc(5, ''), '<0000000000>',
  () => Buffer.alloc(5, 'abc', 'hex'), '<ababababab>',
  () => Buffer.alloc(5, b), '<6162636465>',
  () => Buffer.alloc(5, null), '<0000000000>',
  () => Buffer.concat([]), '<>',
  () => Buffer.concat([], 5), '<>',
  () => Buffer.concat(), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.concat('a'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.concat({ length: 1, 0: b }), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.concat([ b, 1 ]), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.concat([ 'abc' ]), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.concat([ new Uint16Array(2) ]), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.concat([ new DataView(new ArrayBuffer(2)) ]), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.concat([ , b ]), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.concat([ b, 1 ], 3), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.concat([ b ], -1), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.concat([ b ], 2.5), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.concat([ b ], '3'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.concat([ b, b ], 3), '<616263>',
  () => Buffer.concat([ b ], 9), '<616263646566000000>',
  () => b.copy('abc'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.copy(), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.copy(b, -1), 'RangeError ERR_OUT_OF_RANGE',
  () => b.copy(b, 0, 7), 'RangeError ERR_OUT_OF_RANGE',
  () => b.copy(b, 0, 6), '0',
  () => b.copy(b, 0, 0, -1), 'RangeError ERR_OUT_OF_RANGE',
  () => b.copy(Buffer.alloc(9), 0, 0, 99), '6',
  () => b.copy(Buffer.alloc(9), null, null, null), '0',
  () => b.copy(Buffer.alloc(9), NaN, NaN, NaN), '0',
  () => b.copy(Buffer.alloc(9), '1', '2', '4'), '2',
  () => [ new Uint16Array(4) ].map(x => b.copy(x, 1) + ' ' + x.join()), '\'6 24832,25442,25956,102\'',
  () => [ new DataView(new ArrayBuffer(4)) ].map(x => b.copy(x, 1) + ' ' + x.getUint8(1)), '\'3 97\'',
  () => [ Buffer.alloc(4) ].map(x => b.copy(x, 1.7, 0.5) + ' ' + x.join()), '\'3 0,97,98,99\'',
  () => b.compare(), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.compare(b, undefined, undefined, undefined, undefined), '0',
  () => b.compare('abc'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.compare(Buffer.from('cd'), 0, 2, 2, 4), '0',
  () => b.compare(b, null), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.compare(b, 0, 7), 'RangeError ERR_OUT_OF_RANGE',
  () => b.compare(b, 7, 6), '1',
  () => b.compare(b, 0, 6, 7, 6), '-1',
  () => Buffer.compare(new Uint16Array(2), b), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.compare(b, 'x'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.equals('abcdef'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.equals(new Uint8Array([ 97, 98, 99, 100, 101, 102 ])), 'true',
  () => [ 'indexOf', 'lastIndexOf', 'includes' ].map(f => [ 99, 355, 99.9, -157 ].map(x => b[f](x))), '2 2 2 2 2 2 2 2 true true true true',
  () => [ 'indexOf', 'lastIndexOf', 'includes' ].map(f => [ undefined, 3, -4, -99, 99, null, {}, [], NaN, 1.9 ].map(x => b[f]('cd', x))), '2 -1 2 2 -1 2 2 2 2 2 2 2 2 -1 2 -1 2 -1 2 -1 true false true true false true true true true true',
  () => [ 'indexOf', 'lastIndexOf', 'includes' ].map(f => [ undefined, 3, 99, -2 ].map(x => b[f]('', x))), '0 3 6 4 6 3 6 4 true true true true',
  () => [ 'indexOf', 'lastIndexOf', 'includes' ].map(f => [ b[f]('6364', 0, 'hex'), b[f]('6364', 'hex'), b[f]('cd', undefined, 'latin1'), b[f](new Uint8Array([ 100, 101 ])), b[f](new Uint8Array(0), 2), b[f]('abcdef'), b[f]('abcdefg') ]), '2 2 2 3 2 0 -1 -1 2 2 3 2 0 -1 true true true true true true false',
  () => [ 'indexOf', 'lastIndexOf', 'includes' ].map(f => [ Buffer.from('xüy')[f]('ü'), Buffer.from('x\u20acy')[f]('\u20ac') ]), '1 1 1 1 true true',
  () => b.indexOf('cd', 0, 'nope'), 'TypeError ERR_UNKNOWN_ENCODING',
  () => b.indexOf(new Uint16Array(1)), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.indexOf(null), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.indexOf(), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.subarray(1.9, '4'), '<626364>',
  () => b.subarray(NaN, undefined), '<616263646566>',
  () => b.subarray(null), '<616263646566>',
  () => b.subarray(-2), '<6566>',
  () => b.slice(1, -1), '<62636465>',
  () => b.slice('1', '3'), '<6263>',
  () => b.slice(-Infinity, Infinity), '<616263646566>',
  () => b.slice(4, 2), '<>',
  () => Buffer.prototype.toString.call(new Uint8Array([ 97, 98 ])), '\'ab\'',
  () => Buffer.prototype.subarray.call(new Uint8Array([ 97, 98 ]), 1), '<62>',
  () => Buffer.isBuffer(Buffer.prototype.slice.call(new Uint8Array([ 97, 98 ]), 1)), 'false',
  () => Buffer.prototype.copy.call(new Uint8Array([ 97, 98 ]), Buffer.alloc(3)), '2',
  () => Buffer.prototype.equals.call(new Uint8Array([ 97, 98 ]), b), 'false',
  () => [ b, new Uint8Array(1), {}, null, 5, 'a', Object.create(b), Object.create(Buffer.prototype), Buffer.prototype ].map(x => Buffer.isBuffer(x)), 'true false false false false false true true false',
  () => [ 'hex', 'HEX', 'utf8', 'utf-8', 'binary', 'nope', '', null, 5 ].map(x => Buffer.isEncoding(x)), 'true true true true true false false false false',
  () => b.readUInt8(6), 'RangeError ERR_OUT_OF_RANGE',
  () => b.readUInt8(-1), 'RangeError ERR_OUT_OF_RANGE',
  () => b.readUInt8(1.5), 'RangeError ERR_OUT_OF_RANGE',
  () => b.readUInt8('1'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.readUInt8(), '97',
  () => b.readUInt32LE(3), 'RangeError ERR_OUT_OF_RANGE',
  () => b.readUInt32LE(2), '1717920867',
  () => b.readInt16BE(5), 'RangeError ERR_OUT_OF_RANGE',
  () => b.readDoubleLE(0), 'RangeError ERR_BUFFER_OUT_OF_BOUNDS',
  () => b.readUIntBE(0, 7), 'RangeError ERR_OUT_OF_RANGE',
  () => b.readUIntBE(0), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.readUIntBE(3, 4), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc(4).writeUInt8(256), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc(4).writeUInt8(-1), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc(4).writeInt8(128), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc(4).writeInt16LE(-32768), '2',
  () => Buffer.alloc(4).writeUInt32BE(2 ** 32), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc(4).writeUInt32BE(5, 1), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc(4).writeUIntLE(1, 0, 7), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc(4).writeUIntLE(2 ** 24, 0, 3), 'RangeError ERR_OUT_OF_RANGE',
  () => [ Buffer.alloc(4) ].map(x => x.writeUInt16LE('513', 1) + ' ' + x.join()), '\'3 0,1,2,0\'',
  () => [ Buffer.alloc(4) ].map(x => x.writeUInt8(undefined) + ' ' + x.join()), '\'1 0,0,0,0\'',
  () => [ Buffer.alloc(4) ].map(x => x.writeUInt8(1.9, 2) + ' ' + x.join()), '\'3 0,0,1,0\'',
  () => [ Buffer.alloc(4) ].map(x => x.writeFloatBE('1.5') + ' ' + x.join()), '\'4 63,192,0,0\'',
  () => [ 'YQ==', 'YWI=', 'YWJj', 'YQ', 'Y Q = =', '' ].map(atob), '\'a\' \'ab\' \'abc\' \'a\' \'a\' \'\'',
  () => [ 'a', 'é', '', 'abc' ].map(btoa), '\'YQ==\' \'6Q==\' \'\' \'YWJj\'',
  () => Buffer.prototype.toString.call([ 97, 98 ]), 'TypeError ERR_INVALID_ARG_TYPE',
  () => [ Buffer.alloc(8, 46) ].map(x => [ x.write('ab'), x.write('cd', 3), x.write('efgh', 5, 2), x.write('4142', 2, 'hex'), x.write('43', 7, 1, 'hex'), x.toString() ]), '2 2 2 2 1 \'abABdefC\'',
  () => [ Buffer.alloc(8, 46) ].map(x => [ x.write('6162', 'hex'), x.write('6364', undefined, undefined, 'hex'), x.write('ab', undefined, 1), x.toString() ]), '2 4 2 \'ab64....\'',
  () => [ Buffer.alloc(8, 46) ].map(x => [ x.write('é€', 0, 4), x.write('é€', 4, 'latin1'), x.write('é€a', 6, 'ucs2'), x.toString('latin1') ]), '2 2 2 \'\u00c3\u00a9..\u00e9\u00ac\u00e9\u0000\'',
  () => [ Buffer.alloc(8, 46) ].map(x => [ x.write('YWJjZGVm', 1, 'base64'), x.write('YWJjZGVm', 6, 'base64url'), x.write('ZZZZ\u0141ZZ==ZZ', 0, 6, 'base64'), x.toString('latin1') ]), '6 2 4 \'e\u0096Yedeab\'',
  () => [ Buffer.alloc(4, 46) ].map(x => [ x.write('abcdefgh'), x.write('', 4), x.write('ab', 4), x.write('abc', 3, 1, ''), x.toString('latin1') ]), '4 0 0 1 \'abca\'',
  () => Buffer.alloc(4).write(), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.alloc(4).write(5), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.alloc(4).write('a', 5), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc(4).write('a', -1), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc(4).write('a', 1.5), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc(4).write('a', 0, 5), 'RangeError ERR_OUT_OF_RANGE',
  () => Buffer.alloc(4).write('a', 3, 2), '1',
  () => Buffer.alloc(4).write('a', '1', 2), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.alloc(4).write('a', 0, 1, 'nope'), 'TypeError ERR_UNKNOWN_ENCODING',
  () => Buffer.alloc(4).write('a', 'nope'), 'TypeError ERR_UNKNOWN_ENCODING',
  () => Buffer.alloc(4).write('a', null), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.readUIntBE(0, NaN), 'RangeError ERR_OUT_OF_RANGE',
  () => b.readUIntBE(0, 2.5), 'RangeError ERR_OUT_OF_RANGE',
  () => b.readUIntBE(0, '2'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.readUIntBE(undefined, 2), 'TypeError ERR_INVALID_ARG_TYPE',
  () => [ [ 5 ], [ 300 ], [ -1 ], [ 1.9 ], [ NaN ], [ 2 ** 32 + 7 ], [ true ], [ null ], [ undefined ], [ '7' ], [ '' ], [ 'ab' ], [ 'é' ], [ 'é', 'latin1' ], [ '4142', 'hex' ], [ 'QUJD', 1, 'base64' ], [ 'ab', 1, 5, 'utf16le' ], [ 5, 2 ], [ 5, 2, 4 ], [ 5, 4, 2 ], [ 5, undefined, 2 ], [ 'ab', undefined, 2 ], [ 5, 6 ], [ new Uint8Array([ 1, 2, 3 ]) ], [ [ 1, 2 ] ] ].map(x => Buffer.alloc(6, 46).fill(...x).toString('hex')), '\'050505050505\' \'2c2c2c2c2c2c\' \'ffffffffffff\' \'010101010101\' \'000000000000\' \'070707070707\' \'010101010101\' \'000000000000\' \'000000000000\' \'373737373737\' \'000000000000\' \'616261626162\' \'c3a9c3a9c3a9\' \'e9e9e9e9e9e9\' \'414241424142\' \'2e4142434142\' \'2e610062002e\' \'2e2e05050505\' \'2e2e05052e2e\' \'2e2e2e2e2e2e\' \'050505050505\' \'616261626162\' \'2e2e2e2e2e2e\' \'010203010203\' \'000000000000\'',
  () => b.fill(1, 7), '<616263646566>',
  () => b.fill(1, 0, 7000), 'RangeError ERR_OUT_OF_RANGE',
  () => b.fill(1, -1), 'RangeError ERR_OUT_OF_RANGE',
  () => b.fill(1, 1.5), 'RangeError ERR_OUT_OF_RANGE',
  () => b.fill(1, '1'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => b.fill('a', 0, 1, 'nope'), 'TypeError ERR_UNKNOWN_ENCODING',
  () => b.fill('a', 'nope'), 'TypeError ERR_UNKNOWN_ENCODING',
  () => b.fill('a', 0, 1, 5), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.alloc(4).fill('zz', 'hex'), 'TypeError ERR_INVALID_ARG_VALUE',
  () => Buffer.alloc(4).fill(new Uint8Array(0)), 'TypeError ERR_INVALID_ARG_VALUE',
  () => [ Buffer.alloc(3, 5), Buffer.alloc(3, 'ab'), Buffer.alloc(3, '6162', 'hex'), Buffer.alloc(3, ''), Buffer.alloc(0, 'ab'), Buffer.alloc(3, new Uint8Array([ 7, 8 ])) ], '<050505> <616261> <616261> <000000> <> <070807>',
  () => Buffer.concat(Object.assign([ b, b ], { length: 5000 })), 'TypeError ERR_INVALID_ARG_TYPE',
  () => Buffer.concat([ b, , b ]), 'TypeError ERR_INVALID_ARG_TYPE'
];
for (let i = 0; i < cases.length; i += 2) same(run(cases[i]), cases[i + 1], `case ${i / 2}`);

if (failed !== 0) throw new Error(`${failed} failed`);
console.log('ok');
