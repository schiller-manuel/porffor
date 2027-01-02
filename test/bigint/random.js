// random BigInts through every operator, other values and containers. what comes out is hashed and compared with what Node gives
let s = 1;
const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s >>> 0; };
const below = n => rnd() % n;
const hex8 = () => rnd().toString(16).padStart(8, '0');
const word = () => { switch (below(8)) { case 0: return '0000000000000000'; case 1: return 'ffffffffffffffff'; case 2: return '8000000000000000'; case 3: return '7fffffffffffffff'; case 4: return '00000000' + hex8(); case 5: return '0000000000000001'; default: return hex8() + hex8(); } };
const EDGES = [ 0n, 1n, 2n, 3n, 10n, 0xffffn, 1n << 31n, 1n << 32n, 1n << 41n, 1n << 42n, 1n << 51n, 1n << 52n, 1n << 53n, 1n << 61n, 1n << 62n, 1n << 63n, 1n << 64n, 1n << 65n, 1n << 126n, 1n << 127n, 1n << 128n, 10n ** 19n, 10n ** 38n ];
const big = max => {
  let v;
  switch (below(6)) {
    case 0: v = BigInt(below(20)); break;
    case 1: v = EDGES[below(EDGES.length)] + BigInt(below(5)) - 2n; break;
    case 2: v = BigInt(rnd()); break;
    case 3: v = BigInt('0x' + word()); break;
    default: { let t = '0x', n = 1 + below(max); while (n--) t += word(); v = BigInt(t) >> BigInt(below(64)); }
  }
  return below(2) ? -v : v;
};
const number = () => { switch (below(8)) { case 0: return below(20) - 10; case 1: return rnd() * 2097152 - 4503599627370496; case 2: return below(100) / 4; case 3: return Infinity; case 4: return NaN; case 5: return -Infinity; case 6: return (rnd() + 1) * 2 ** (below(200) - 20); default: return 2 ** (30 + below(40)) + (below(3) - 1); } };
let h = 0;
const add = x => {
  const t = typeof x + ':' + String(x);
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
};
const attempt = f => { try { add(f()); } catch (e) { add(e.constructor.name + (e.message === 'Division by zero' || e.message === 'Maximum BigInt size exceeded' ? e.message : '')); } };
const want = [ 2058306921, 433893723, 122783605, 3919099807, 3903958510, 667044154, 1967740352, 276283542, 4016134487, 3638068339 ];
const kept = [], map = new Map(), set = new Set(), weak = new WeakMap(), objects = [];
for (let n = 0; n < 2000; n++) {
  const max = n % 50 === 0 ? 40 : 5, a = big(max), b = big(max), k = BigInt(below(200) - 60), x = number();
  attempt(() => a + b); attempt(() => a - b); attempt(() => a * b); attempt(() => a / b); attempt(() => a % b);
  attempt(() => a & b); attempt(() => a | b); attempt(() => a ^ b); attempt(() => a << k); attempt(() => a >> k); attempt(() => -a); attempt(() => ~a);
  attempt(() => a ** BigInt(below(6))); attempt(() => BigInt(below(5) - 2) ** (b & 127n));
  attempt(() => a < b); attempt(() => a <= b); attempt(() => a > b); attempt(() => a >= b); attempt(() => a === b); attempt(() => a == b); attempt(() => a !== b);
  attempt(() => a < x); attempt(() => a <= x); attempt(() => x > b); attempt(() => x >= b); attempt(() => a == x); attempt(() => a === x);
  attempt(() => Number(a)); attempt(() => BigInt(x)); attempt(() => BigInt(Number(a)) === a); attempt(() => Number(a) == a);
  const bits = below(140);
  attempt(() => BigInt.asIntN(bits, a)); attempt(() => BigInt.asUintN(bits, a)); attempt(() => BigInt.asIntN(64, b)); attempt(() => BigInt.asUintN(64, b));
  const radix = 2 + below(35), t = a.toString(radix);
  add(t); add(b.toString()); add(b.toString(16)); add(BigInt(b.toString()) === b);
  attempt(() => a == b.toString()); attempt(() => a < String(b)); attempt(() => a == String(a));
  attempt(() => a ? 1 : 0); attempt(() => !b); attempt(() => (a && b) || k); attempt(() => typeof a); attempt(() => a + x); attempt(() => a + 'x' + b);
  attempt(() => +a); attempt(() => Object.is(a, b)); attempt(() => Object(a) == a); attempt(() => a >>> b);
  let c = a, d = b; c++; d--; add(c); add(d); c += b; d *= a; add(c); add(d);
  const q = kept.length < 400 ? kept.length : below(400);
  kept[q] = a; objects[q] = { a, n, b, k: [ b, a, k ] }; map.set(a, b); set.add(b); weak.set(objects[q], a);
  const r = below(kept.length), o = objects[r];
  add(kept[r]); add(o.a); add(o.b); add(o.k[0]); add(o.k[2]); add(map.get(kept[r])); add(map.has(b)); add(set.has(a)); add(weak.get(o) === kept[r]); add(kept.indexOf(a)); add(kept.includes(b));
  if (map.size > 500) { let z = 0n; for (const [ x, y ] of map) z += x ^ y; add(z); map.clear(); }
  if (set.size > 300) { for (const x of set) if (x & 1n) set.delete(x); add(set.size); }
  if (n % 200 === 199 && h >>> 0 !== want[(n - 199) / 200]) throw new Error(`after ${n + 1} rounds: ${h >>> 0} instead of ${want[(n - 199) / 200]}`);
}
console.log('ok');
