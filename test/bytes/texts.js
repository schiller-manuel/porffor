// texts written into buffers in every encoding: what is valid, what fits, and nothing behind it
const later = String(Date.now()).slice(99);
let seed = 11;
const next = n => (seed = seed * 48271 % 0x7fffffff) % n;
const is = (name, got, expected) => {
  if (got !== expected) throw new Error(`${name}: ${got} instead of ${expected}`);
};

// what each encoding should do, unit by unit
const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const decoders = {
  hex: s => {
    const out = [];
    for (let i = 0; i + 1 < s.length; i += 2) {
      const pair = [ '0123456789abcdef'.indexOf(s[i].toLowerCase()), '0123456789abcdef'.indexOf(s[i + 1].toLowerCase()) ];
      if (pair.includes(-1) || s.charCodeAt(i) > 127 || s.charCodeAt(i + 1) > 127) break;
      out.push(pair[0] * 16 + pair[1]);
    }
    return out;
  },
  base64: s => {
    const out = [];
    let bits = 0, count = 0;
    for (const c of s) {
      if (c === '=') break;
      const value = digits.indexOf(c === '-' ? '+' : c === '_' ? '/' : c);
      if (value < 0) continue;
      bits = (bits << 6 | value) & 0xffff;
      count += 6;
      if (count >= 8) out.push(bits >> (count -= 8) & 255);
    }
    return out;
  },
  latin1: s => Array.from({ length: s.length }, (_, i) => s.charCodeAt(i) & 255),
  utf16le: s => Array.from({ length: s.length * 2 }, (_, i) => s.charCodeAt(i >> 1) >> (i & 1) * 8 & 255)
};
decoders.base64url = decoders.base64;
decoders.ascii = decoders.latin1;

const parts = {
  hex: [ '0123456789', 'abcdef', 'ABCDEF', '00ff' ],
  base64: [ 'QUJD', 'abcd', '+/+/', '0189', 'zZaA', '-_-_' ],
  latin1: [ 'abc', '\xe9\xff', '\x00', '\x80' ],
  utf16le: [ 'abc', '\xe9', '\x00' ]
};
parts.base64url = parts.base64;
parts.ascii = parts.latin1;
const odd = [ 'g', ' ', '=', '\n', '/', ':', '@', '`', '\xb0', '\u0141', '\u0130', '\ud83d', '\uff21', '' ];

for (const encoding in decoders) {
  for (let i = 0; i < 1500; i++) {
    let s = later;
    for (let n = next(i % 10 === 0 ? 90 : 9); n > 0; n--) s += parts[encoding][next(parts[encoding].length)];
    // most are valid, others have one or two odd characters somewhere
    for (let n = i % 3; n > 0; n--) {
      const at = next(s.length + 1);
      s = s.slice(0, at) + odd[next(odd.length)] + s.slice(at + next(2));
    }
    const name = `${encoding} ${JSON.stringify(s)}`, expected = decoders[encoding](s), made = Buffer.from(s, encoding);
    is(name, made.join(), expected.join());
    is(`${name} memory`, made.buffer.byteLength >= made.length, true);

    // limited, with something before and behind
    const room = next(expected.length + 3), at = next(5), unit = encoding === 'utf16le' ? 2 : 1;
    const buf = Buffer.alloc(at + room + 4, 0xaa), n = buf.write(s, at, room, encoding);
    const fits = Math.min(room - room % unit, expected.length);
    is(`${name} in ${room}`, n, fits);
    is(`${name} in ${room} at ${at}`, buf.join(), [ ...Array(at).fill(0xaa), ...expected.slice(0, fits), ...Array(room - fits + 4).fill(0xaa) ].join());
  }
}

