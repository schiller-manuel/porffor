const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
let n = 0; const key = { toString() { n++; return 'a'; } }, sym = Symbol('k'), symKey = { [Symbol.toPrimitive]() { n++; return sym; } }, bad = { toString() { throw new RangeError('no'); } };
const any = JSON.parse('[{"b":1},{"a":1},[1]]');
class A { x = 1; } class B extends A { y = 2; }
const l = [ ...any, new B(), Object.create(null), () => {}, new Map(), Object.create({ q: 1 }), new Uint8Array(2), 5, null ];
const count = g => { n = 0; let t; try { t = g(); } catch (e) { t = e.name; } return `${t} ${n}`; };
for (const o of l) say(count(() => key in o), count(() => symKey in o), count(() => bad in o), count(() => [ 'a' ] in o), count(() => [ 0 ] in o), count(() => Reflect.has(o, key)), count(() => Reflect.has(o, symKey)));
const p = new Proxy({ b: 1 }, { has(t, k) { return typeof k === 'string'; }, get(t, k) { return k; } });
say(count(() => key in p), count(() => symKey in p), count(() => key in Object.create(p)), count(() => p[key]));

const want = [
  'false 1 false 1 RangeError 0 false 0 false 0 false 1 false 1',
  'true 1 false 1 RangeError 0 true 0 false 0 true 1 false 1',
  'false 1 false 1 RangeError 0 false 0 true 0 false 1 false 1',
  'false 1 false 1 RangeError 0 false 0 false 0 false 1 false 1',
  'false 1 false 1 RangeError 0 false 0 false 0 false 1 false 1',
  'false 1 false 1 RangeError 0 false 0 false 0 false 1 false 1',
  'false 1 false 1 RangeError 0 false 0 false 0 false 1 false 1',
  'false 1 false 1 RangeError 0 false 0 false 0 false 1 false 1',
  'false 1 false 1 RangeError 0 false 0 true 0 false 1 false 1',
  'TypeError 0 TypeError 0 TypeError 0 TypeError 0 TypeError 0 TypeError 0 TypeError 0',
  'TypeError 0 TypeError 0 TypeError 0 TypeError 0 TypeError 0 TypeError 0 TypeError 0',
  'true 1 false 1 true 1 a 1'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
