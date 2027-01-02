// what node:crypto reads and writes through views whose length can change
import * as c from 'node:crypto';

let failed = 0;
const same = (actual, expected, what) => {
  if (Object.is(actual, expected)) return;
  failed++;
  console.log(`${what}: ${String(actual).slice(0, 200)}, expected ${String(expected).slice(0, 200)}`);
};
// evaluated at run time
const later = String(Date.now()).slice(99);

const resizable = new ArrayBuffer(24 + later.length, { maxByteLength: 64 }), all = new Uint8Array(resizable);
for (let i = 0; i < 24; i++) all[i] = i * 7;
const shared = new SharedArrayBuffer(24, { maxByteLength: 64 });
new Uint8Array(shared).set(all);

const views = [
  [ 'all', all ],
  [ 'all from 5 on', new Uint8Array(resizable, 5) ],
  [ 'some', new Uint8Array(resizable, 3, 9) ],
  [ 'none', new Uint8Array(resizable, 3, 0) ],
  [ 'numbers', new Uint16Array(resizable, 4) ],
  [ 'a data view', new DataView(resizable, 7) ],
  [ 'a buffer', Buffer.from(resizable, 2, 11) ],
  [ 'shared', new Uint8Array(shared, 1) ]
];
if (ArrayBuffer.prototype.transferToImmutable) views.push([ 'immutable', new Uint8Array(new Uint8Array(all).buffer.transferToImmutable(), 1, 20) ]);

// everything that takes bytes gives the same for a copy
const { privateKey, publicKey } = c.generateKeyPairSync('ed25519');
const uses = {
  hash: x => c.createHash('sha256').update(x).digest('hex'),
  hmac: x => c.createHmac('sha256', 'key').update(x).digest('hex'),
  key: x => c.createHmac('sha256', x).update('text').digest('hex'),
  pbkdf2: x => c.pbkdf2Sync(x, x, 2, 20, 'sha256').toString('hex'),
  scrypt: x => c.scryptSync(x, x, 20, { N: 16 }).toString('hex'),
  hkdf: x => Buffer.from(c.hkdfSync('sha256', x, x, x, 20)).toString('hex'),
  sign: x => c.sign(null, x, privateKey).toString('hex'),
  verify: x => c.verify(null, x, publicKey, c.sign(null, x, privateKey))
};
const compare = when => {
  for (const [ name, view ] of views) {
    const copy = new Uint8Array(new Uint8Array(view.buffer).slice(view.byteOffset, view.byteOffset + view.byteLength));
    for (const use in uses) same(uses[use](view), uses[use](copy), `${use} of ${name} ${when}`);
  }
};
compare('at first');
same(uses.hash(all), 'baf7f436382f4acc904a4bbe392c7cecc76811cef97209d835abf3b26f2822b2', 'the known hash');
resizable.resize(40);
compare('grown');

// random bytes only where they belong
const zeros = (view, from, to) => view.subarray(from, to).every(x => x === 0);
resizable.resize(64);
all.fill(0);
const middle = new Uint8Array(resizable, 16, 16);
same(c.randomFillSync(middle), middle, 'randomFillSync');
same([ zeros(all, 0, 16), zeros(all, 16, 32), zeros(all, 32, 64) ].join(), 'true,false,true', 'after randomFillSync');
all.fill(0);
c.randomFillSync(all, 40, 16);
same([ zeros(all, 0, 40), zeros(all, 40, 56), zeros(all, 56, 64) ].join(), 'true,false,true', 'with offset and size');
all.fill(0);
c.randomFillSync(all);
same([ zeros(all, 0, 32), zeros(all, 32, 64) ].join(), 'false,false', 'the whole buffer');
if (ArrayBuffer.prototype.transferToImmutable) {
  const fixed = new Uint8Array(new ArrayBuffer(32).transferToImmutable());
  let error = '';
  try { c.randomFillSync(fixed); } catch (e) { error = e.name; }
  same(error + zeros(fixed, 0, 32), 'TypeErrortrue', 'immutable bytes stay');
}

// views that ended up outside of their buffer have no bytes
resizable.resize(8);
same(middle.length, 0, 'length outside');
const none = uses.hash(new Uint8Array(0));
let outside;
try { outside = uses.hash(middle); } catch (e) { outside = none; }
same(outside, none, 'hash outside');

if (failed) throw new Error(`${failed} differences`);
console.log('ok');
