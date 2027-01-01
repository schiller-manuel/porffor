const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Animal { constructor(name) { this.name = name; } speak() { return this.name + ' speaks'; } static make(n) { return new this(n); } }
class Dog extends Animal { constructor(name, tail) { super(name); this.tail = tail; } speak() { return this.name + ' barks'; } }
function Old(x) { this.x = x; }
Old.prototype.get = function () { return this.x; };
const makeClass = k => { class Made { constructor(v) { this.v = v; } times() { return this.v * k; } } return Made; };
const A = makeClass(2), B = makeClass(3);
const things = [ new Animal('a'), new Dog('d', 1), new Old(4), new A(5), new B(6), { p: 1 }, [ 1, 2 ], x => x, Animal, Dog, /a/g, new Map(), new Set([ 1 ]), new Error('e'), new TypeError('t'), Object.create(null), Object.create({ q: 7 }), new Date(0), new Uint8Array(2), Promise.resolve(1), function* () {}, async () => {}, Uint8Array, TypeError, Math, JSON, Symbol.prototype, Array.prototype, Object.prototype ];
const names = [ 'Animal', 'Dog', 'Old', 'A', 'B', 'Object', 'Array', 'Function', 'RegExp', 'Map', 'Set', 'Error', 'TypeError', 'Date', 'Uint8Array', 'Promise' ];
const protos = [ Animal.prototype, Dog.prototype, Old.prototype, A.prototype, B.prototype, Object.prototype, Array.prototype, Function.prototype, RegExp.prototype, Map.prototype, Set.prototype, Error.prototype, TypeError.prototype, Date.prototype, Uint8Array.prototype, Promise.prototype ];
const nameOf = p => p === null ? 'null' : names[protos.indexOf(p)] ?? (p === Animal ? 'class Animal' : p === Error ? 'class Error' : 'other');
const chain = x => { const out = []; for (let p = Object.getPrototypeOf(x); p; p = Object.getPrototypeOf(p)) out.push(nameOf(p)); return out.join('>'); };
things.forEach((x, i) => { if (i !== 20 && i !== 21) say(i, nameOf(Object.getPrototypeOf(x)), nameOf(Reflect.getPrototypeOf(x)), chain(x)); });

// each by itself, so types stay known
const a = new Animal('one'), d = new Dog('two', 2), o = new Old(3), m = new A(7), n = new B(8);
say(Object.getPrototypeOf(a) === Animal.prototype, Object.getPrototypeOf(d) === Dog.prototype, Object.getPrototypeOf(d) === Animal.prototype, Object.getPrototypeOf(Object.getPrototypeOf(d)) === Animal.prototype);
say(Object.getPrototypeOf(o) === Old.prototype, Object.getPrototypeOf(m) === A.prototype, Object.getPrototypeOf(m) === B.prototype, Object.getPrototypeOf(n) === B.prototype, Object.getPrototypeOf(m) === Object.getPrototypeOf(new A(1)));
say(Object.getPrototypeOf(Dog) === Animal, Object.getPrototypeOf(Animal) === Function.prototype, Object.getPrototypeOf(A) === Function.prototype);
say(Object.getPrototypeOf(d).speak.call(a), Object.getPrototypeOf(Object.getPrototypeOf(d)).speak.call(d), Object.getPrototypeOf(m).times.call({ v: 100 }), Object.getPrototypeOf(n).times.call({ v: 100 }));
const isPlain = v => { if (typeof v !== 'object' || v === null) return false; const p = Object.getPrototypeOf(v); return p === null || p === Object.prototype || Object.getPrototypeOf(p) === null; };
say([ a, d, o, m, {}, { a: 1 }, [], Object.create(null), new Map(), null, 5, 'x', Object.create({}) ].map(isPlain).join());

