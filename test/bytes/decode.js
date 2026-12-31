// TextDecoder: bytes of every short length and kind, in one piece and as a stream, from every kind of buffer and view
const fail = what => {
  throw new Error(what);
};
const same = (a, b, what) => {
  if (!Object.is(a, b)) fail(`${what}: ${typeof a === 'string' ? JSON.stringify(a) : String(a)} instead of ${typeof b === 'string' ? JSON.stringify(b) : String(b)}`);
};
const throws = (f, code, what) => {
  let error = null;
  try {
    f();
  } catch (e) {
    error = e;
  }
  if (!(error instanceof TypeError) || error.code !== code) fail(`${what}: ${error} ${error?.code} instead of ${code}`);
};

// one byte at a time, to compare with
const slow = ignoreBOM => {
  let need = 0, have = 0, c = 0, lower = 0x80, upper = 0xbf, started = ignoreBOM;
  return (bytes, stream) => {
    let out = '';
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      if (need === 0) {
        if (b < 0x80) out += String.fromCharCode(b);
        else if (b >= 0xc2 && b < 0xe0) {
          need = 1;
          c = b & 0x1f;
        } else if (b >= 0xe0 && b < 0xf0) {
          need = 2;
          c = b & 0xf;
          if (b === 0xe0) lower = 0xa0;
          if (b === 0xed) upper = 0x9f;
        } else if (b >= 0xf0 && b < 0xf5) {
          need = 3;
          c = b & 7;
          if (b === 0xf0) lower = 0x90;
          if (b === 0xf4) upper = 0x8f;
        } else out += '\ufffd';
        continue;
      }
      if (b >= lower && b <= upper) {
        c = c << 6 | b & 0x3f;
        if (++have === need) {
          out += String.fromCodePoint(c);
          need = have = 0;
        }
      } else {
        out += '\ufffd';
        need = have = 0;
        i--;
      }
      lower = 0x80;
      upper = 0xbf;
    }
    if (!stream && need > 0) {
      out += '\ufffd';
      need = have = 0;
      lower = 0x80;
      upper = 0xbf;
    }
    if (!started && out[0] === '\ufeff') {
      out = out.slice(1);
      started = true;
    }
    if (out.length > 0) started = true;
    if (!stream) started = ignoreBOM;
    return out;
  };
};

const decoders = [ [ new TextDecoder(), slow(false) ], [ new TextDecoder('utf8', { ignoreBOM: true }), slow(true) ] ];
const more = { stream: true };
const checkPieces = pieces => {
  for (const [ decoder, want ] of decoders) {
    for (let i = 0; i < pieces.length; i++) {
      const stream = i + 1 < pieces.length;
      same(stream ? decoder.decode(pieces[i], more) : decoder.decode(pieces[i]), want(pieces[i], stream), `piece ${i} of ${pieces.map(x => `[ ${x.join()} ]`).join()} with ignoreBOM ${decoder.ignoreBOM}`);
    }
  }
};
const check = list => {
  const bytes = Uint8Array.from(list);
  checkPieces([ bytes ]);
  for (let at = 0; at <= bytes.length; at++) checkPieces([ bytes.subarray(0, at), bytes.subarray(at), new Uint8Array(0) ]);
};

const ascii = Array.from('The quick brown fox jumps over the lazy dog, 0123456789 times.', c => c.charCodeAt(0));
const characters = [ [ 0xc2, 0x80 ], [ 0xc3, 0xbf ], [ 0xc4, 0x80 ], [ 0xdf, 0xbf ], [ 0xe0, 0xa0, 0x80 ], [ 0xed, 0x9f, 0xbf ], [ 0xee, 0x80, 0x80 ], [ 0xef, 0xbf, 0xbd ], [ 0xef, 0xbb, 0xbf ], [ 0xf0, 0x90, 0x80, 0x80 ], [ 0xf4, 0x8f, 0xbf, 0xbf ] ];
for (let n = 0; n <= 40; n++) {
  checkPieces([ Uint8Array.from(ascii.slice(0, n)) ]);
  checkPieces([ Uint8Array.from(ascii.slice(0, n)), Uint8Array.from(ascii.slice(n, n + 9)), Uint8Array.from(ascii.slice(0, 40 - n)) ]);
}
for (let n = 0; n <= 20; n++) {
  for (const c of characters) {
    check([ ...ascii.slice(0, n), ...c ]);
    checkPieces([ Uint8Array.from([ ...c, ...ascii.slice(0, n) ]) ]);
    checkPieces([ Uint8Array.from([ ...ascii.slice(0, n), ...c, ...c, ...ascii.slice(n, 24) ]) ]);
  }
}

