// x instanceof Map and the like, for whatever has its prototype changed or not
const is = (what, got, want) => { if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`); };
const kept = process.argv.length > 0;
const isMap = x => x instanceof Map, isSet = x => x instanceof Set, isArray = x => x instanceof Array, isDate = x => x instanceof Date,
  isRegExp = x => x instanceof RegExp, isPromise = x => x instanceof Promise, isFunction = x => x instanceof Function, isBytes = x => x instanceof Uint8Array,
  isWeakMap = x => x instanceof WeakMap, isObject = x => x instanceof Object;
const tests = { isMap, isSet, isArray, isDate, isRegExp, isPromise, isFunction, isBytes, isWeakMap, isObject };
const all = (what, x, yes) => {
  const found = [];
  // more than once, for what is learned on the way
  for (let i = 0; i < 3; i++) for (const name in tests) {
    const got = tests[name](x);
    if (i === 0) { if (got) found.push(name.slice(2)); } else is(`${what}, ${name} again`, got, found.includes(name.slice(2)));
  }
  is(what, found.join(' '), yes);
};
const made = f => kept ? f() : null;

for (const x of [ undefined, null, true, false, 0, -1.5, NaN, Infinity, '', 'text', 'ü€', 10n, Symbol('s') ]) all(String(x), made(() => x), '');
all('an object', made(() => ({ a: 1 })), 'Object');
all('one without a prototype', made(() => Object.create(null)), '');
all('one below that', made(() => Object.create(Object.create(null))), '');
all('an array', made(() => [ 1 ]), 'Array Object');
all('an array with a name', made(() => Object.assign([ 1 ], { a: 1 })), 'Array Object');
all('a frozen array', made(() => Object.freeze([ 1 ])), 'Array Object');
all('a function', made(() => () => 1), 'Function Object');
all('a function with a name', made(() => Object.assign(() => 1, { a: 1 })), 'Function Object');
all('a map', made(() => new Map()), 'Map Object');
all('a set', made(() => new Set([ 1 ])), 'Set Object');
all('a date', made(() => new Date(0)), 'Date Object');
all('an expression', made(() => /x/), 'RegExp Object');
all('a promise', made(() => Promise.resolve(1)), 'Promise Object');
all('bytes', made(() => new Uint8Array(2)), 'Bytes Object');
all('a weak map', made(() => new WeakMap()), 'WeakMap Object');
all('Map', Map, 'Function Object');
all('Map.prototype', Map.prototype, 'Object');
all('Array.prototype', Array.prototype, 'Object');
all('Object.prototype', Object.prototype, '');
all('Function.prototype', Function.prototype, 'Object');

all('below Map.prototype', Object.create(Map.prototype), 'Map Object');
all('further below', Object.create(Object.create(Object.create(Map.prototype))), 'Map Object');
all('below an array', Object.create([ 1 ]), 'Array Object');
all('below a function', Object.create(Object.create(() => 1)), 'Function Object');
all('below a map', Object.create(new Map()), 'Map Object');
all('below a set with another prototype', Object.create(Object.setPrototypeOf(new Set(), Date.prototype)), 'Date Object');

class M extends Map {}
class L extends Array {}
class K extends M {}
all('of a class of maps', new M(), 'Map Object');
all('of one below', new K(), 'Map Object');
all('of a class of arrays', new L(), 'Array Object');
class P { constructor() { this.a = 1; } }
class Q extends P {}
all('of a class', new P(), 'Object');
all('of a class below', new Q(), 'Object');

// other prototypes
all('a map no more', Object.setPrototypeOf(new Map(), null), '');
all('a map as a set', Object.setPrototypeOf(new Map(), Set.prototype), 'Set Object');
all('an array as a map', Object.setPrototypeOf([ 1, 2 ], Map.prototype), 'Map Object');
all('an array without', Object.setPrototypeOf([ 1, 2 ], null), '');
all('an object as an array', Object.setPrototypeOf({}, Array.prototype), 'Array Object');
all('a function as a date', Object.setPrototypeOf(() => 1, Date.prototype), 'Date Object');
all('a map again', new Map(), 'Map Object');
all('a set again', new Set(), 'Set Object');
Object.setPrototypeOf(P.prototype, Map.prototype);
all('of a class put below maps', new Q(), 'Map Object');
Object.setPrototypeOf(P.prototype, () => 1);
all('of a class put below a function', new Q(), 'Function Object');
Object.setPrototypeOf(P.prototype, null);
all('of a class put below nothing', new Q(), '');

// for all arrays and sets at once
const above = Object.getPrototypeOf(Array.prototype);
Object.setPrototypeOf(Array.prototype, Map.prototype);
all('an array while arrays are maps', made(() => [ 1 ]), 'Map Array Object');
Object.setPrototypeOf(Array.prototype, null);
all('an array while arrays are no objects', made(() => [ 1 ]), 'Array');
Object.setPrototypeOf(Array.prototype, above);
all('an array in the end', made(() => [ 1 ]), 'Array Object');
Object.setPrototypeOf(Set.prototype, Map.prototype);
all('a set while sets are maps', made(() => new Set()), 'Map Set Object');
Object.setPrototypeOf(Set.prototype, Object.prototype);
all('a set in the end', made(() => new Set()), 'Set Object');

if (typeof Proxy === 'function') {
  let asked = 0;
  all('a proxy', new Proxy({}, {}), 'Object');
  all('a proxy of a map', new Proxy(new Map(), {}), 'Map Object');
  all('a proxy that says so', new Proxy({}, { getPrototypeOf() { asked++; return Set.prototype; } }), 'Set Object');
  is('asked', asked, 30);
  all('below a proxy that says so', Object.create(new Proxy({}, { getPrototypeOf() { return Set.prototype; } })), 'Set Object');
}
