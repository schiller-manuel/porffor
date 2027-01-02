// TextEncoder: text of every short length and kind, targets of every size, and arguments it doesn't take
const fail = what => {
  throw new Error(what);
};
const same = (a, b, what) => {
  if (!Object.is(a, b)) fail(`${what}: ${String(a)} instead of ${String(b)}`);
};

// one character at a time, to compare with: the bytes, and the units and bytes used after each character
const utf8 = text => {
  const bytes = [], ends = [ [ 0, 0 ] ];
  let read = 0;
  for (const char of text) {
    let c = char.codePointAt(0);
    if (c >= 0xd800 && c < 0xe000) c = 0xfffd;
    if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | c >> 6, 0x80 | c & 63);
      else if (c < 0x10000) bytes.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      else bytes.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    read += char.length;
    ends.push([ read, bytes.length ]);
  }
  return { text, bytes, ends };
};

const encoder = new TextEncoder();
const name = text => `${text.length} units ${JSON.stringify(text)}`;

const checkEncode = ({ text, bytes: want }) => {
  const got = encoder.encode(text);
  same(Object.getPrototypeOf(got), Uint8Array.prototype, `prototype for ${name(text)}`);
  same(got.length, want.length, `length for ${name(text)}`);
  same(got.byteOffset, 0, `offset for ${name(text)}`);
  same(got.buffer.byteLength, want.length, `buffer for ${name(text)}`);
  for (let i = 0; i < want.length; i++) if (got[i] !== want[i]) fail(`byte ${i} of ${name(text)}: ${got[i]} instead of ${want[i]}`);
  same(Buffer.byteLength(text), want.length, `Buffer.byteLength for ${name(text)}`);
  return got;
};

const space = new Uint8Array(40000);
const checkInto = ({ text, bytes, ends }, room) => {
  let last = ends.length - 1;
  while (ends[last][1] > room) last--;
  const read = ends[last][0], written = ends[last][1];
  space.fill(0xaa, 0, room + 7);
  const got = encoder.encodeInto(text, space.subarray(3, 3 + room));
  if (got.read !== read || got.written !== written) fail(`${name(text)} into ${room}: read ${got.read} instead of ${read}, wrote ${got.written} instead of ${written}`);
  for (let i = 0; i < room + 7; i++) {
    const want = i >= 3 && i < written + 3 ? bytes[i - 3] : 0xaa;
    if (space[i] !== want) fail(`byte ${i - 3} for ${name(text)} into ${room}: ${space[i]} instead of ${want}`);
  }
};

const ascii = 'The quick brown fox jumps over the lazy dog, 0123456789 times.';
const others = [ '\x80', '\xff', '\u0100', '\u07ff', '\u0800', '\uffff', '\ud83d\ude00', '\ud800', '\udfff' ];
const seen = [];
for (let n = 0; n <= 40; n++) {
  const text = ascii.slice(0, n), all = utf8(text);
  seen.push([ text, checkEncode(all) ]);
  for (let room = 0; room <= n + 2; room++) checkInto(all, room);

  // one character that is not ascii at each place: two bytes from one-byte text, two, three and four from two-byte text
  if (n <= 9 || n === 16 || n === 17) for (let k = 0; k < others.length; k++) {
    for (let at = n < 10 ? 0 : k; at <= n; at += n < 10 ? 1 : 5) {
      const mixed = utf8(text.slice(0, at) + others[k] + text.slice(at));
      checkEncode(mixed);
      for (let room = at; room <= at + 4; room++) checkInto(mixed, room);
      checkInto(mixed, n + 1);
      checkInto(mixed, n + 3);
      checkInto(mixed, n * 3 + 9);
    }
  }
}
// the results share nothing
for (const [ text, bytes ] of seen) {
  same(bytes.length, text.length, 'length kept');
  for (let i = 0; i < text.length; i++) same(bytes[i], text.charCodeAt(i), 'byte kept');
}

