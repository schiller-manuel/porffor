// hashes, HMACs and random values of node:crypto and of the global crypto
import * as c from 'node:crypto';

let failed = 0;
const same = (actual, expected, what) => {
  if (Object.is(actual, expected)) return;
  failed++;
  console.log(`${what}: ${String(actual).slice(0, 200)}, expected ${String(expected).slice(0, 200)}`);
};
const show = x => Array.isArray(x) ? x.map(show).join(' ') : Buffer.isBuffer(x) ? `<${x.toString('hex')}>` : typeof x === 'string' ? `'${x}'` : String(x);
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

const texts = [ '', 'a', 'grüße', '世界', 'x'.repeat(63), 'x'.repeat(64), 'x'.repeat(65), 'é'.repeat(200), 'abc'.repeat(700), '\ud800' ];
const names = [ 'md5', 'sha1', 'sha256', 'sha512', 'sha384', 'SHA224', 'RSA-SHA256', 'sha3-256', 'blake2b512', 'ripemd160' ];
for (let round = 0; round < 2; round++) {
  for (const name of names) {
    for (const text of texts) {
      add(c.createHash(name).update(text).digest('hex'));
      add(c.createHash(name).update(text, 'latin1').update(Buffer.from(text)).digest('base64'));
      add(c.createHmac(name, 'key').update(text).digest('hex'));
      add(c.createHmac(name, text).update(new Uint8Array([ 1, 2, 3 ])).update(text, 'utf16le').digest('base64url'));
      add(c.hash(name, text));
    }
  }
}
group(89922895, 'digests');

// several at once, some of them never finished
{
  const open = [];
  for (let i = 0; i < 40; i++) open.push(i % 2 === 0 ? c.createHash(names[i % 7]) : c.createHmac(names[i % 7], 'key ' + i % 3));
  for (let part = 0; part < 5; part++) for (let i = 0; i < 40; i++) open[i].update(`${part} ${i}`);
  for (let i = 0; i < 40; i++) if (i % 5 !== 0) add(open[i].digest('hex'));
  const h = c.createHash('sha256').update('a'), k = h.copy();
  k.update('b');
  for (const x of [ h, k, c.createHash('sha256').update('a'), c.createHash('sha256').update('ab') ]) add(x.digest('hex'));
}
group(99268483, 'several at once');

const u8 = new Uint8Array([ 97, 98, 99, 100, 101, 102, 103, 104 ]), sha = (...args) => c.createHash('sha256').update(...args).digest('hex').slice(0, 12), mac = (...args) => c.createHmac('sha256', 'key').update(...args).digest('hex').slice(0, 12);
const random = x => crypto.getRandomValues(x) === x, opts = [ {}, { disableEntropyCache: true }, { disableEntropyCache: undefined } ];

