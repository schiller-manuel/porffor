// BigInt math of which only the low 64 bits count, and values that are never negative and never larger than that. the same is done by
// functions that don't know what they get, and by hashes with known results
const is = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`); };
const M = (1n << 64n) - 1n, W = 2n ** 64n, P = 0xffffffff00000001n;
const ops = {
  '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b, '&': (a, b) => a & b,
  '|': (a, b) => a | b, '^': (a, b) => a ^ b, '<<': (a, b) => a << b, '>>': (a, b) => a >> b, '<': (a, b) => a < b, '===': (a, b) => a === b
};
const names = Object.keys(ops);
const slow = (op, a, b) => ops[names[names.indexOf(op)]](a, b);
const low = (v, bits = 64) => ((v % (1n << BigInt(bits))) + (1n << BigInt(bits))) % (1n << BigInt(bits));
const signed = (v, bits) => low(v, bits) >= 1n << BigInt(bits - 1) ? low(v, bits) - (1n << BigInt(bits)) : low(v, bits);
const fails = (f, type, what) => { let e; try { f(); } catch (x) { e = x; } if (e?.constructor !== type) throw new Error(`${what}: ${e} instead of a ${type.name}`); };

const values = [ 0n, 1n, 2n, 3n, 63n, 0xffffffffn, 0x100000000n, 0x123456789abcdef0n, 1n << 63n, M, W, 3n ** 60n, -1n, -2n, -0xffffffffn, -(1n << 63n), -W, -(3n ** 50n) ];
for (const a of values) for (const b of values) {
  const what = `${a} and ${b}`;
  is((a + b) & M, low(slow('+', a, b)), what);
  is((a - b) & M, low(slow('-', a, b)), what);
  is((a * b) & M, low(slow('*', a, b)), what);
  is((a & b) & 0xffffn, low(slow('&', a, b), 16), what);
  is((a | b) & 0xffffffffn, low(slow('|', a, b), 32), what);
  is((a ^ b) & M, low(slow('^', a, b)), what);
  is(((a ^ -b) * ~a + 5n) & M, low(slow('+', slow('*', slow('^', a, slow('-', 0n, b)), slow('-', -1n, a)), 5n)), what);
  is(BigInt.asUintN(64, a * b), low(a * b), what);
  is(BigInt.asUintN(7, a - b), low(a - b, 7), what);
  is(BigInt.asUintN(0, a - b), 0n, what);
  is(BigInt.asUintN(100, a * b), low(a * b, 100), what);
  is(BigInt.asIntN(64, a * b), signed(a * b, 64), what);
  is(BigInt.asIntN(8, a + b), signed(a + b, 8), what);
  is(BigInt.asIntN(1, a + b), signed(a + b, 1), what);
  is(BigInt.asIntN(0, a + b), 0n, what);
  is(BigInt.asIntN(65, a * b), signed(a * b, 65), what);
  is(Number((a * b) & 0xfffffffffffffn), Number(low(a * b, 52)), what);
  is(Number(BigInt.asIntN(64, a + b)), Number(signed(a + b, 64)), what);

  const u = a & M, v = BigInt.asUintN(64, b), full = u * v;
  is(u, low(a), what);
  is(full, slow('*', low(a), low(b)), what);
  is((u * v) >> 64n, full / W, what);
  is((u * v) >> 0n, full, what);
  is((u * v) >> 127n, full / (W << 63n), what);
  is((u * v) >> 128n, 0n, what);
  is((u * v) % W, full & M, what);
  is((u * v + u) % P, slow('%', full + u, P), what);
  is((v + u * v) % P, slow('%', full + v, P), what);
  is((u + v) % P, slow('%', slow('+', u, v), P), what);
  is((u - v) % W, slow('%', slow('-', u, v), W), what);
  is(a * b % P, slow('%', slow('*', a, b), P), what);
  is(u < v, slow('<', low(a), low(b)), what);
  is(u === v, low(a - b) === 0n, what);
  is((u ^ v) === 0n, low(a) === low(b), what);
  is(7n >= (a & 0xffn), low(a, 8) <= 7n, what);
  is(((a ^ b) & 1n) ? 1 : 0, low(slow('^', a, b), 1) === 1n ? 1 : 0, what);
  if (v !== 0n) {
    is(u / v, slow('/', low(a), low(b)), what);
    is(u % v, slow('%', low(a), low(b)), what);
    is((u * u) % v, slow('%', low(a) * low(a), low(b)), what);
    is((u * u + v) % v, slow('%', low(a) * low(a), low(b)), what);
  } else {
    fails(() => u / v, RangeError, 'u / 0');
    fails(() => u % v, RangeError, 'u % 0');
    fails(() => (u * u) % v, RangeError, 'u * u % 0');
    fails(() => (u * u + v) % v, RangeError, 'u * u + v % 0');
  }
}

for (const a of values) for (const n of [ 0n, 1n, 31n, 32n, 33n, 63n, 64n, 65n, 127n, 200n, -1n, -64n, -70n, 1n << 70n, -(1n << 70n) ]) {
  const what = `${a} by ${n}`, u = a & M, huge = n > 200n || n < -200n;
  if (n < 200n) is((a << n) & M, low(slow('<<', a, n)), what);
  if (n > -200n) is((a >> n) & M, low(slow('>>', a, n)), what);
  if (!huge) is(((u << n) | (u >> (64n - n))) & M, low(slow('|', slow('<<', low(a), n), slow('>>', low(a), 64n - n))), what);
  if (!huge) is(BigInt.asUintN(32, u >> n), low(slow('>>', low(a), n), 32), what);
}
for (const a of values) {
  const u = a & M;
  is((a << 13n) & M, low(a * 8192n), 'by a constant');
  is((a << 64n) & M, 0n, 'by a constant');
  is((a >> 13n) & M, low(slow('>>', a, 13n)), 'by a constant');
  is((a >> 100n) & M, low(slow('>>', a, 100n)), 'by a constant');
  is(((u << 7n) | (u >> 57n)) & M, low(u * 128n + u / (1n << 57n)), 'rotate');
  is(u >> 64n, 0n, 'by a constant');
  is((u >> -3n) & M, low(u * 8n), 'by a constant');
}

// variables: never negative until they are
const count = from => {
  let x = from & M, steps = 0;
  while (x > 0n) { x >>= 1n; steps++; }
  return steps;
};
is(values.map(count).join(), '0,1,2,2,6,32,33,61,64,64,0,64,64,64,64,64,0,64', 'bits');
let up = M;
up++;
is(up, W, '++');
let down = 0n;
down--;
is(down, -1n, '--');
let sum = 5n & M;
sum -= 7n;
is(sum, -2n, '-=');
let shared = 5n;
const lower = () => { shared -= 10n; return shared; };
is((shared & 0xffn) + lower(), 0n, 'a closure writes');
is(((shared * 3n) & M) + BigInt.asUintN(64, lower()), low(-15n) + low(-15n), 'a closure writes');
const param = x => { const before = x & 0xfn; x = -x; return before + (x >> 1n); };
is(param(5n), 2n, 'parameter');
function* steps(x) { let u = x & M; while (true) u = ((yield u) ^ (u * 3n) ^ (yield u >> 1n)) & M; }
const it = steps(-1n);
is([ it.next(), it.next(5n), it.next(6n), it.next(1n), it.next(2n) ].map(x => x.value).join(), `${M},${M >> 1n},${low(5n ^ (M * 3n) ^ 6n)},${low(5n ^ (M * 3n) ^ 6n) >> 1n},${low(1n ^ (low(5n ^ (M * 3n) ^ 6n) * 3n) ^ 2n)}`, 'generator');

// other values throw, objects are converted when both sides have run
let log = '';
const object = (name, value) => ({ valueOf() { log += name; return value; } });
const run = (name, value) => { log += name; return value; };
for (const bad of [ 1, 1.5, 'a', '5', undefined, null, true, NaN ]) {
  fails(() => (bad + 5n) & M, TypeError, `${String(bad)} +`);
  fails(() => (5n * bad) & M, TypeError, `* ${String(bad)}`);
  fails(() => (bad ^ bad) & M, TypeError, `${String(bad)} ^`);
  fails(() => (bad << 5n) & M, TypeError, `${String(bad)} <<`);
  fails(() => ((5n & M) >> bad) & M, TypeError, `>> ${String(bad)}`);
  fails(() => bad & M, TypeError, `${String(bad)} &`);
  fails(() => ~bad & M, TypeError, `~${String(bad)}`);
}
fails(() => Symbol() & M, TypeError, 'a symbol');
fails(() => (object('', 5) & M), TypeError, 'an object for a number');
fails(() => BigInt.asUintN(64, 5), TypeError, 'asUintN of a number');
fails(() => BigInt.asUintN(64, 5 * 2), TypeError, 'asUintN of a product of numbers');
fails(() => BigInt.asUintN(64, undefined), TypeError, 'asUintN of undefined');
fails(() => BigInt.asUintN(64, 'x'), SyntaxError, 'asUintN of text');
fails(() => BigInt.asUintN(-1, 5n), RangeError, 'asUintN(-1)');
is(BigInt.asUintN(64, '-1'), M, 'asUintN of text');
is(BigInt.asIntN(8, '0xff'), -1n, 'asIntN of text');
is(BigInt.asUintN(8, true), 1n, 'asUintN of true');
is(BigInt.asUintN(8, object('', 257n)), 1n, 'asUintN of an object');
is(BigInt.asUintN(2.9, 7n), 3n, 'bits as a fraction');
log = '';
is((object('a', 5n) + object('b', 7n)) & M, 12n, 'objects');
is(log, 'ab', 'order');
log = '';
is((object('a', 5n) * run('b', 7n)) & M, 35n, 'object and value');
is(log, 'ba', 'order');
log = '';
is((run('a', 5n) - (object('b', 9n) ^ run('c', 1n))) & 0xffn, 253n, 'nested');
is(log, 'acb', 'order');
log = '';
is((object('a', 5n) << object('b', 2n) | run('c', 1n)) & M, 21n, 'shift');
is(log, 'abc', 'order');
log = '';
is(BigInt.asUintN(run('a', 8), object('b', -1n)), 255n, 'asUintN');
is(log, 'ab', 'order');
log = '';
fails(() => (run('a', 5n) * (run('b', 5n) / (run('c', 0n) & M)) + run('d', 5n)) & M, RangeError, 'division by zero');
is(log, 'abc', 'order');
let changed = 3n;
const change = { valueOf() { changed = 100n; return 1n; } };
is((change + changed) & M, 4n, 'read before the conversion');
is((change * changed) & M, 100n, 'read before the conversion');
is(((changed = 6n) + changed * changed) & M, 42n, 'assigned inside');
is((changed + (changed = 7n) + changed) & M, 20n, 'assigned inside');

// what stands in numbers, texts, fields and elements
const words = [ 5n, M ], record = { state: 1n }, typed = new BigUint64Array(2), signs = new BigInt64Array(2);
for (let i = 0; i < 5; i++) {
  words[0] = (words[0] * words[1] + BigInt(i)) & M;
  record.state = (record.state ^ words[0] << BigInt(i & 3)) & M;
  typed[1] = typed[1] * 3n + words[0];
  signs[1] = signs[1] * 3n - words[0];
}
is(words[0], low(((((5n * -1n * -1n + 1n) * -1n + 2n) * -1n + 3n) * -1n + 4n)), 'elements');
is(BigInt.asIntN(64, typed[1]), -signs[1], 'typed elements');
is(Number(record.state & 0xffn), 195, 'field');
is(BigInt(-5 >>> 0) & M, 4294967291n, 'unsigned');
is((BigInt(-5 | 0) + 1n) & M, M - 3n, 'signed');
is((BigInt(300 & 255) + 1n) & M, 45n, 'small');
fails(() => BigInt(0.5) & M, RangeError, 'BigInt(0.5)');
is(`${(5n - 6n) & 0xffn} ${typeof ((5n - 6n) & 0xffn)}`, '255 bigint', 'text');
is([ 1n & M, 2n ].includes(1n & 3n), true, 'includes');
is(new Map([ [ M, 'a' ] ]).get(BigInt.asUintN(64, -1n)), 'a', 'key of a Map');

// hashes
const fnv = text => {
  let h = 0xcbf29ce484222325n;
  for (let i = 0; i < text.length; i++) {
    h ^= BigInt(text.charCodeAt(i));
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return h.toString(16).padStart(16, '0');
};
is(fnv(''), 'cbf29ce484222325', 'FNV-1a');
is(fnv('foobar'), '85944171f73967e8', 'FNV-1a');
let seed = 1234567n;
const splitmix = () => {
  seed = BigInt.asUintN(64, seed + 0x9e3779b97f4a7c15n);
  let z = seed;
  z = BigInt.asUintN(64, (z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n);
  z = BigInt.asUintN(64, (z ^ (z >> 27n)) * 0x94d049bb133111ebn);
  return z ^ (z >> 31n);
};
is([ splitmix(), splitmix(), splitmix() ].join(), '6457827717110365317,3203168211198807973,9817491932198370423', 'splitmix64');
const xx = (data, seed) => {
  const P1 = 11400714785074694791n, P2 = 14029467366897019727n, P3 = 1609587929392839161n, P4 = 9650029242287828579n, P5 = 2870177450012600261n;
  const rot = (x, n) => ((x << n) | (x >> (64n - n))) & M, round = (a, x) => rot((a + x * P2) & M, 31n) * P1 & M;
  const at = (i, n) => { let v = 0n; for (let k = n - 1; k >= 0; k--) v = v << 8n | BigInt(data[i + k]); return v; };
  let i = 0, h;
  if (data.length >= 32) {
    let a = (seed + P1 + P2) & M, b = (seed + P2) & M, c = seed, d = (seed - P1) & M;
    for (; i + 32 <= data.length; i += 32) {
      a = round(a, at(i, 8));
      b = round(b, at(i + 8, 8));
      c = round(c, at(i + 16, 8));
      d = round(d, at(i + 24, 8));
    }
    h = (rot(a, 1n) + rot(b, 7n) + rot(c, 12n) + rot(d, 18n)) & M;
    for (const x of [ a, b, c, d ]) h = ((h ^ round(0n, x)) * P1 + P4) & M;
  } else h = (seed + P5) & M;
  h = (h + BigInt(data.length)) & M;
  for (; i + 8 <= data.length; i += 8) h = (rot(h ^ round(0n, at(i, 8)), 27n) * P1 + P4) & M;
  if (i + 4 <= data.length) {
    h = (rot(h ^ (at(i, 4) * P1 & M), 23n) * P2 + P3) & M;
    i += 4;
  }
  for (; i < data.length; i++) h = rot(h ^ (BigInt(data[i]) * P5 & M), 11n) * P1 & M;
  h = (h ^ h >> 33n) * P2 & M;
  h = (h ^ h >> 29n) * P3 & M;
  return h ^ h >> 32n;
};
const chars = text => Array.from(text, x => x.charCodeAt(0));
is(xx([], 0n).toString(16), 'ef46db3751d8e999', 'xxh64');
is(xx(chars('abc'), 0n).toString(16), '44bc2cf5ad770999', 'xxh64');
is(xx(chars('Nobody inspects the spammish repetition'), 0n).toString(16), 'fbcea83c8a378bf1', 'xxh64');
const sha512 = data => {
  const primes = [];
  for (let n = 2; primes.length < 80; n++) if (primes.every(p => n % p)) primes.push(n);
  const root = (x, n) => { let r = 1n << BigInt(Math.ceil(x.toString(2).length / n)); for (;;) { const k = BigInt(n), next = ((k - 1n) * r + x / r ** (k - 1n)) / k; if (next >= r) return r; r = next; } };
  const k = primes.map(p => root(BigInt(p) << 192n, 3) & M), h = primes.slice(0, 8).map(p => root(BigInt(p) << 128n, 2) & M);
  const right = (x, n) => ((x >> n) | (x << (64n - n))) & M;
  const bytes = [ ...data, 128 ];
  while (bytes.length % 128 !== 120) bytes.push(0);
  for (let i = 56n; i >= 0n; i -= 8n) bytes.push(Number(BigInt(data.length * 8) >> i & 255n));
  for (let at = 0; at < bytes.length; at += 128) {
    const w = [];
    for (let i = 0; i < 16; i++) w.push(bytes.slice(at + i * 8, at + i * 8 + 8).reduce((x, b) => x << 8n | BigInt(b), 0n));
    for (let i = 16; i < 80; i++) {
      const x = w[i - 15], y = w[i - 2];
      w.push((w[i - 16] + (right(x, 1n) ^ right(x, 8n) ^ (x >> 7n)) + w[i - 7] + (right(y, 19n) ^ right(y, 61n) ^ (y >> 6n))) & M);
    }
    let [ a, b, c, d, e, f, g, l ] = h;
    for (let i = 0; i < 80; i++) {
      const t = (l + (right(e, 14n) ^ right(e, 18n) ^ right(e, 41n)) + ((e & f) ^ (~e & g)) + k[i] + w[i]) & M;
      const s = ((right(a, 28n) ^ right(a, 34n) ^ right(a, 39n)) + ((a & b) ^ (a & c) ^ (b & c))) & M;
      l = g; g = f; f = e; e = (d + t) & M; d = c; c = b; b = a; a = (t + s) & M;
    }
    [ a, b, c, d, e, f, g, l ].forEach((x, i) => { h[i] = (h[i] + x) & M; });
  }
  return h.map(x => x.toString(16).padStart(16, '0')).join('');
};
is(sha512(chars('abc')), 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f', 'SHA-512');
const pow = (b, e, m) => { let r = 1n; for (b %= m; e > 0n; e >>= 1n) { if (e & 1n) r = r * b % m; b = b * b % m; } return r; };
is(pow(3n, P - 1n, P), 1n, 'power');
is(pow(3n, 2n ** 127n - 2n, 2n ** 127n - 1n), 1n, 'power');
is(pow(-3n, 3n, 10n), -7n, 'power');

const asUintN = BigInt.asUintN;
BigInt.asUintN = (bits, x) => `${bits} ${x}`;
is(BigInt.asUintN(8, 300n), '8 300', 'replaced asUintN');
BigInt.asUintN = asUintN;
is(BigInt.asUintN(8, 300n), 44n, 'asUintN again');
console.log('ok');
