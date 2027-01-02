// buffers of every way to make them: what they inherit, their memory and their own properties
const later = String(Date.now()).slice(99);
const is = (name, got, expected) => {
  if (got !== expected) throw new Error(`${name}: ${got} instead of ${expected}`);
};

const memory = new ArrayBuffer(24), bytes = new Uint8Array(memory, 4, 12);
for (let i = 0; i < bytes.length; i++) bytes[i] = 0xf0 + i;
const shared = new Uint8Array(new SharedArrayBuffer(8)).fill(7);
const growing = new ArrayBuffer(8, { maxByteLength: 16 });
new Uint8Array(growing).set([ 1, 2, 3, 4, 5, 6, 7, 8 ]);
const words = new Uint16Array([ 1, 0x203, 0x1ff ]);

const ways = {
  'alloc': [ () => Buffer.alloc(5 + later.length), '0000000000', 5, 0 ],
  'alloc 0': [ () => Buffer.alloc(later.length), '', 0, 0 ],
  'alloc filled': [ () => Buffer.alloc(5, 'ab' + later), '6162616261', 5, 0 ],
  'text': [ () => Buffer.from('h\u00e9llo' + later), '68c3a96c6c6f' ],
  'wide text': [ () => Buffer.from('\u20ac\ud83d\ude00\ud83d' + later), 'e282acf09f9880efbfbd' ],
  'no text': [ () => Buffer.from(later), '' ],
  'bytes': [ () => Buffer.from(bytes), 'f0f1f2f3f4f5f6f7f8f9fafb' ],
  'buffer': [ () => Buffer.from(Buffer.from(bytes).subarray(2, 5)), 'f2f3f4' ],
  'no bytes': [ () => Buffer.from(bytes.subarray(3, 3)), '' ],
  'shared bytes': [ () => Buffer.from(shared), '0707070707070707' ],
  'growing bytes': [ () => Buffer.from(new Uint8Array(growing, 3)), '0405060708' ],
  'words': [ () => Buffer.from(words), '0103ff' ],
  'array': [ () => Buffer.from([ 1, 300, -1, 2.9, '7' ]), '012cff0207' ],
  'object': [ () => Buffer.from({ length: 2, 0: 9, 1: 8 }), '0908' ],
  'memory': [ () => Buffer.from(memory, 5, 3), 'f1f2f3', 24, 5 ],
  'subarray': [ () => Buffer.from(memory, 4, 12).subarray(2, -3), 'f2f3f4f5f6f7f8', 24, 6 ],
  'subarray of nothing': [ () => Buffer.from(memory, 4, 12).subarray(9, 3), '', 24, 13 ],
  'slice': [ () => Buffer.from(memory, 4, 12).slice(-2), 'fafb', 24, 14 ],
  'shared': [ () => Buffer.from(shared.buffer).subarray(1, 3), '0707', 8, 1 ],
  'growing': [ () => Buffer.from(growing).subarray(2, 4), '0304', 8, 2 ]
};

for (const name in ways) {
  const [ make, hex, size, offset ] = ways[name], buf = make(), other = make();
  is(`${name} hex`, buf.toString('hex'), hex);
  is(`${name} length`, buf.length, hex.length / 2);
  is(`${name} byteLength`, buf.byteLength, hex.length / 2);
  // node has small ones in a common buffer
  if (size !== undefined) is(`${name} memory`, `${buf.byteOffset} of ${buf.buffer.byteLength}`, `${offset} of ${size}`);
  is(`${name} shared`, buf.buffer instanceof SharedArrayBuffer, name === 'shared');
  is(`${name} prototype`, Object.getPrototypeOf(buf), Buffer.prototype);
  is(`${name} constructor`, buf.constructor, Buffer);
  is(`${name} kinds`, buf instanceof Buffer && buf instanceof Uint8Array && Buffer.isBuffer(buf) && ArrayBuffer.isView(buf), true);
  is(`${name} tag`, Object.prototype.toString.call(buf), '[object Uint8Array]');
  is(`${name} keys`, Object.keys(buf).length, buf.length);

  buf.mark = name;
  Object.defineProperty(buf, 'toString', { value: () => 'own' });
  is(`${name} own`, `${buf.mark} ${buf}`, `${name} own`);
  is(`${name} not of others`, other.mark ?? make().mark, undefined);
  is(`${name} method of others`, other.toString('hex'), hex);
  Object.setPrototypeOf(buf, null);
  is(`${name} prototype of others`, Object.getPrototypeOf(other) === Buffer.prototype && Object.getPrototypeOf(make()) === Buffer.prototype, true);
}

// each has memory of its own, or the same where it is a part
const all = Buffer.from('0123456789' + later), some = all.subarray(2, 6), copy = Buffer.from(all);
some[0] = 0x61;
all[3] = 0x62;
is('part', some.toString(), 'ab45');
is('whole', all.toString(), '01ab456789');
is('copy', copy.toString(), '0123456789');
is('part of a part', some.subarray(1).slice(1, 3).toString(), '45');
is('same memory', some.buffer === all.buffer, true);
for (const encoding of [ 'hex', 'base64', 'base64url', 'latin1' ]) is(`part in ${encoding}`, all.toString(encoding, 2, 6), some.toString(encoding));

// views that follow their memory
const following = Buffer.from(new Uint8Array(growing).buffer), end = following.subarray(6);
growing.resize(12);
new Uint8Array(growing)[9] = 255;
is('follows', following.toString('hex'), '010203040506070800ff0000');
is('part of a grown one', Object.setPrototypeOf(new Uint8Array(growing, 1), Buffer.prototype).subarray(7).toString('hex'), '00ff0000');
growing.resize(4);
is('out of it', `${end.length} ${end.subarray(0).length} ${end.toString('hex')}`, '0 0 ');
const gone = Buffer.from(new ArrayBuffer(8));
gone.buffer.transfer();
let error;
try {
  gone.subarray(2, 4);
} catch (e) {
  error = e;
}
is('part of what is gone', error instanceof TypeError, true);

// nothing of what was in memory before
let sum = 0;
for (let i = 0; i < 300; i++) {
  new Uint8Array(4e5).fill(255);
  const buf = Buffer.alloc(3e5 + i);
  for (let k = i; k < buf.length; k += 997) sum += buf[k];
  for (let k = 0; k < 20; k++) {
    new Uint8Array(40).fill(255);
    const small = Buffer.alloc(40);
    sum += small[k] + small[39 - k];
  }
}
is('cleared', sum, 0);
console.log('ok');