// longer text, with other characters at the ends of the blocks it is read in
for (const n of [ 63, 64, 65, 100, 9000 ]) {
  const text = ascii.repeat(Math.ceil(n / ascii.length)).slice(0, n);
  checkEncode(utf8(text));
  for (const other of n > 1000 ? [ '\u20ac' ] : [ '\xfc', '\ud83d\ude00', '\udc00' ]) for (const at of [ 0, 31, 32, n - 9, n - 8, n - 1, n ]) {
    const mixed = utf8(text.slice(0, at) + other + text.slice(at));
    checkEncode(mixed);
    checkInto(mixed, at + 1);
    checkInto(mixed, n);
    checkInto(mixed, n + 4);
  }
}
// 32 units at most for one-byte text, with more node drops a last character that just fits
for (const text of [ '\xe9'.repeat(32), '\u20ac'.repeat(33), '\ud83d\ude00'.repeat(17), '\ud83d'.repeat(17), '\ude00\ud83d'.repeat(9) ]) {
  const all = utf8(text);
  checkEncode(all);
  for (let room = 0; room <= all.bytes.length + 1; room++) checkInto(all, room);
}

// text that grew piece by piece
let grown = '';
for (let i = 0; i < 50; i++) {
  grown += i % 7 === 6 ? '\xe9' : 'ab';
  const all = utf8(grown);
  checkEncode(all);
  checkInto(all, 40);
}
grown += '\u20ac';
checkEncode(utf8(grown));

// other values become text
let calls = '';
const object = {
  toString() {
    calls += 's';
    return 'text';
  },
  valueOf() {
    calls += 'v';
    return 1;
  }
};
const text = (...args) => Buffer.from(encoder.encode(...args)).toString();
same(text(), '', 'encode()');
same(text(undefined), '', 'encode(undefined)');
same(text(null), 'null', 'encode(null)');
same(text(12.5), '12.5', 'encode(12.5)');
same(text(true), 'true', 'encode(true)');
same(text([ 1, [ 2, 3 ] ]), '1,2,3', 'encode(array)');
same(text(object), 'text', 'encode(object)');
same(text(new String('wrapped')), 'wrapped', 'encode(new String)');
same(calls, 's', 'conversions');
try {
  encoder.encode(Symbol('x'));
  calls = 'no error';
} catch (e) {
  same(e instanceof TypeError, true, 'encode(symbol)');
}
same(calls, 's', 'encode(symbol)');

// the result of encodeInto is a plain object of its own
const target = new Uint8Array(8);
const first = encoder.encodeInto('abc', target), second = encoder.encodeInto('d', target);
same(first === second, false, 'objects');
same(JSON.stringify([ first, second ]), '[{"read":3,"written":3},{"read":1,"written":1}]', 'objects');
same(Object.getPrototypeOf(first), Object.prototype, 'prototype of the result');
first.read = 7;
delete first.written;
same(JSON.stringify([ first, second ]), '[{"read":7},{"read":1,"written":1}]', 'changed objects');
same(target.join(), '100,98,99,0,0,0,0,0', 'bytes');

// all that is a Uint8Array takes text
class Bytes extends Uint8Array {}
for (const make of [ n => new Bytes(n), n => Buffer.alloc(n), n => new Uint8Array(new SharedArrayBuffer(n)) ]) {
  const bytes = make(6), got = encoder.encodeInto('a\xe9\u20acb', bytes);
  same(got.read, 3, 'read');
  same(got.written, 6, 'written');
  same(Array.from(bytes).join(), '97,195,169,226,130,172', 'bytes');
}
const own = new Uint8Array(4);
Object.defineProperty(own, 'length', { value: 1 });
same(encoder.encodeInto('abcd', own).written, 4, 'a length of its own');