// wrong ones: every pair and most groups of three and four of the bytes where something changes
const edges = [ 0x41, 0x7f, 0x80, 0x8f, 0x90, 0x9f, 0xa0, 0xbf, 0xc1, 0xc2, 0xdf, 0xe0, 0xe1, 0xed, 0xef, 0xf0, 0xf1, 0xf4, 0xf5, 0xff ];
for (const a of edges) {
  check([ a ]);
  for (const b of edges) {
    check([ a, b ]);
    for (const c of edges) {
      if (a < 0xe0) continue;
      checkPieces([ Uint8Array.from([ a, b, c ]) ]);
      checkPieces([ Uint8Array.from([ 0x41, a, b ]), Uint8Array.from([ c, 0x41 ]) ]);
      if (a >= 0xf0) {
        checkPieces([ Uint8Array.from([ a, b, c, 0x80 ]) ]);
        checkPieces([ Uint8Array.from([ a, b, c ]), Uint8Array.from([ 0xbf ]) ]);
      }
    }
  }
}

// anything, in up to four pieces. no marks, because node drops one that comes right after half a character at the start of a
// stream, the standard doesn't
const others = characters.filter(c => c[1] !== 0xbb);
let state = 12345;
const random = n => {
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  return (state >>> 0) % n;
};
for (let i = 0; i < 3000; i++) {
  const list = [], pieces = [];
  for (let n = random(12); n > 0; n--) {
    const kind = random(8);
    if (kind < 3) list.push(...ascii.slice(0, random(20)));
      else if (kind < 7) list.push(...others[random(others.length)]);
      else list.push(edges[random(edges.length)]);
  }
  const bytes = Uint8Array.from(list);
  let from = 0;
  for (let n = random(4); n > 0; n--) {
    const to = from + random(bytes.length - from + 1);
    pieces.push(bytes.subarray(from, to));
    from = to;
  }
  pieces.push(bytes.subarray(from));
  checkPieces(pieces);
}

// long ones
for (const c of [ [ 0x41 ], ...characters ]) {
  const list = [];
  while (list.length < 5000) list.push(...c, 0x20);
  checkPieces([ Uint8Array.from(list) ]);
}

// byte order marks: one counts, only at the start, and only for a decoder that looks for it
{
  const mark = [ 0xef, 0xbb, 0xbf ], bytes = (...list) => Uint8Array.from(list.flat());
  const decoder = new TextDecoder(), keeps = new TextDecoder('utf-8', { ignoreBOM: true });
  same(decoder.decode(bytes(mark)), '', 'only a mark');
  same(decoder.decode(bytes(mark, 65)), 'A', 'a mark and text');
  same(decoder.decode(bytes(mark, mark)), '\ufeff', 'two marks');
  same(decoder.decode(bytes(65, mark)), 'A\ufeff', 'a mark after text');
  same(keeps.decode(bytes(mark, 65)), '\ufeffA', 'a mark that is kept');
  same(decoder.decode(bytes(mark), more), '', 'only a mark in a stream');
  same(decoder.decode(bytes(mark, 65), more), '\ufeffA', 'the second mark of a stream');
  same(decoder.decode(bytes(mark)), '\ufeff', 'the last mark of a stream');
  same(decoder.decode(bytes(mark, 0xc3, 0xa9)), '\xe9', 'a mark after the stream has ended');
  same(decoder.decode(new Uint8Array(0), more), '', 'nothing in a stream');
  same(decoder.decode(bytes(mark, 66), more), 'B', 'a mark after nothing');
  same(decoder.decode(), '', 'the end of a stream');
  for (let at = 1; at < 3; at++) {
    same(decoder.decode(bytes(mark.slice(0, at)), more), '', 'a part of a mark');
    same(decoder.decode(bytes(mark.slice(at), 67), more), 'C', 'the rest of a mark');
    same(decoder.decode(bytes(mark)), '\ufeff', 'another mark');
  }
}

