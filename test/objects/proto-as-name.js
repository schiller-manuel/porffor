// __proto__ as a name of an object without prototype, and as what the language has under it
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
function makeMap(str) {
  const map = Object.create(null);
  for (const key of str.split(',')) map[key] = 1;
  return val => val in map;
}
const isNot = makeMap(`__proto__,__v_isRef,__isVue`);
say(isNot('__proto__'), isNot('__isVue'), isNot('x'), isNot('toString'));
const m = Object.create(null);
m['__proto__'] = 5;
m.a = 1;
say(Object.keys(m).join(), m['__proto__'], m.__proto__, Object.getPrototypeOf(m), JSON.stringify(m));
const o = {};
o['__proto__'] = { x: 7 };
say(o.x, Object.keys(o).length, Object.getPrototypeOf(o).x);
const s1 = Symbol('one'), s2 = Symbol('two');
const helpers = { [s1]: 'one', [s2]: 'two', plain: 1 };
const names = {};
function register(h) { Object.getOwnPropertySymbols(h).forEach(s => { names[s] = h[s]; }); }
register(helpers);
say(names[s1], names[s2], Object.getOwnPropertySymbols(names).length, Object.keys(names).length, Object.getOwnPropertySymbols(names)[1] === s2);
const p = Object.create(null, { __proto__: { value: 3, enumerable: true } });
say(Object.keys(p).length);
class A { static [s1]() { return 1; } }
say(Object.getOwnPropertySymbols(A).length, Object.getOwnPropertySymbols([]).length);
// at compile time and at run time
const late = process.argv.length > 5 ? 'x' : '__proto__';
const isNot2 = makeMap(late + ',b');
say(isNot2('__proto__'), isNot2('b'), isNot2('toString'));
const base = { hi: 1 }, k1 = {}, k2 = {}, k3 = {};
k1.__proto__ = base;
k2[late] = base;
k3['__proto__'] = 5;
say(k1.hi, k2.hi, k3.hi, Object.keys(k1).length, Object.keys(k2).length, k1.__proto__ === base, k3.__proto__ === Object.prototype);
const nul = {};
nul.__proto__ = null;
nul.__proto__ = 7;
say(nul.__proto__, Object.getPrototypeOf(nul), Object.keys(nul).join());
class P { a() { return 1; } }
class Q { b() { return 2; } }
Q.prototype.__proto__ = P.prototype;
say(new Q().a(), new Q() instanceof P, Q.__proto__ === Function.prototype, [].__proto__ === Array.prototype);
function F() {}
F.prototype = { __proto__: P.prototype, c: 3 };
say(new F().a(), new F().c, Object.keys(F.prototype).join());
const all = Object.create(null);
for (const k of [ 'x', '__proto__', 'constructor' ]) all[k] = k.length;
let sum = 0;
for (const k in all) sum += all[k];
say(sum, '__proto__' in all, delete all.__proto__, '__proto__' in all, all.__proto__);
const both = { __proto__: { inherited: 1 }, [Symbol.for('q')]: 2, own: 3 };
say(Object.getOwnPropertySymbols(both).map(String).join(), Reflect.ownKeys(both).length, both.inherited);

const want = [
  'true true false false',
  '__proto__,a 5 5 null {"__proto__":5,"a":1}',
  '7 0 7',
  'one two 2 0 true',
  '0',
  '1 0',
  'true true false',
  '1 1 undefined 0 0 true true',
  '7 null __proto__',
  '1 true true true',
  '1 3 c',
  '21 true true false undefined',
  'Symbol(q) 2 1'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
