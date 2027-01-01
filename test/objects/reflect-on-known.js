const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Shape { constructor(n) { this.sides = n; this.name = 'shape'; } area() { return this.sides * 2; } get half() { return this.sides / 2; } static make(n) { return new Shape(n); } }
const mark = Symbol('mark'), other = Symbol('other');
const text = l => l.map(k => typeof k === 'symbol' ? k.toString() : k).join();
const s = new Shape(4);
say(text(Reflect.ownKeys(s)), s.area(), s.half);
say(text(Reflect.ownKeys(Shape.prototype)), text(Reflect.ownKeys(Shape).sort()));
s[mark] = 'marked';
s.late = [ 1 ];
say(text(Reflect.ownKeys(s)), Object.getOwnPropertySymbols(s).length, Object.getOwnPropertySymbols(s)[0] === mark, s[mark], s.late.length);
say(text(Reflect.ownKeys([ 5, 6 ])), text(Reflect.ownKeys({ b: 1, 2: 1, a: 1, 1: 1 })), Object.getOwnPropertySymbols({}).length);
// what is there under its keys
const sum = o => { let n = 0; for (const k of Reflect.ownKeys(o)) { const d = Object.getOwnPropertyDescriptor(o, k); n += d.get ? 100 : d.value?.sides ?? d.value; } return n; };
say(sum({ a: 1, b: s, get c() { return 7; }, [mark]: 1000 }), sum({ z: new Shape(9) }), s.sides);
say(Reflect.has(s, 'area'), Reflect.has(s, 'nope'), Reflect.has(s, mark), Reflect.has(s, { toString: () => 'late' }));
say(Reflect.isExtensible(s), Reflect.preventExtensions(s), Reflect.isExtensible(s), Object.isExtensible(s));
try { 'use strict'; s.more = 1; } catch (e) { say(e.name); }
say(s.more, s.sides, s.area());
const p = { tag: 'parent', hi() { return this.tag + '!'; } }, c = { tag: 'child' };
say(Reflect.getPrototypeOf(c) === Object.prototype, Reflect.setPrototypeOf(c, p), Reflect.getPrototypeOf(c) === p, c.hi());
say(Reflect.setPrototypeOf(p, c), Reflect.setPrototypeOf(Object.freeze({}), p), Reflect.getPrototypeOf(p) === Object.prototype);
const d = { one: 1 };
say(Reflect.defineProperty(d, 'two', { value: 2, enumerable: false }), d.two, Reflect.ownKeys(d).join(), Object.keys(d).join());
say(Reflect.defineProperty(d, 'two', { value: 3 }), d.two, Reflect.defineProperty(d, 'one', { get: () => 'got' }), d.one);
say(Reflect.getOwnPropertyDescriptor(d, 'two').value, Reflect.getOwnPropertyDescriptor(d, 'none'));
const fails = (what, f) => { try { say(what, f()); } catch (e) { say(what, e.name); } };
for (const x of [ 1, 'text', undefined, null, true ]) {
  fails('keys', () => Reflect.ownKeys(x));
  fails('has', () => Reflect.has(x, 'a'));
  fails('proto', () => Reflect.getPrototypeOf(x));
  fails('set', () => Reflect.setPrototypeOf(x, null));
  fails('define', () => Reflect.defineProperty(x, 'a', { value: 1 }));
  fails('own', () => Reflect.getOwnPropertyDescriptor(x, 'a'));
  fails('extensible', () => Reflect.isExtensible(x));
}
for (const x of [ undefined, null ]) { fails('symbols', () => Object.getOwnPropertySymbols(x)); fails('descriptor', () => Object.getOwnPropertyDescriptor(x, 'a')); }
say(Object.getOwnPropertySymbols('text').length, Object.getOwnPropertyDescriptor('text', 'length').value);
const trap = new Proxy({}, { ownKeys() { throw new RangeError('no keys'); }, has() { throw new SyntaxError('no has'); } });
fails('proxy', () => Reflect.ownKeys(trap));
fails('proxy', () => Reflect.has(trap, 'a'));
fails('proxy', () => Object.getOwnPropertySymbols(trap));

const want = [
  'sides,name 8 2',
  'constructor,area,half length,make,name,prototype',
  'sides,name,late,Symbol(mark) 1 true marked 1',
  '0,1,length 1,2,b,a 0',
  '1105 9 4',
  'true false true true',
  'true true false false',
  'undefined 4 8',
  'true true true child!',
  'false false true',
  'true 2 one,two one',
  'false 2 true got',
  '2 undefined',
  'keys TypeError',
  'has TypeError',
  'proto TypeError',
  'set TypeError',
  'define TypeError',
  'own TypeError',
  'extensible TypeError',
  'keys TypeError',
  'has TypeError',
  'proto TypeError',
  'set TypeError',
  'define TypeError',
  'own TypeError',
  'extensible TypeError',
  'keys TypeError',
  'has TypeError',
  'proto TypeError',
  'set TypeError',
  'define TypeError',
  'own TypeError',
  'extensible TypeError',
  'keys TypeError',
  'has TypeError',
  'proto TypeError',
  'set TypeError',
  'define TypeError',
  'own TypeError',
  'extensible TypeError',
  'keys TypeError',
  'has TypeError',
  'proto TypeError',
  'set TypeError',
  'define TypeError',
  'own TypeError',
  'extensible TypeError',
  'symbols TypeError',
  'descriptor TypeError',
  'symbols TypeError',
  'descriptor TypeError',
  '0 4',
  'proxy RangeError',
  'proxy SyntaxError',
  'proxy RangeError'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