// every kind of buffer and view
{
  const decoder = new TextDecoder(), want = slow(false);
  const text = 'ab\u00e9cdefg\u20ac0123\ud83d\ude00456789 the end of these bytes, all of them', all = new TextEncoder().encode(text);
  const buffer = new ArrayBuffer(64);
  new Uint8Array(buffer).set(all.subarray(0, 64));
  const list = Array.from(new Uint8Array(buffer));
  same(decoder.decode(buffer), want(list, false), 'ArrayBuffer');
  const shared = new SharedArrayBuffer(64);
  new Uint8Array(shared).set(list);
  same(decoder.decode(shared), want(list, false), 'SharedArrayBuffer');
  for (const Type of [ Uint8Array, Int8Array, Uint8ClampedArray, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array, BigInt64Array, BigUint64Array ]) {
    const size = Type.BYTES_PER_ELEMENT;
    for (const over of [ buffer, shared ]) {
      for (const [ offset, length ] of [ [ 0, 64 / size ], [ 8, 3 ], [ 16, 0 ], [ 64, 0 ], [ 56, 8 / size ] ]) {
        same(decoder.decode(new Type(over, offset, length)), want(list.slice(offset, offset + length * size), false), `${Type.name} of ${length} at ${offset}`);
      }
      same(decoder.decode(new Type(over, 8)), want(list.slice(8), false), `${Type.name} from 8 on`);
    }
  }
  same(decoder.decode(new DataView(buffer, 3, 9)), want(list.slice(3, 12), false), 'DataView');
  same(decoder.decode(new DataView(buffer, 3)), want(list.slice(3), false), 'DataView to the end');
  same(decoder.decode(Buffer.from(text)), text, 'Buffer');
  same(decoder.decode(Buffer.from(text).subarray(2, 9)), text.slice(2, 8), 'part of a Buffer');
  class Bytes extends Uint8Array {
    get byteLength() {
      return 1;
    }
    get buffer() {
      return new ArrayBuffer(1);
    }
  }
  same(decoder.decode(new Bytes(buffer, 0, 9)), want(list.slice(0, 9), false), 'a class with other getters');
  same(new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(buffer, 0, 9)), want(list.slice(0, 9), false), 'fatal');
}

// buffers that change their size, and detached ones
for (const make of [ () => new TextDecoder(), () => new TextDecoder('utf-8', { fatal: true }), () => new TextDecoder('latin1'), () => new TextDecoder('utf-16le') ]) {
  const decoder = make(), wide = decoder.encoding === 'utf-16le' ? 2 : 1;
  const buffer = new ArrayBuffer(16, { maxByteLength: 32 });
  const fill = () => {
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.length; i += wide) bytes[i] = 97 + i / wide;
  };
  const text = (from, to) => 'abcdefghijklmnopqrstuvwxyz{|}~\x7f'.slice(from / wide, to / wide);
  const views = [ [ new Uint8Array(buffer, 4), 4, 0 ], [ new Uint8Array(buffer, 4, 12), 4, 12 ], [ new Uint16Array(buffer, 4), 4, 0, 2 ], [ new Uint16Array(buffer, 4, 6), 4, 12 ], [ new DataView(buffer, 4), 4, 0 ], [ new DataView(buffer, 4, 12), 4, 12 ] ];
  for (const size of [ 16, 24, 8, 4, 2, 0, 31, 16 ]) {
    buffer.resize(size);
    fill();
    // an odd byte at the end of utf-16 is a character of its own
    if (size % 2 === 0) same(decoder.decode(buffer), text(0, size), `${decoder.encoding} buffer of ${size}`);
    for (const [ view, from, length, unit = 1 ] of views) {
      const to = length ? from + length : size - (size - from) % unit;
      if (wide === 2 && to % 2 !== 0) continue;
      same(decoder.decode(view), to > size || to < from ? '' : text(from, to), `${decoder.encoding} ${view[Symbol.toStringTag]} of ${length} at ${from} in ${size}`);
    }
  }
  structuredClone(buffer, { transfer: [ buffer ] });
  same(decoder.decode(buffer), '', 'detached buffer');
  for (const [ view ] of views) same(decoder.decode(view), '', `detached ${view[Symbol.toStringTag]}`);

  const fixed = new Uint8Array(8).fill(65), part = new DataView(fixed.buffer, 2), last = new Uint16Array(fixed.buffer, 4, 1);
  structuredClone(fixed.buffer, { transfer: [ fixed.buffer ] });
  for (const view of [ fixed, part, last ]) same(decoder.decode(view), '', 'a view whose buffer is gone');
}