const cases = [
  () => sha(u8.subarray(2, 5)), '\'08a018a95492\'',
  () => sha(new Uint16Array(u8.buffer, 2, 2)), '\'9727bc3a31f5\'',
  () => sha(new DataView(u8.buffer, 1, 3)), '\'a6b0f90d2ac2\'',
  () => sha(new Uint8Array(new ArrayBuffer(8, { maxByteLength: 16 }))), '\'af5570f5a181\'',
  () => [ new ArrayBuffer(8, { maxByteLength: 16 }) ].map(b => { const x = new Uint8Array(b); b.resize(12); return sha(x) + x.length; }), '\'15ec7bf0b50712\'',
  () => sha(new Uint8Array(new SharedArrayBuffer(4))), '\'df3f619804a9\'',
  () => sha(new ArrayBuffer(4)), 'TypeError ERR_INVALID_ARG_TYPE',
  () => sha(5), 'TypeError ERR_INVALID_ARG_TYPE',
  () => sha(), 'TypeError ERR_INVALID_ARG_TYPE',
  () => sha(null), 'TypeError ERR_INVALID_ARG_TYPE',
  () => sha([ 1, 2 ]), 'TypeError ERR_INVALID_ARG_TYPE',
  () => sha('abc', 'nope'), '\'ba7816bf8f01\'',
  () => sha('abc', 'buffer'), '\'ba7816bf8f01\'',
  () => sha('abc', null), '\'ba7816bf8f01\'',
  () => sha('abc', 'hex'), 'TypeError ERR_INVALID_ARG_VALUE',
  () => sha('abcd', 'hex'), '\'123d4c7ef2d1\'',
  () => sha('QUJD', 'base64'), '\'b5d4045c3f46\'',
  () => sha('grüße', 'ascii'), '\'5aec2b411b60\'',
  () => sha('grüße', 'latin1'), '\'5aec2b411b60\'',
  () => mac('abc', 'hex'), 'TypeError ERR_INVALID_ARG_VALUE',
  () => mac('abc', 'nope'), '\'9c196e32dc01\'',
  () => mac(new ArrayBuffer(3)), 'TypeError ERR_INVALID_ARG_TYPE',
  () => mac(5), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.createHash('sha512').update('a').digest(), '<1f40fc92da241694750979ee6cf582f2d5d7d28e18335de05abc54d0560e0f5302860c652bf08d560252aa5e74210546f369fbbbce8c12cfc7957b2652fe9a75>',
  () => c.createHash('md5').update('a').digest('nope'), '<0cc175b9c0f1b6a831c399e269772661>',
  () => c.createHash('md5').update('a').digest('HEX'), '\'0cc175b9c0f1b6a831c399e269772661\'',
  () => c.createHash('md5').update('a').digest(null), '<0cc175b9c0f1b6a831c399e269772661>',
  () => c.createHash('md5').update('a').digest('latin1'), '\'\f\u00c1u\u00b9\u00c0\u00f1\u00b6\u00a81\u00c3\u0099\u00e2iw&a\'',
  () => c.createHash('md5').update('a').digest('ucs2'), '\'\uc10c\ub975\uf1c0\ua8b6\uc331\ue299\u7769\u6126\'',
  () => c.createHash('md5').digest(5), '<d41d8cd98f00b204e9800998ecf8427e>',
  () => c.createHash('nope'), 'Error undefined',
  () => c.createHash('nope'), 'Error undefined',
  () => c.createHash(5), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.createHash('shake128', { outputLength: 7 }).update('a').digest('hex'), '\'85c8de88d28866\'',
  () => c.createHash('shake256', { outputLength: 0 }).update('a').digest('hex'), '\'\'',
  () => c.createHash('shake128', { outputLength: '3' }), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.createHash('shake128', { outputLength: -1 }), 'RangeError ERR_OUT_OF_RANGE',
  () => [ c.createHash('md5') ].map(h => { h.update('a'); h.digest(); return h.digest(); }), 'Error ERR_CRYPTO_HASH_FINALIZED',
  () => [ c.createHash('md5') ].map(h => { h.digest(); return h.update('a'); }), 'Error ERR_CRYPTO_HASH_FINALIZED',
  () => [ c.createHash('md5') ].map(h => { h.digest(); return h.copy(); }), 'Error ERR_CRYPTO_HASH_FINALIZED',
  () => [ c.createHmac('md5', 'k') ].map(h => { h.digest(); return h.digest('hex'); }), '\'\'',
  () => [ c.createHmac('md5', 'k') ].map(h => { h.digest(); return h.update('a'); }), 'Error ERR_CRYPTO_HASH_FINALIZED',
  () => c.createHmac('nope', 'k'), 'TypeError ERR_CRYPTO_INVALID_DIGEST',
  () => c.createHmac('sha256', 5), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.createHmac('sha256', '').digest('hex'), '\'b613679a0814d9ec772f95d778c35fc5ff1697c493715653c6c712144292c5ad\'',
  () => c.createHmac('sha256', new ArrayBuffer(4)).digest('hex'), '\'b613679a0814d9ec772f95d778c35fc5ff1697c493715653c6c712144292c5ad\'',
  () => c.createHmac('sha256', new Uint16Array([ 1, 2 ])).digest('hex'), '\'238f61d09ddd32721d827b286a98ee8c4461bebc07245c3baa1c481a454c0d65\'',
  () => c.createHmac('sha256', 'grüße').digest('nope'), '<6f259f801c2b84c76aa95d9d252ccb9476c8aa0ce45c027e2a2d8f1bebae4022>',
  () => c.hash('sha1', u8), '\'425af12a0743502b322e93a015bcf868e324d56a\'',
  () => c.hash('sha1', 'a', 'base64'), '\'hvfkN/qlp/zhXR3cuerq6jd2Z7g=\'',
  () => c.hash('sha1', 'a', 'buffer'), '<86f7e437faa5a7fce15d1ddcb9eaeaea377667b8>',
  () => c.hash('sha1', 'a', { outputEncoding: 'base64url' }), '\'hvfkN_qlp_zhXR3cuerq6jd2Z7g\'',
  () => c.hash('sha1', 'a', {}), '\'86f7e437faa5a7fce15d1ddcb9eaeaea377667b8\'',
  () => c.hash('sha1', 'a', { outputEncoding: 'nope' }), 'TypeError ERR_INVALID_ARG_VALUE',
  () => c.hash('sha1', 'a', null), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.hash('shake128', 'a', { outputLength: 3 }), '\'85c8de\'',
  () => c.hash('shake128', 'a', { outputLength: '3' }), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.hash('sha1', 5), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.hash('sha1', undefined), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.hash(5, 'a'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.hash('nope', 'a'), 'Error undefined',
  () => [ Uint8Array, Uint8ClampedArray, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, BigInt64Array, BigUint64Array ].map(T => random(new T(4))), 'true true true true true true true true true',
  () => random(new Uint8Array(0)), 'true',
  () => random(Buffer.alloc(4)), 'true',
  () => random(new Uint8Array(65536)), 'true',
  () => random(new Uint8Array(65537)), 'QuotaExceededError 22',
  () => random(new BigInt64Array(8193)), 'QuotaExceededError 22',
  () => random(new Float64Array(2)), 'TypeMismatchError 17',
  () => random(new DataView(new ArrayBuffer(4))), 'TypeMismatchError 17',
  () => random(new ArrayBuffer(4)), 'TypeError ERR_INVALID_ARG_TYPE',
  () => random([]), 'TypeError ERR_INVALID_ARG_TYPE',
  () => random('text'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => random(undefined), 'TypeError ERR_INVALID_ARG_TYPE',
  () => crypto.getRandomValues(), 'TypeError ERR_MISSING_ARGS',
  () => random(new Uint8Array(new SharedArrayBuffer(4))), 'TypeError ERR_INVALID_ARG_TYPE',
  () => random(new Uint8Array(new ArrayBuffer(4, { maxByteLength: 8 }))), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.randomBytes(-1), 'RangeError ERR_OUT_OF_RANGE',
  () => c.randomBytes('5'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.randomBytes(NaN), 'RangeError ERR_OUT_OF_RANGE',
  () => c.randomBytes(2 ** 31), 'RangeError ERR_OUT_OF_RANGE',
  () => [ 0, 5, 1.5, 3000 ].map(n => [ Buffer.isBuffer(c.randomBytes(n)), c.randomBytes(n).length ]), 'true 0 true 5 true 1 true 3000',
  () => c.randomFillSync(new Uint32Array(4), 1, 2).length, '4',
  () => c.randomFillSync(new ArrayBuffer(4)).byteLength, '4',
  () => c.randomFillSync(new Uint8Array(4), 5), 'RangeError ERR_OUT_OF_RANGE',
  () => c.randomFillSync(new Uint8Array(4), 2, 3), 'RangeError ERR_OUT_OF_RANGE',
  () => c.randomFillSync('abc'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.randomInt(0), 'RangeError ERR_OUT_OF_RANGE',
  () => c.randomInt(-1), 'RangeError ERR_OUT_OF_RANGE',
  () => c.randomInt(1.5), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.randomInt('5'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.randomInt(5, 5), 'RangeError ERR_OUT_OF_RANGE',
  () => c.randomInt(5, 4), 'RangeError ERR_OUT_OF_RANGE',
  () => c.randomInt(2 ** 48), 'RangeError ERR_OUT_OF_RANGE',
  () => c.randomInt(1, 2 ** 48 + 1), 'RangeError ERR_OUT_OF_RANGE',
  () => c.randomInt(), 'TypeError ERR_INVALID_ARG_TYPE',
  () => [ c.randomInt(1), c.randomInt(-5, -4), c.randomInt(7, 8) ], '0 -5 7',
  () => c.randomUUID(null), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.randomUUID(5), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.randomUUID({ disableEntropyCache: 1 }), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.randomUUID({ disableEntropyCache: null }), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.randomUUIDv7({ disableEntropyCache: 1 }), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.timingSafeEqual(u8, Buffer.from('abcdefgh')), 'true',
  () => c.timingSafeEqual(u8, Buffer.from('abcdefgi')), 'false',
  () => c.timingSafeEqual(u8, u8.subarray(1)), 'RangeError ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH',
  () => c.timingSafeEqual(new ArrayBuffer(4), new Uint32Array(1)), 'true',
  () => c.timingSafeEqual(u8, 'abcdefgh'), 'TypeError ERR_INVALID_ARG_TYPE',
  () => c.pbkdf2Sync('grüße', new ArrayBuffer(4), 3, 8, 'sha256'), '<6079fe35c18361f4>',
  () => c.scryptSync('a', Buffer.from('b'), 8), '<87c5081bda438d49>',
  () => Buffer.from(c.hkdfSync('sha256', 'a', new Uint8Array(0), new DataView(new ArrayBuffer(3)), 8)), '<9dfe3a6d6dfea248>'
];
for (let i = 0; i < cases.length; i += 2) same(run(cases[i]), cases[i + 1], `case ${i / 2}`);

// random values: their form, that they differ, that nothing around them is written
{
  const form = version => new RegExp(`^[0-9a-f]{8}-[0-9a-f]{4}-${version}[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`);
  const seen = new Set();
  let wrong = 0;
  for (let i = 0; i < 600; i++) {
    const before = Date.now();
    const a = c.randomUUID(opts[i % 3]), b = c.randomUUIDv7(opts[i % 3]), d = crypto.randomUUID();
    const time = parseInt(b.slice(0, 8) + b.slice(9, 13), 16);
    if (!form(4).test(a) || !form(7).test(b) || !form(4).test(d) || time < before || time > Date.now()) wrong++;
    seen.add(a).add(b).add(d);
  }
  same(wrong, 0, 'form of UUIDs');
  same(seen.size, 1800, 'different UUIDs');

  const counts = new Array(7).fill(0);
  for (let i = 0; i < 7000; i++) counts[c.randomInt(7)]++;
  same(counts.every(x => x > 750 && x < 1250), true, 'spread of randomInt ' + counts);
  let max = 0, whole = true;
  for (let i = 0; i < 100; i++) {
    const x = c.randomInt(2 ** 48 - 1);
    max = Math.max(max, x);
    whole &&= Number.isInteger(x) && x >= 0;
  }
  same(whole && max > 2 ** 45, true, 'large randomInt');

  const bytes = c.randomBytes(100000);
  let sum = 0;
  for (const x of bytes) sum += x;
  same(sum > 125e5 && sum < 130e5, true, 'spread of randomBytes ' + sum);
  same(c.randomBytes(16).equals(c.randomBytes(16)), false, 'different bytes');
  const all = new Uint8Array(40);
  crypto.getRandomValues(all.subarray(8, 32));
  same([ ...all.subarray(0, 8), ...all.subarray(32) ].join(''), '0'.repeat(16), 'bytes around');
  same(all.subarray(8, 32).some(x => x !== 0), true, 'bytes inside');
}

// as streams
const later = [];
const stream = (name, h, encoding) => {
  if (encoding) h.setEncoding(encoding);
  h.on('data', x => later.push(`${name} ${show(x)}`));
  h.write('abc');
  h.write('6162', 'hex');
  h.end('def');
};
stream('hash', c.createHash('sha1'));
stream('mac', c.createHmac('sha1', 'k'), 'hex');
stream('text', c.createHash('md5'), 'base64');
c.randomBytes(5, (e, x) => later.push(`bytes ${e} ${x.length}`));
c.randomInt(5, (e, x) => later.push(`int ${e} ${x < 5}`));
crypto.subtle.digest('SHA-256', new Uint16Array([ 1, 2 ])).then(x => later.push(`subtle ${show(Buffer.from(x))}`));
process.on('exit', () => {
  later.sort();
  const expected = [
    'bytes null 5',
    'hash <86a910ba2d929b9a8134890b959a6f03da4a9e07>',
    'int undefined true',
    "mac '98abd39ba928560a4816a13fc144706a8a63fcf8'",
    'subtle <7b11c1133330cd161071bf23a0c9b6ce5320a8f3a0f83620035a72be46df4104>',
    "text 'Dw=='",
    "text 'kRX4JjsgFO8WbbDalGfQ'"
  ];
  for (let i = 0; i < expected.length; i++) same(later[i], expected[i], 'later');
  same(later.length, expected.length, 'results that came later');
  if (failed !== 0) throw new Error(`${failed} failed`);
  console.log('ok');
});