// written through what was asked for
Object.getPrototypeOf(a).run = function () { return this.name + ' runs'; };
say(d.run(), a.run(), new Animal('late').run());
const p = Object.getPrototypeOf(m);
p.more = function () { return this.v + 1000; };
say(new A(1).more(), typeof n.more, 'more' in n, m.more());
Object.getPrototypeOf(o).get = function () { return 'other ' + this.x; };
say(o.get(), new Old(9).get());
Object.getPrototypeOf([]).second = function () { return this[1]; };
say([ 5, 6 ].second(), [ 'a', 'b', 'c' ].second());

// changed later
const parent = { hi() { return 'hi ' + this.z; } }, child = { z: 1 };
say(Object.getPrototypeOf(child) === Object.prototype, Object.getPrototypeOf(child) === parent);
Object.setPrototypeOf(child, parent);
say(Object.getPrototypeOf(child) === parent, child.hi(), nameOf(Object.getPrototypeOf(parent)));
const late = new Dog('late', 3);
Object.setPrototypeOf(late, Animal.prototype);
say(late.speak(), Object.getPrototypeOf(late) === Animal.prototype, Object.getPrototypeOf(d) === Dog.prototype);
const plain = JSON.parse('{"a":{"b":1}}');
say(Object.getPrototypeOf(plain) === Object.prototype, Object.getPrototypeOf(plain.a) === Object.prototype, isPlain(plain), isPlain(plain.a), isPlain(plain.a.b));
const byName = 'proto', held = { proto: Object.create(null) };
held[byName].k = 1;
say(Object.getPrototypeOf(held[byName]), Object.getPrototypeOf(new Proxy({}, { getPrototypeOf() { return Dog.prototype; } })) === Dog.prototype);
for (const x of [ undefined, null, 1, 'a' ]) for (const f of [ Object.getPrototypeOf, Reflect.getPrototypeOf ]) try { say(typeof f(x), f(x) === Number.prototype, f(x) === String.prototype); } catch (e) { say(e.name); }
try { Object.getPrototypeOf(); } catch (e) { say(e.name); }
try { Object.getPrototypeOf(new Proxy({}, { getPrototypeOf() { throw new RangeError('trap'); } })); } catch (e) { say(e.name, e.message); }
// generators don't inherit from Function.prototype itself
const walk = function* () { yield 1; }, later = async function* () { yield 1; };
say(Object.getPrototypeOf(walk) === Function.prototype, Object.getPrototypeOf(walk).prototype === Object.getPrototypeOf(walk.prototype), typeof Object.getPrototypeOf(Object.getPrototypeOf(later).prototype));

const want = [
  '0 Animal Animal Animal>Object',
  '1 Dog Dog Dog>Animal>Object',
  '2 Old Old Old>Object',
  '3 A A A>Object',
  '4 B B B>Object',
  '5 Object Object Object',
  '6 Array Array Array>Object',
  '7 Function Function Function>Object',
  '8 Function Function Function>Object',
  '9 class Animal class Animal class Animal>Function>Object',
  '10 RegExp RegExp RegExp>Object',
  '11 Map Map Map>Object',
  '12 Set Set Set>Object',
  '13 Error Error Error>Object',
  '14 TypeError TypeError TypeError>Error>Object',
  '15 null null ',
  '16 other other other>Object',
  '17 Date Date Date>Object',
  '18 Uint8Array Uint8Array Uint8Array>other>Object',
  '19 Promise Promise Promise>Object',
  '22 other other other>Function>Object',
  '23 class Error class Error class Error>Function>Object',
  '24 Object Object Object',
  '25 Object Object Object',
  '26 Object Object Object',
  '27 Object Object Object',
  '28 null null ',
  'true true false true',
  'true true false true true',
  'true true true',
  'one barks two speaks 200 300',
  'false,false,false,false,true,true,false,true,false,false,false,false,false',
  'two runs one runs late runs',
  '1001 undefined false 1007',
  'other 3 other 9',
  '6 b',
  'true false',
  'true hi 1 Object',
  'late speaks true true',
  'true true true true false',
  'null true',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'object true false',
  'TypeError',
  'object false true',
  'TypeError',
  'TypeError',
  'RangeError trap',
  'false true object'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
