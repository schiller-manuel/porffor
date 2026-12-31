
// Array.isArray, Object.isFrozen, Object.isExtensible and instanceof about values nobody knows: most get their answer without a call
const unknown = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x;
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got}, not ${want}`); };

const isArray = x => Array.isArray(x), isFrozen = x => Object.isFrozen(x), isExtensible = x => Object.isExtensible(x);
class List extends Array {}
class Point { constructor(x) { this.x = x; } }

const named = Object.assign([ 1 ], { more: 1 });
const lists = { empty: [], some: [ 1, 2 ], named, own: new List(), prototype: Array.prototype };
for (const k in lists) check('isArray ' + k, isArray(unknown(lists[k])), true);
const others = {
  object: {}, like: { length: 0 }, above: Object.create([]), inherits: Object.create(Array.prototype), nothing: null, unset: undefined, zero: 0, nan: NaN, half: 1.5,
  text: 'text', none: '', yes: true, symbol: Symbol('s'), bytes: new Uint8Array(2), map: new Map(), f: () => 1, point: new Point(1)
};
for (const k in others) check('isArray ' + k, isArray(unknown(others[k])), false);

const many = (n, gone) => { const o = {}; for (let i = 0; i < n; i++) o['key' + i] = i; if (gone) delete o.key1; return o; };
const open = {
  object: () => ({}), one: () => ({ a: 1 }), point: () => new Point(1), alone: () => Object.create(null), list: () => [], some: () => [ 1 ], named: () => Object.assign([ 1 ], { more: 1 }),
  f: () => function () {}, map: () => new Map(), date: () => new Date(0), many: () => many(3000), gone: () => many(20, true)
};
for (const k in open) {
  const x = open[k](), y = open[k](), z = open[k]();
  check('isFrozen ' + k, isFrozen(unknown(x)), false);
  check('isExtensible ' + k, isExtensible(unknown(x)), true);
  check('freeze ' + k, Object.freeze(unknown(x)), x);
  check('isFrozen, frozen ' + k, isFrozen(unknown(x)), true);
  check('isExtensible, frozen ' + k, isExtensible(unknown(x)), false);
  // with the same names, but as it was
  check('isFrozen, other ' + k, isFrozen(unknown(y)), false);
  check('isExtensible, other ' + k, isExtensible(unknown(y)), true);
  Object.preventExtensions(unknown(z));
  check('isExtensible, closed ' + k, isExtensible(unknown(z)), false);
}
for (const x of [ null, undefined, 0, 1.5, NaN, 'text', '', true, Symbol('s') ]) {
  check('isFrozen ' + String(x), isFrozen(unknown(x)), true);
  check('isExtensible ' + String(x), isExtensible(unknown(x)), false);
}
check('closed, empty', isFrozen(unknown(Object.preventExtensions({}))), true);
check('closed', isFrozen(unknown(Object.preventExtensions({ a: 1 }))), false);
check('sealed', isFrozen(unknown(Object.seal({ a: 1 }))), false);
check('sealed, read-only', isFrozen(unknown(Object.defineProperty(Object.seal({ a: 1 }), 'a', { writable: false }))), true);
check('read-only, open', isFrozen(unknown(Object.defineProperty({}, 'a', { value: 1 }))), false);
check('sealed getter', isFrozen(unknown(Object.seal({ get a() { return 1; } }))), true);
check('sealed list', isFrozen(unknown(Object.seal([ 1 ]))), false);
check('closed list', isFrozen(unknown(Object.preventExtensions([ 1 ]))), false);
const late = Object.preventExtensions({ a: 1, b: 2 });
delete late.a;
check('closed, one left', isFrozen(unknown(late)), false);
delete late.b;
check('closed, none left', isFrozen(unknown(late)), true);

const kinds = { Map: x => x instanceof Map, Set: x => x instanceof Set, Array: x => x instanceof Array, Date: x => x instanceof Date, RegExp: x => x instanceof RegExp, Promise: x => x instanceof Promise };
class Names extends Map {}
const moved = Object.create(Map.prototype), back = Object.create(Map.prototype), set = {};
Object.setPrototypeOf(set, Set.prototype);
Object.setPrototypeOf(back, Object.prototype);
const instances = [
  [ 'object', {}, '' ], [ 'alone', Object.create(null), '' ], [ 'point', new Point(1), '' ], [ 'below an object', Object.create({}), '' ], [ 'nothing', null, '' ], [ 'unset', undefined, '' ],
  [ 'number', 1, '' ], [ 'text', 'a', '' ], [ 'function', () => 1, '' ], [ 'map', new Map(), 'Map' ], [ 'names', new Names(), 'Map' ], [ 'named map', Object.assign(new Map(), { a: 1 }), 'Map' ],
  [ 'moved', moved, 'Map' ], [ 'far', Object.create(Object.create(Map.prototype)), 'Map' ], [ 'literal', { __proto__: Map.prototype }, 'Map' ], [ 'prototype', Map.prototype, '' ], [ 'back', back, '' ],
  [ 'set', set, 'Set' ], [ 'list', [], 'Array' ], [ 'below a list', Object.create([]), 'Array' ], [ 'own list', new List(), 'Array' ], [ 'date', new Date(0), 'Date' ], [ 'below a date', Object.create(new Date(0)), 'Date' ],
  [ 'pattern', /a/, 'RegExp' ], [ 'promise', Promise.resolve(1), 'Promise' ], [ 'many', many(3000), '' ]
];
for (const [ name, x, of ] of instances) for (const k in kinds) check(`${name} instanceof ${k}`, kinds[k](unknown(x)), k === of);

console.log('fine');
