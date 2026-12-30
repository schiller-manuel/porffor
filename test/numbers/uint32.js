// numbers up to 2^32 - 1, as >>> 0 makes them: in arrays with places that are not set, in fields, handed to functions
const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(name + ': got ' + got + ', want ' + want);
};

const rotr = (x, n) => (x >>> n) | (x << (32 - n));
const sum = (a, b) => (a + b) >>> 0;
const sum5 = (a, b, c, d, e) => (a + b + c + d + e) >>> 0;
const ch = (x, y, z) => (x & y) ^ (~x & z);
const maj = (x, y, z) => (x & y) ^ (x & z) ^ (y & z);
const s0 = x => rotr(x, 2) ^ rotr(x, 13) ^ rotr(x, 22), s1 = x => rotr(x, 6) ^ rotr(x, 11) ^ rotr(x, 25);
const g0 = x => rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3), g1 = x => rotr(x, 17) ^ rotr(x, 19) ^ (x >>> 10);

// sha-256 with plain arrays
const primes = [];
for (let n = 2; primes.length < 64; n++) if (primes.every(p => n % p)) primes.push(n);
const fraction = x => Math.floor((x - Math.floor(x)) * 2 ** 32);
const K = [ 0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2 ];
class Sha256 {
  constructor() {
    this.h = primes.slice(0, 8).map(p => fraction(Math.sqrt(p)));
    this.w = new Array(64);
  }
  block(words, at) {
    const w = this.w;
    let i = 0;
    for (; i < 16; i++) w[i] = words[at + i];
    for (; i < w.length; i++) w[i] = sum5(g1(w[i - 2]), w[i - 7], g0(w[i - 15]), w[i - 16], 0);
    let [ a, b, c, d, e, f, g, h ] = this.h;
    for (i = 0; i < 64; i++) {
      const t1 = sum5(h, s1(e), ch(e, f, g), K[i], w[i]), t2 = sum(s0(a), maj(a, b, c));
      h = g; g = f; f = e; e = sum(d, t1); d = c; c = b; b = a; a = sum(t1, t2);
    }
    [ a, b, c, d, e, f, g, h ].forEach((x, i) => { this.h[i] = sum(this.h[i], x); });
  }
}
const sha256 = text => {
  const words = [];
  for (let i = 0; i < text.length; i++) words[i >> 2] = (words[i >> 2] | text.charCodeAt(i) << (24 - (i & 3) * 8)) >>> 0;
  words[text.length >> 2] = (words[text.length >> 2] | 0x80 << (24 - (text.length & 3) * 8)) >>> 0;
  const blocks = ((text.length + 8) >> 6) + 1;
  for (let i = 0; i < blocks * 16; i++) words[i] ??= 0;
  words[blocks * 16 - 1] = text.length * 8;
  const s = new Sha256();
  for (let i = 0; i < words.length; i += 16) s.block(words, i);
  return s.h.map(x => x.toString(16).padStart(8, '0')).join('');
};
check('sha256 abc', sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
check('sha256 empty', sha256(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
check('sha256 long', sha256('a'.repeat(1000)), '41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3');

// at the ends of the ranges, and what comes from a place that is not set
const words = new Array(8);
[ 0, 1, 2147483647, 2147483648, 4294967295 ].forEach((x, i) => { words[i] = x >>> 0; });
const uses = [
  x => x + 1, x => x - 1, x => x + x, x => -x, x => x * x, x => x | 0, x => ~x, x => x >>> 1, x => x / 2, x => x % 10,
  x => x === 4294967295, x => x == null, x => x > 2147483647, x => `${x}`, x => typeof x, x => Math.imul(x, 3), x => Math.max(x, 5), x => x ? 1 : 2, x => x ?? 'none', x => [ x ].indexOf(x)
];
const want = [
  [ 1, 2, 2147483648, 2147483649, 4294967296, NaN ],
  [ -1, 0, 2147483646, 2147483647, 4294967294, NaN ],
  [ 0, 2, 4294967294, 4294967296, 8589934590, NaN ],
  [ -0, -1, -2147483647, -2147483648, -4294967295, NaN ],
  [ 0, 1, 4611686014132420609, 4611686018427387904, 18446744065119617025, NaN ],
  [ 0, 1, 2147483647, -2147483648, -1, 0 ],
  [ -1, -2, -2147483648, 2147483647, 0, -1 ],
  [ 0, 0, 1073741823, 1073741824, 2147483647, 0 ],
  [ 0, 0.5, 1073741823.5, 1073741824, 2147483647.5, NaN ],
  [ 0, 1, 7, 8, 5, NaN ],
  [ false, false, false, false, true, false ],
  [ false, false, false, false, false, true ],
  [ false, false, false, true, true, false ],
  [ '0', '1', '2147483647', '2147483648', '4294967295', 'undefined' ],
  [ 'number', 'number', 'number', 'number', 'number', 'undefined' ],
  [ 0, 3, 2147483645, -2147483648, -3, 0 ],
  [ 5, 5, 2147483647, 2147483648, 4294967295, NaN ],
  [ 2, 1, 1, 1, 1, 2 ],
  [ 0, 1, 2147483647, 2147483648, 4294967295, 'none' ],
  [ 0, 0, 0, 0, 0, 0 ]
];
for (let round = 0; round < 3; round++) for (let u = 0; u < uses.length; u++) for (let i = 0; i < 6; i++) check(`use ${u} of ${words[i]}`, uses[u](words[i]), want[u][i]);

const direct = i => {
  const x = words[i];
  return [ x + 1, x | 0, x > 2147483647, x * 2, x === undefined ].join();
};
check('direct', [ 0, 1, 2, 3, 4, 5, 9 ].map(direct).join(' '), '1,0,false,0,false 2,1,false,2,false 2147483648,2147483647,false,4294967294,false 2147483649,-2147483648,true,4294967296,false ' +
  '4294967296,-1,true,8589934590,false NaN,0,false,NaN,true NaN,0,false,NaN,true');

// other values in the middle of the work, which must not be done twice
const total = (list, seen) => {
  let sum = 0;
  for (let i = 0; i < list.length; i++) {
    seen.push(i);
    const x = list[i];
    sum = (sum + (x >>> 1) + (x ^ 5)) >>> 0;
    seen[i] += x & 1;
  }
  return sum + ':' + seen.join();
};
const plain = [];
for (let i = 0; i < 6; i++) plain[i] = (i * 0x9e3779b9) >>> 0;
check('total', total(plain, []), '1742746313:0,2,2,4,4,6');
plain[3] = 0.5; plain[4] = undefined; plain[5] = 2 ** 40;
check('total of others', total(plain, []), '1207542748:0,2,2,3,4,5');
const holes = [ 1 >>> 0, , 4294967295 ];
check('holes', total(holes, []), '2147483650:1,1,3');

class Counter {
  constructor(n) { this.set(n); }
  set(n) { this.n = n; }
  mix(k) { this.n = (this.n * 31 + k) >>> 0; return this.n; }
  add(k) { return this.n + k; }
}
const counter = new Counter(4000000000 >>> 0);
check('field', counter.add(1), 4000000001);
for (let i = 0; i < 5; i++) counter.mix(i);
check('field mixed', counter.n, 2655933506);
counter.set(-1 >>> 0);
check('field at the end', counter.add(1), 4294967296);
counter.set(undefined);
check('field not set', counter.add(1), NaN);
counter.set(0.25);
check('field with a fraction', counter.add(1), 1.25);
