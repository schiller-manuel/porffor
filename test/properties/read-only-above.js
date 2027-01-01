'use strict';
// what the language's own objects have and doesn't let change can't be given to those below them by writing it
const bad = [];
const check = (what, got, want) => { if (got !== want) bad.push(`${what}: got ${got}, want ${want}`); };
const keys = JSON.parse('["name","length","size"]');
const own = o => Reflect.ownKeys(o).map(String).join();
const loose = Function('o', 'k', 'v', 'o[k] = v; return Reflect.ownKeys(o).map(String).join();');
const strict = (o, write) => {
  try { write(o); } catch (e) { return `${e.name} ${own(o)}`; }
  return own(o);
};

// name and length of functions
check('below a function, name', strict(Object.create(function f() {}), o => { o.name = 'x'; }), 'TypeError ');
check('below a function, length', strict(Object.create(function f() {}), o => { o.length = 5; }), 'TypeError ');
check('below a function, by key', strict(Object.create(function f() {}), o => { o[keys[0]] = 'x'; }), 'TypeError ');
check('below all functions, name', strict(Object.create(Function.prototype), o => { o.name = 'x'; }), 'TypeError ');
check('below all functions, by key', strict(Object.create(Function.prototype), o => { o[keys[1]] = 'x'; }), 'TypeError ');
check('later below a function', strict(Object.setPrototypeOf({}, function f() {}), o => { o.name = 'x'; }), 'TypeError ');
check('a literal below a function', strict({ __proto__: function f() {} }, o => { o[keys[0]] = 'x'; }), 'TypeError ');
check('a deleted name', strict(function f() {}, f => { delete f.name; f.name = 'x'; }), 'TypeError length,prototype');
check('a deleted name, by key', strict(function f() {}, f => { delete f[keys[0]]; f[keys[0]] = 'x'; }), 'TypeError length,prototype');
check('the name of a class', strict(class A {}, f => { f.name = 'x'; }), 'TypeError length,name,prototype');
check('a class with its own name', strict(class A { static name = 1; }, f => { f.name = 'x'; }), 'length,name,prototype');

// what iterators, collections and others are called
for (const [ what, from ] of [ [ 'Map', Map.prototype ], [ 'Set', Set.prototype ], [ 'Promise', Promise.prototype ], [ 'Symbol', Symbol.prototype ], [ 'JSON', JSON ], [ 'Math', Math ] ]) {
  check(`below ${what}`, strict(Object.create(from), o => { o[Symbol.toStringTag] = 'x'; }), 'TypeError ');
  check(`below ${what}, not strict`, loose(Object.create(from), Symbol.toStringTag, 'x'), '');
  check(`below ${what}, defined`, own(Object.defineProperty(Object.create(from), Symbol.toStringTag, { value: 'x' })), 'Symbol(Symbol.toStringTag)');
}
check('a map', strict(new Map(), o => { o[Symbol.toStringTag] = 'x'; }), 'TypeError ');
check('a map, not strict', loose(new Map(), Symbol.toStringTag, 'x'), '');
class Named extends Map { get [Symbol.toStringTag]() { return 'Named'; } }
check('what a class has instead', strict(new Named(), o => { o[Symbol.toStringTag] = 'x'; }), 'TypeError ');
class Free extends Map { constructor() { super(); Object.defineProperty(this, Symbol.toStringTag, { value: 'a', writable: true }); } }
check('what an object has itself', strict(new Free(), o => { o[Symbol.toStringTag] = 'x'; }), 'Symbol(Symbol.toStringTag)');

// how dates and symbols become text or numbers
check('a date', strict(new Date(0), d => { d[Symbol.toPrimitive] = () => 'x'; }), 'TypeError ');
check('a date, not strict', loose(new Date(0), Symbol.toPrimitive, () => 'x'), '');
{
  const d = new Date(5);
  Object.defineProperty(d, Symbol.toPrimitive, { value: hint => hint });
  check('a date that says it itself', `${d} ${+d} ${d + ''}`, 'string NaN default');
}

// what can be changed above is no hindrance
check('a method', strict(new Map(), o => { o.get = 1; }), 'get');
check('a method of functions', strict(Object.create(Function.prototype), o => { o.call = 1; }), 'call');
check('the same names elsewhere', strict({}, o => { o.name = 1; o.length = 2; o[Symbol.toStringTag] = 'x'; o[Symbol.toPrimitive] = null; }), 'name,length,Symbol(Symbol.toStringTag),Symbol(Symbol.toPrimitive)');

if (bad.length) throw new Error(bad.join('\n'));
console.log('ok');
