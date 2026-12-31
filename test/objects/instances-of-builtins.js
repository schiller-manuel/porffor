// instanceof with the constructors of the language, for every kind of value and after a new prototype
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
class List extends Array {} class Own {} class Deep extends Own {} class Later extends Promise {} class Wrong extends TypeError {}
const is = v => Object.entries({
  Array: v instanceof Array, Map: v instanceof Map, Set: v instanceof Set, Promise: v instanceof Promise, Date: v instanceof Date, RegExp: v instanceof RegExp, Function: v instanceof Function,
  String: v instanceof String, Number: v instanceof Number, Uint8Array: v instanceof Uint8Array, ArrayBuffer: v instanceof ArrayBuffer, WeakMap: v instanceof WeakMap, Object: v instanceof Object,
  Error: v instanceof Error, TypeError: v instanceof TypeError, Own: v instanceof Own
}).filter(x => x[1]).map(x => x[0]).join(' ');
const things = [
  [ {}, 'Object' ], [ null, '' ], [ undefined, '' ], [ 1, '' ], [ 'text', '' ], [ 1n, '' ], [ Symbol('s'), '' ], [ [], 'Array Object' ], [ new List(), 'Array Object' ], [ new Own(), 'Object Own' ], [ new Deep(), 'Object Own' ],
  [ new Map(), 'Map Object' ], [ new Set(), 'Set Object' ], [ new WeakMap(), 'WeakMap Object' ], [ Promise.resolve(), 'Promise Object' ], [ Later.resolve(), 'Promise Object' ], [ new Date(), 'Date Object' ], [ /x/, 'RegExp Object' ],
  [ new Error('a'), 'Object Error' ], [ new Wrong('b'), 'Object Error TypeError' ], [ () => 1, 'Function Object' ], [ Own, 'Function Object' ],
  [ Object.create(null), '' ], [ Object.create([]), 'Array Object' ], [ Object.create(Promise.prototype), 'Promise Object' ], [ Object.create(Object.create(Map.prototype)), 'Map Object' ],
  [ new Proxy([], {}), 'Array Object' ], [ new Proxy({}, { getPrototypeOf() { return Date.prototype; } }), 'Date Object' ],
  [ new String('s'), 'String Object' ], [ new Number(1), 'Number Object' ], [ new Uint8Array(1), 'Uint8Array Object' ], [ new ArrayBuffer(1), 'ArrayBuffer Object' ]
];
for (let r = 0; r < 3; r++) things.forEach(([ thing, want ], i) => check(is(thing), want, 'number ' + i));
const changing = { a: 1 };
for (const [ proto, want ] of [ [ Map.prototype, 'Map Object' ], [ null, '' ], [ Own.prototype, 'Object Own' ], [ Object.prototype, 'Object' ], [ new Date(), 'Date Object' ] ]) {
  Object.setPrototypeOf(changing, proto);
  check(is(changing), want, 'after a new prototype');
}
