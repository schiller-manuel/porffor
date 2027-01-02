// x instanceof F is decided at the site if F made x, everything else has to give the same answer as ever
const check = (name, got, want) => {
  if (String(got) !== String(want)) throw new Error(`${name}: got ${got}, want ${want}`);
};
const result = fn => {
  try { return String(fn()); } catch (e) { return e.constructor.name; }
};

function A(x) { this.x = x; }
function B(x) { A.call(this, x); }
B.prototype = Object.create(A.prototype);
class C { constructor() { this.y = 1; } }
class D extends C {}
const isA = x => x instanceof A, isB = x => x instanceof B, isC = x => x instanceof C, isD = x => x instanceof D;
const isObject = x => x instanceof Object, isFunction = x => x instanceof Function, isArray = x => x instanceof Array;
const is = (x, F) => x instanceof F;

// each value with the ones it is an instance of
const values = [
  [ new A(1), 'A Object' ], [ new B(2), 'A B Object' ], [ new C(), 'C Object' ], [ new D(), 'C D Object' ],
  [ {}, 'Object' ], [ Object.create(null), '' ], [ null, '' ], [ undefined, '' ], [ 5, '' ], [ 0, '' ], [ NaN, '' ], [ true, '' ],
  [ 'x', '' ], [ 'ü€', '' ], [ 10n, '' ], [ Symbol('s'), '' ], [ [], 'Object Array' ], [ A, 'Object Function' ], [ /x/, 'Object' ],
  [ new Map(), 'Object Map' ], [ new Date(0), 'Object' ], [ A.prototype, 'Object' ], [ B.prototype, 'A Object' ]
];
const sites = { A: isA, B: isB, C: isC, D: isD, Object: isObject, Function: isFunction, Array: isArray };
const all = { A, B, C, D, Object, Function, Array, Map };
for (let round = 0; round < 3; round++) values.forEach(([ value, names ], i) => {
  const list = names.split(' ');
  for (const name in sites) check(`${name} ${i}`, sites[name](value), list.includes(name));
  // one site for all of them
  for (const name in all) check(`any ${name} ${i}`, is(value, all[name]), list.includes(name));
});

// deep in branches
const deep = (x, F, a = 1, b = 2, c = 3, d = 4, e = 5) => {
  let out = 0;
  if (a) { if (b) { if (c) { if (d) { if (e) { if (x instanceof F) out = 1; else out = 2; } } } } }
  return out;
};
for (let round = 0; round < 3; round++) {
  check('deep', [ deep(new A(), A), deep(new B(), A), deep(new C(), A), deep(1, A), deep(null, A) ], '1,1,2,2,2');
  check('deep, no function', result(() => deep(1, {})), 'TypeError');
}

// another object as F.prototype
const old = new A(3), b = new B(1);
const both = x => `${isA(x)} ${is(x, A)}`;
A.prototype = { fresh: true };
check('old one', both(old), 'false false');
check('new one', both(new A(4)), 'true true');
check('inherits from the old one', both(b), 'false false');
for (const prototype of [ 5, 'text', undefined, null, Symbol('p') ]) {
  A.prototype = prototype;
  const name = String(prototype) + ' as the prototype';
  check(name, result(() => isA(old)), 'TypeError');
  check(name + ', plain object', result(() => isA({})), 'TypeError');
  check(name + ', no prototype', result(() => isA(Object.create(null))), 'TypeError');
  check(name + ', primitive', result(() => isA(5)), 'false');
  check(name + ', null', result(() => isA(null)), 'false');
  check(name + ', new', Object.getPrototypeOf(new A(1)) === Object.prototype, true);
}
A.prototype = Object.prototype;
check('Object.prototype', [ isA({}), isA([]), isA(Object.create(null)), isA(Object.prototype) ], 'true,true,false,false');
A.prototype = Array.prototype;
check('Array.prototype', [ isA({}), isA([]), isA(Object.create([])) ], 'false,true,true');
A.prototype = isB;
check('a function', [ isA({}), isA(Object.create(isB)), isA(new A(1)) ], 'false,true,true');

// F that can't be constructed or is no function
const values2 = { object: {}, undefined, null: null, number: 1, string: 'F', array: [] };
for (const name in values2) {
  check(`instanceof ${name}`, result(() => is({}, values2[name])), 'TypeError');
  check(`primitive instanceof ${name}`, result(() => is(1, values2[name])), 'TypeError');
}
const arrow = () => 1, method = { m() {} }.m;
for (const F of [ arrow, method ]) {
  check('no prototype', result(() => is({}, F)), 'TypeError');
  check('no prototype, null object', result(() => is(Object.create(null), F)), 'TypeError');
  check('no prototype, primitive', result(() => is(1, F)), 'false');
}

// the object gets another prototype
const moved = new C();
const where = () => [ isC(moved), isD(moved), isObject(moved), is(moved, C), is(moved, D) ].map(Number).join('');
check('made by C', where(), '10110');
Object.setPrototypeOf(moved, D.prototype);
check('moved to D', where(), '11111');
Object.setPrototypeOf(moved, null);
check('no prototype', where(), '00000');
Object.setPrototypeOf(moved, []);
check('an array', where() + isArray(moved), '00100true');
Object.setPrototypeOf(moved, new Map());
check('a Map', where() + is(moved, Map), '00100true');
Object.setPrototypeOf(moved, isA);
check('a function', where() + isFunction(moved), '00100true');
Object.setPrototypeOf(moved, new Proxy(C.prototype, {}));
check('a proxy', where(), '00100');
let asked = 0;
Object.setPrototypeOf(moved, new Proxy({}, { getPrototypeOf() { asked++; return C.prototype; } }));
check('a proxy that answers', where() + asked, '101105');
check('proxies', [ is(new Proxy(new C(), {}), C), is(new Proxy({}, {}), C) ], 'true,false');

// functions with many own properties: the values move, then they keep their keys themselves
function Big() {}
const big = new Big(), isBig = x => x instanceof Big;
for (const count of [ 0, 5, 40, 1100 ]) {
  for (let i = 0; i < count; i++) Big['k' + i] = i;
  check('many properties', [ isBig(big), isBig(new Big()), isBig({}) ], 'true,true,false');
}
for (let i = 0; i < 1100; i++) delete Big['k' + i];
check('properties deleted', [ isBig(big), isBig(new Big()), isBig({}) ], 'true,true,false');
Big.prototype = {};
check('replaced after that', [ isBig(big), isBig(new Big()), isBig({}) ], 'false,true,false');

// many functions at one site
const made = [];
for (let i = 0; i < 20; i++) made.push(i % 2 ? function () {} : class {});
let count = 0;
for (let round = 0; round < 3; round++) for (const F of made) for (const G of made) if (is(new F(), G)) count++;
check('each only its own', count, 60);
