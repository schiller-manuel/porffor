// Buffer, TextEncoder and TextDecoder against a plain utf-8 encoder and decoder
const check = (actual, expected, what) => {
  if (actual !== expected) throw new Error(`${what}: got ${actual}, expected ${expected}`);
};

const encode = s => {
  const out = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) {
      const low = s.charCodeAt(i + 1);
      if (low >= 0xdc00 && low < 0xe000) {
        c = 0x10000 + ((c - 0xd800) << 10) + (low - 0xdc00);
        i++;
      }
    }
    if (c >= 0xd800 && c < 0xe000) c = 0xfffd;
    if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
};

const decode = (bytes, from = 0, to = bytes.length) => {
  const out = [];
  let i = from;
  while (i < to) {
    const b = bytes[i++];
    let need = 0, lower = 0x80, upper = 0xbf, c = b;
    if (b >= 0xc2 && b < 0xe0) {
      need = 1;
      c = b & 31;
    } else if (b >= 0xe0 && b < 0xf0) {
      need = 2;
      c = b & 15;
      if (b === 0xe0) lower = 0xa0;
      if (b === 0xed) upper = 0x9f;
    } else if (b >= 0xf0 && b < 0xf5) {
      need = 3;
      c = b & 7;
      if (b === 0xf0) lower = 0x90;
      if (b === 0xf4) upper = 0x8f;
    } else if (b >= 0x80) c = 0xfffd;
    for (; need > 0; need--) {
      if (i >= to || bytes[i] < lower || bytes[i] > upper) {
        c = 0xfffd;
        break;
      }
      c = (c << 6) | (bytes[i++] & 63);
      lower = 0x80;
      upper = 0xbf;
    }
    if (c > 0xffff) out.push(0xd800 + ((c - 0x10000) >> 10), 0xdc00 + ((c - 0x10000) & 0x3ff));
      else out.push(c);
  }
  return out;
};

const show = s => JSON.stringify(s.length > 60 ? `${s.slice(0, 60)}… (${s.length})` : s);

const sameBytes = (actual, expected, what) => {
  check(actual.length, expected.length, `${what} length`);
  for (let i = 0; i < expected.length; i++) if (actual[i] !== expected[i]) check(actual[i], expected[i], `${what} byte ${i}`);
};