// options are read first, and may take the bytes away
{
  const decoder = new TextDecoder();
  let bytes = new Uint8Array(8).fill(65);
  same(decoder.decode(bytes, {
    get stream() {
      structuredClone(bytes.buffer, { transfer: [ bytes.buffer ] });
      return false;
    }
  }), '', 'bytes detached by an option');
  const buffer = new ArrayBuffer(8, { maxByteLength: 8 });
  bytes = new Uint8Array(buffer).fill(66);
  same(decoder.decode(bytes, {
    get stream() {
      buffer.resize(3);
      return 0;
    }
  }), 'BBB', 'bytes cut by an option');
  const log = [];
  throws(() => decoder.decode('text', {
    get stream() {
      log.push('stream');
    }
  }), 'ERR_INVALID_ARG_TYPE', 'text with options');
  same(log.join(), 'stream', 'options before the bytes');
  same(decoder.decode(Uint8Array.of(0xc3), { stream: 'yes' }), '', 'half a character');
  same(decoder.decode(Uint8Array.of(0xa9), { stream: '' }), '\xe9', 'its other half');
  same(decoder.decode(Uint8Array.of(0xa9), null), '\ufffd', 'null as options');
  same(decoder.decode(undefined, undefined), '', 'nothing');
  same(decoder.decode(), '', 'no arguments');
}

// arguments it doesn't take, which also leave a stream as it was
{
  const decoder = new TextDecoder();
  same(decoder.decode(Uint8Array.of(0x41, 0xe2, 0x82), more), 'A', 'an unfinished character');
  for (const wrong of [ null, 5, 'text', true, {}, [], [ 65 ], () => {}, Symbol('s'), 5n, new Map(), { buffer: new ArrayBuffer(3), byteOffset: 0, byteLength: 3 } ]) {
    throws(() => decoder.decode(wrong), 'ERR_INVALID_ARG_TYPE', 'a wrong argument');
    throws(() => new TextDecoder().decode(wrong), 'ERR_INVALID_ARG_TYPE', 'a wrong argument');
  }
  same(decoder.decode(Uint8Array.of(0xac, 0x42)), '\u20acB', 'the rest of it');
}

// fatal ones
{
  const decoder = new TextDecoder('utf-8', { fatal: true }), encoder = new TextEncoder();
  for (const text of [ '', 'text', 'na\u00efve', '\ud83d\ude00', 'a much longer text that ends with \u20ac' ]) same(decoder.decode(encoder.encode(text)), text, 'fatal');
  same(decoder.decode(Uint8Array.of(0xef, 0xbb, 0xbf, 0x41)), 'A', 'fatal with a mark');
  same(decoder.decode(Uint8Array.of(0xef, 0xbb, 0xbf)), '', 'fatal with only a mark');
  for (const wrong of [ [ 0xff ], [ 0x41, 0x80 ], [ 0xc3 ], [ 0x41, 0xe2, 0x82 ], [ 0xed, 0xa0, 0x80 ], [ 0xf4, 0x90, 0x80, 0x80 ], [ 0xc0, 0x80 ], [ 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0xc3, 0x41 ] ]) {
    throws(() => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(wrong)), 'ERR_ENCODING_INVALID_ENCODED_DATA', `fatal ${wrong}`);
  }
  same(decoder.decode(Uint8Array.of(0x41, 0xe2), more) + decoder.decode(Uint8Array.of(0x82), more) + decoder.decode(Uint8Array.of(0xac), more) + decoder.decode(), 'A\u20ac', 'fatal stream');
  // what is wrong isn't kept
  for (const [ first, wrong ] of [ [ [ 0xe2, 0x82 ], [ 0x41 ] ], [ [ 0xf0 ], [ 0xff ] ], [ [ 0xc3 ], [ 0xc3 ] ] ]) {
    same(decoder.decode(Uint8Array.from(first), more), '', 'unfinished');
    throws(() => decoder.decode(Uint8Array.from(wrong), more), 'ERR_ENCODING_INVALID_ENCODED_DATA', `${first} and ${wrong}`);
    same(decoder.decode(Uint8Array.of(0x42), more) + decoder.decode(), 'B', `after ${first} and ${wrong}`);
  }
}