// sizes that change
const buffer = new ArrayBuffer(4, { maxByteLength: 16 });
const tracking = new Uint8Array(buffer, 2), fixed = new Uint8Array(buffer, 1, 3);
const sizes = () => [ tracking, fixed ].map(x => encoder.encodeInto('abcdefgh', x).written).join();
same(sizes(), '2,3', 'at first');
buffer.resize(9);
same(sizes(), '7,3', 'larger');
same(Array.from(new Uint8Array(buffer)).join(), '0,97,98,99,99,100,101,102,103', 'bytes');
buffer.resize(3);
same(sizes(), '1,0', 'smaller');
buffer.resize(1);
same(sizes(), '0,0', 'too small');
buffer.resize(16);
same(sizes(), '8,3', 'large again');
const gone = new Uint8Array(4), goneText = encoder.encodeInto('ab', gone);
structuredClone(gone.buffer, { transfer: [ gone.buffer ] });
const none = encoder.encodeInto('ab', gone);
same(goneText.read, 2, 'before it is detached');
same(none.read, 0, 'read for a detached one');
same(none.written, 0, 'written for a detached one');

// anything else is an error, for the text first
const error = (run, message) => {
  try {
    run();
  } catch (e) {
    same(e instanceof TypeError, true, 'kind of error');
    same(e.code, 'ERR_INVALID_ARG_TYPE', 'code');
    same(e.message, message, 'message');
    return;
  }
  fail(`no error: ${message}`);
};
error(() => encoder.encodeInto(5, null), 'The "src" argument must be of type string. Received type number (5)');
error(() => encoder.encodeInto(), 'The "src" argument must be of type string. Received undefined');
error(() => encoder.encodeInto(new String('a'), own), 'The "src" argument must be of type string. Received an instance of String');
error(() => encoder.encodeInto('a'), 'The "dest" argument must be an instance of Uint8Array. Received undefined');
error(() => encoder.encodeInto('a', null), 'The "dest" argument must be an instance of Uint8Array. Received null');
error(() => encoder.encodeInto('a', 1.5), 'The "dest" argument must be an instance of Uint8Array. Received type number (1.5)');
error(() => encoder.encodeInto('a', [ 0, 0 ]), 'The "dest" argument must be an instance of Uint8Array. Received an instance of Array');
error(() => encoder.encodeInto('a', new ArrayBuffer(4)), 'The "dest" argument must be an instance of Uint8Array. Received an instance of ArrayBuffer');
error(() => encoder.encodeInto('a', new Uint16Array(4)), 'The "dest" argument must be an instance of Uint8Array. Received an instance of Uint16Array');
error(() => encoder.encodeInto('a', new Uint8ClampedArray(4)), 'The "dest" argument must be an instance of Uint8Array. Received an instance of Uint8ClampedArray');
error(() => encoder.encodeInto('a', new DataView(new ArrayBuffer(4))), 'The "dest" argument must be an instance of Uint8Array. Received an instance of DataView');

// node only has memory that can't change behind a flag, and writes to it
if (ArrayBuffer.prototype.transferToImmutable) {
  const fixed = new Uint8Array(new ArrayBuffer(4).transferToImmutable());
  let error = null;
  try {
    encoder.encodeInto('ab', fixed);
  } catch (e) {
    error = e;
  }
  same(error instanceof TypeError, true, 'encodeInto what can not change');
  same(fixed.join(), '0,0,0,0', 'what can not change');
}

// many of them, so that memory is collected in between
let sum = 0, want = 0;
const kept = [];
for (let i = 0; i < 20000; i++) {
  const word = `item ${i}`, bytes = encoder.encode(word), got = encoder.encodeInto(word, target);
  sum += bytes.length + got.read + got.written;
  want += word.length + 2 * Math.min(8, word.length);
  if (i % 1000 === 0) kept.push([ word, bytes, got ]);
}
same(sum, want, 'sum');
for (const [ word, bytes, got ] of kept) {
  same(Buffer.from(bytes).toString(), word, 'kept text');
  same(got.read, Math.min(8, word.length), 'kept result');
}

console.log('ok');