const sameUnits = (actual, units, what) => {
  check(typeof actual, 'string', what);
  check(actual.length, units.length, `${what} length`);
  for (let i = 0; i < units.length; i++) if (actual.charCodeAt(i) !== units[i]) check(actual.charCodeAt(i), units[i], `${what} unit ${i}`);
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const room = Buffer.alloc(200);

const testText = s => {
  const bytes = encode(s), what = show(s);
  check(Buffer.byteLength(s), bytes.length, `byteLength ${what}`);
  const buf = Buffer.from(s);
  sameBytes(buf, bytes, `Buffer.from ${what}`);
  sameBytes(encoder.encode(s), bytes, `encode ${what}`);

  const units = decode(bytes);
  sameUnits(buf.toString(), units, `toString ${what}`);
  if (bytes.length > 190) return;

  // the bytes around it stay
  room.fill(0xaa);
  check(room.write(s, 3), bytes.length, `write ${what}`);
  sameBytes(room.subarray(3, 3 + bytes.length), bytes, `write ${what}`);
  check(room[2] + room[3 + bytes.length], 0xaa * 2, `around write ${what}`);
};

// the units and bytes of the whole characters that fit
const fits = (s, cap) => {
  let read = 0, written = 0;
  while (read < s.length) {
    const c = s.codePointAt(read), size = encode(String.fromCodePoint(c)).length;
    if (written + size > cap) break;
    written += size;
    read += c > 0xffff ? 2 : 1;
  }
  return [ read, written ];
};

const testRoom = (s, cap, written, what) => {
  sameBytes(room.subarray(5, 5 + written), encode(s).slice(0, written), what);
  for (let i = 5 + written; i < 5 + cap + 9; i++) check(room[i], 0xaa, `${what} behind at ${i}`);
};

const testWrite = (s, cap) => {
  const written = fits(s, cap)[1], what = `write ${show(s)} in ${cap} bytes`;
  room.fill(0xaa);
  check(room.write(s, 5, cap), written, what);
  testRoom(s, cap, written, what);
};

const testInto = (s, cap) => {
  const [ read, written ] = fits(s, cap), what = `encodeInto ${show(s)} in ${cap} bytes`;
  room.fill(0xaa);
  const result = encoder.encodeInto(s, room.subarray(5, 5 + cap));
  check(result.read, read, `read ${what}`);
  check(result.written, written, `written ${what}`);
  testRoom(s, cap, written, what);
};

// the same text as one byte and as two bytes per character
const wide = s => `\u2713${s}`.slice(1);

const letters = 'The quick brown fox jumps over the lazy dog 0123456789';
const special = [
  '\x7f', '\x80', '\xe9', '\xff', '\u0100', '\u07ff', '\u0800', '\u20ac', '\ud7ff', '\ue000', '\ufffd', '\uffff',
  '\u{10000}', '\u{1f600}', '\u{10ffff}', '\ud800', '\udbff', '\udc00', '\udfff', '\udc00\ud800', '\ud83d\ud83d\ude00'
];
for (const length of [ 0, 1, 2, 3, 4, 5, 7, 8, 9, 15, 16, 17, 23, 31, 32, 33, 40, 41 ]) {
  const ascii = letters.slice(0, length);
  testText(ascii);
  testText(wide(ascii));
  for (let at = 0; at <= length; at++) {
    for (const c of special) testText(ascii.slice(0, at) + c + ascii.slice(at));
  }
}

for (const s of [ 'plain ascii text', 'caf\xe9 \xe0 la cr\xe8me', 'a\u20acb\u{1f600}c\u07ffd', '\ud800x\udc00\u20ac\ud83d', '\u{1f600}\u{1f601}\u{1f602}' ]) {
  for (const text of [ s, wide(s) ]) {
    for (let cap = 0; cap < 24; cap++) {
      testWrite(text, cap);
      testInto(text, cap);
    }
  }
}

let seed = 12345;
const random = n => {
  seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
  return (seed >>> 8) % n;
};

for (let k = 0; k < 400; k++) {
  let s = '';
  const rare = 1 + random(12);
  for (let i = random(60); i > 0; i--) s += random(rare) === 0 ? special[random(special.length)] : letters[random(letters.length)];
  testText(s);
  // not encodeInto, in node it can stop early
  testWrite(s, random(80));
}

// text longer than the blocks it is counted in, with a pair on the border
for (const at of [ 8189, 8190, 8191, 8192, 8193, 16383 ]) {
  testText(`${'a'.repeat(at)}\u{1f600}${'b'.repeat(9)}`);
  testText(`${'\u20ac'.repeat(at)}\u{1f600}\xe9`);
}
testText('\u{1f600}'.repeat(9000));
testText('\xe9'.repeat(20000));

// broken bytes
const parts = [
  0x41, 0x7f, 0x80, 0x8f, 0x90, 0x9f, 0xa0, 0xbf, 0xc0, 0xc1, 0xc2, 0xdf, 0xe0, 0xe1, 0xec, 0xed, 0xee, 0xef,
  0xf0, 0xf1, 0xf3, 0xf4, 0xf5, 0xff
];
const strict = new TextDecoder('utf-8', { fatal: true });
for (let k = 0; k < 3000; k++) {
  const bytes = [];
  const kind = random(4);
  for (let i = random(40); i > 0; i--) {
    if (kind === 0) bytes.push(parts[random(parts.length)]);
      else if (random(kind * 4) === 0) bytes.push(parts[random(parts.length)]);
      else if (random(3) === 0) bytes.push(...encode(special[random(special.length)]));
      else bytes.push(0x61 + random(26));
  }
  const buf = Buffer.from(bytes), units = decode(bytes), what = `bytes ${bytes}`;
  sameUnits(buf.toString(), units, what);
  sameUnits(decoder.decode(buf), units, what);
  const from = random(bytes.length + 1), to = from + random(bytes.length - from + 1);
  sameUnits(buf.toString('utf8', from, to), decode(bytes, from, to), `${what} from ${from} to ${to}`);
  sameUnits(decoder.decode(new Uint8Array(buf).subarray(from, to)), decode(bytes, from, to), `${what} from ${from} to ${to}`);

  // valid if the text gives the same bytes again
  const again = encode(String.fromCharCode(...units));
  const valid = again.length === bytes.length && again.every((x, i) => x === bytes[i]);
  let strictly = true;
  try {
    strict.decode(buf);
  } catch (e) {
    if (!(e instanceof TypeError)) throw e;
    strictly = false;
  }
  check(strictly, valid, `fatal ${what}`);
}

// decoded text is like any other
const cafe = Buffer.from('caf\xe9').toString();
check(cafe, 'caf\xe9', 'latin1');
check(new Map([ [ 'caf\xe9', 1 ] ]).get(cafe), 1, 'latin1 key');
check({ '\u20ac': 2 }[Buffer.from([ 0xe2, 0x82, 0xac ]).toString()], 2, 'wide key');
check(Buffer.from('plain').toString() + cafe, 'plaincaf\xe9', 'joined');

// a stream cut anywhere
const story = '\ufeffa\xe9\u20ac\u{1f600}z\u{10ffff}';
const all = encode(story);
for (let i = 0; i <= all.length; i++) {
  const half = new TextDecoder();
  const first = half.decode(new Uint8Array(all.slice(0, i)), { stream: true });
  check(first + half.decode(new Uint8Array(all.slice(i))), story.slice(1), `stream cut at ${i}`);
}
check(new TextDecoder('utf-8', { ignoreBOM: true }).decode(new Uint8Array(all)), story, 'ignoreBOM');
check(decoder.decode(new Uint8Array(all)), story.slice(1), 'bom');

// what is encoded is an ordinary array with a buffer of its own
const made = encoder.encode('h\xe9');
check(made instanceof Uint8Array, true, 'instanceof');
check(Buffer.isBuffer(made), false, 'not a Buffer');
check(Buffer.isBuffer(Buffer.from('h\xe9')), true, 'a Buffer');
check(made.byteOffset, 0, 'byteOffset');
check(made.buffer.byteLength, 3, 'buffer.byteLength');
check(made.buffer.resizable, false, 'buffer.resizable');
made[0] = 0x48;
made.name = 'x';
check(String(new Uint8Array(made.buffer)), '72,195,169', 'buffer');
check(String(made.subarray(1)), '195,169', 'subarray');
check(Object.keys(made).join(), '0,1,2,name', 'keys');
check(String(new Uint8Array(made.buffer.slice(1))), '195,169', 'buffer.slice');
check(encoder.encode('').length, 0, 'empty');
check(encoder.encode('').buffer.byteLength, 0, 'empty buffer');

check(encoder.encode().length, 0, 'encode()');
check(String(encoder.encode(null)), '110,117,108,108', 'encode(null)');
check(String(encoder.encode(12)), '49,50', 'encode(12)');
check(String(encoder.encode({ toString: () => '\xe9' })), '195,169', 'encode(object)');
check(String(encoder.encode(new String('ab'))), '97,98', 'encode(String)');
let thrown;
try {
  encoder.encode(Symbol());
} catch (e) {
  thrown = e;
}
check(thrown instanceof TypeError, true, 'encode(symbol)');

let grown = '';
for (let i = 0; i < 100; i++) grown += i % 7 ? 'x' : '\u20ac';
testText(grown);
grown += '\xe9';
sameBytes(encoder.encode(grown), encode(grown), 'grown text');

check(Buffer.byteLength(''), 0, 'byteLength empty');
check(Buffer.byteLength('h\xe9', 'utf8'), 3, 'byteLength utf8');
check(Buffer.byteLength('h\xe9', 'UTF-8'), 3, 'byteLength UTF-8');
check(Buffer.byteLength('h\xe9', 'latin1'), 2, 'byteLength latin1');
check(Buffer.byteLength('h\xe9', 'utf16le'), 4, 'byteLength utf16le');
check(Buffer.byteLength('abcd', 'hex'), 2, 'byteLength hex');
check(Buffer.byteLength('YWI=', 'base64'), 2, 'byteLength base64');
check(Buffer.byteLength('h\xe9', 'nope'), 3, 'byteLength unknown');
check(Buffer.byteLength('h\xe9', null), 3, 'byteLength null');
for (const [ encoding, n ] of [
  [ 'Latin1', 4 ], [ 'BINARY', 4 ], [ 'ascii', 4 ], [ 'UCS-2', 8 ], [ 'base64url', 2 ], [ 'HEX', 2 ], [ 'utf-8 ', 5 ], [ '', 5 ],
  [ 0, 5 ], [ 5, 5 ], [ {}, 5 ], [ { toString: () => 'hex' }, 2 ], [ [ 'latin1' ], 4 ]
]) check(Buffer.byteLength('ab\xe9=', encoding), n, `byteLength ${JSON.stringify(encoding)}`);
check(Buffer.byteLength(new Uint16Array(3)), 6, 'byteLength view');
thrown = undefined;
try {
  Buffer.byteLength(5);
} catch (e) {
  thrown = e;
}
check(thrown?.code, 'ERR_INVALID_ARG_TYPE', 'byteLength number');

console.log('ok');