// other encodings
{
  const bytes = Uint8Array.from({ length: 256 }, (_, i) => i);
  const want = '\u20ac\x81\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\x8d\u017d\x8f\x90\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\x9d\u017e\u0178';
  for (const label of [ 'windows-1252', 'latin1', 'ascii', ' ISO-8859-1\n' ]) {
    const decoder = new TextDecoder(label), got = decoder.decode(bytes);
    same(decoder.encoding, 'windows-1252', label);
    same(got.length, 256, label);
    for (let i = 0; i < 256; i++) same(got[i], i >= 0x80 && i < 0xa0 ? want[i - 0x80] : String.fromCharCode(i), `${label} byte ${i}`);
    same(decoder.decode(bytes.subarray(32, 70)), got.slice(32, 70), label);
    same(decoder.decode(Uint8Array.of(0xef, 0xbb, 0xbf)), '\xef\xbb\xbf', `${label} has no mark`);
  }
  const text = 'na\u00efve \u20ac \ud83d\ude00, and more';
  for (const label of [ 'utf-16le', 'utf-16be' ]) {
    const units = new Uint8Array(text.length * 2 + 2), big = label === 'utf-16be' ? 1 : 0;
    [ '\ufeff', ...text.split('') ].forEach((c, i) => {
      units[i * 2 + big] = c.charCodeAt(0) & 0xff;
      units[i * 2 + 1 - big] = c.charCodeAt(0) >> 8;
    });
    const decoder = new TextDecoder(label);
    same(decoder.decode(units), text, label);
    for (let at = 0; at <= units.length; at++) same(decoder.decode(units.subarray(0, at), more) + decoder.decode(units.subarray(at), more) + decoder.decode(), text, `${label} split at ${at}`);
    same(decoder.decode(units.subarray(2, 8)), text.slice(0, 3), `${label} without a mark`);

    // what is cut off at the end is one character, and a wrong one
    const cut = (...list) => Uint8Array.from(big ? list.map((_, i) => list[i ^ 1] ?? list[i]) : list);
    for (const [ list, want ] of [ [ [ 0x41, 0, 0x42 ], 'A\ufffd' ], [ [ 0x42 ], '\ufffd' ], [ [ 0, 0xd8 ], '\ufffd' ], [ [ 0, 0xd8, 0x42 ], '\ufffd' ], [ [ 0, 0xdc, 0, 0xd8 ], '\ufffd\ufffd' ], [ [ 0, 0xd8, 0x42, 0 ], '\ufffdB' ], [ [ 0, 0xd8, 0, 0xd8, 0, 0xdc ], '\ufffd\ud800\udc00' ] ]) {
      const bytes = cut(...list);
      same(decoder.decode(bytes), want, `${label} ${list}`);
      for (let at = 0; at <= bytes.length; at++) same(decoder.decode(bytes.subarray(0, at), more) + decoder.decode(bytes.subarray(at), more) + decoder.decode(), want, `${label} ${list} split at ${at}`);
      throws(() => new TextDecoder(label, { fatal: true }).decode(bytes), 'ERR_ENCODING_INVALID_ENCODED_DATA', `fatal ${label} ${list}`);
    }
    same(new TextDecoder(label, { fatal: true }).decode(units), text, `fatal ${label}`);
  }
}

// each result is a text of its own
{
  const decoder = new TextDecoder(), bytes = Uint8Array.of(97, 98, 99), kept = [];
  for (let i = 0; i < 20000; i++) {
    bytes[1] = 98 + i % 20;
    kept.push(decoder.decode(bytes));
  }
  for (let i = 0; i < kept.length; i++) if (kept[i] !== `a${String.fromCharCode(98 + i % 20)}c`) fail(`text ${i} is ${kept[i]}`);
}

console.log('ok');