// lines of every width
for (let width = 1; width < 100; width++) for (const end of [ '\n', '\r\n', ' \u0141' ]) {
  const line = new RegExp(`.{${width}}`, 'g');
  const s = (later + 'QUJDRA+/-_zz').repeat(60).replace(line, `$&${end}`) + [ '', '=', 'Q==', '=QUJD' ][width % 4];
  const expected = decoders.base64(s), room = next(expected.length + 3), buf = Buffer.alloc(room + 4, 0xaa);
  is(`lines of ${width}`, Buffer.from(s, 'base64').join(), expected.join());
  is(`lines of ${width} in ${room}`, buf.write(s, 0, room, 'base64'), Math.min(room, expected.length));
  is(`lines of ${width} in ${room}, all`, buf.join(), [ ...expected.slice(0, room), ...Array(Math.max(4, room + 4 - expected.length)).fill(0xaa) ].join());
}

// every character that can be wrong at every place of a long text
for (const [ encoding, valid ] of [ [ 'hex', '0f' ], [ 'base64', 'Zm9v' ] ]) {
  const long = (later + valid).repeat(160 / valid.length);
  for (let c = 0; c < 256; c++) for (let at = c % 7; at < long.length; at += 7) {
    const s = long.slice(0, at) + String.fromCharCode(c) + long.slice(at + 1);
    is(`${encoding} of ${c} at ${at}`, Buffer.from(s, encoding).join(), decoders[encoding](s).join());
  }
}

const throws = (name, f, expected) => {
  let error = 'nothing';
  try {
    f();
  } catch (e) {
    error = `${e.name} ${e.code}: ${e.message}`;
  }
  is(name, error, expected);
};
const bounds = what => `RangeError ERR_BUFFER_OUT_OF_BOUNDS: "${what}" is outside of buffer bounds`, range = 'RangeError ERR_OUT_OF_RANGE: Index out of range';
const buf = Buffer.alloc(8);
is('nan', buf.latin1Write('ab', NaN, 1), 1);
is('fractions', buf.latin1Write('abcd', 1.9, 2.9) + buf.toString(), '2' + 'aab\0\0\0\0\0');
is('text', buf.hexWrite('616263', '5') + buf.toString(), '3' + 'aab\0\0abc');
is('all of it', buf.ucs2Write('xyzabc', 1), 6);
is('all of it, odd', buf.toString(), 'ax\0y\0z\0c');
throws('before it', () => buf.latin1Write('a', -0.5), bounds('offset'));
throws('behind it', () => buf.utf8Write('a', 9), bounds('offset'));
throws('longer', () => buf.asciiWrite('a', 4, 5), bounds('length'));
is('longer in hex', buf.hexWrite('ff', 4, 5), 1);
throws('before it in hex', () => buf.hexWrite('ff', -1), range);
throws('behind it in base64', () => buf.base64Write('/w', 9, -1), bounds('offset'));
throws('shorter than nothing', () => buf.base64urlWrite('_w', 1, -1), range);
throws('no text', () => buf.latin1Write(5), 'TypeError ERR_INVALID_ARG_TYPE: argument must be a string');

// memory that goes away while the arguments are converted
for (const method of [ 'latin1Write', 'utf8Write' ]) {
  const gone = Buffer.from(new ArrayBuffer(64));
  throws(`${method} into what is gone`, () => gone[method]('6162', { valueOf() { gone.buffer.transfer(); return 32; } }, 4), bounds('offset'));
}

// memory that can't change, which node only has behind a flag
if (ArrayBuffer.prototype.transferToImmutable) for (const encoding of [ 'utf8', 'latin1', 'utf16le', 'hex', 'base64' ]) {
  const fixed = Buffer.from(new Uint8Array([ 1, 2, 3, 4 ]).buffer.transferToImmutable());
  throws(`${encoding} into what can't change`, () => fixed.write(later + 'abcd', encoding), 'TypeError undefined: Cannot write to an immutable ArrayBuffer');
  is(`${encoding} into what can't change`, fixed.join(), '1,2,3,4');
}
console.log('ok');
