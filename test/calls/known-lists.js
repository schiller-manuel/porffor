// lists whose length or values are known where a call spreads them
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const all = (...a) => a.length + ': ' + a.map(x => Object.is(x, -0) ? '-0' : typeof x === 'string' ? `"${x}"` : String(x)).join(' ');
const three = (a, b, c) => `${a} ${b} ${c}`;
function count() { return arguments.length + ' ' + arguments[0]; }

test('a literal', '3: 1 2.5 "x",1 y undefined,0 1 null,2 1,0 undefined', () => [ all(...[ n, 2.5, 'x' ]), three(...[ n, 'y' ]), three(0, ...[ n, null, 7 ]), count(...[ n, 3 ]), count(...[]) ]);
test('holes', '3: 1 undefined 3,1 undefined 3,2 undefined,undefined undefined undefined', () => { const l = [ n, , 3 ]; return [ all(...l), three(...l), count(...[ , n ]), three(...[ , , ]) ]; });
test('kept in a variable', '1 2 3 4 0; 0 2 3 4 1; 0 10 3 4 2; ', () => { const l = [ n, 2, 3 ]; let r = ''; for (let i = 0; i < 3; i++) { r += three(...l) + ' ' + count(i, ...l) + '; '; l[i] = i * 10; } return r; });
test('grown and cut', '2: 1 2,3: 1 2 3,1: 1,0: ', () => { const l = [ n, 2 ], r = [ all(...l) ]; l.push(3); r.push(all(...l)); l.length = 1; r.push(all(...l)); l.pop(); r.push(all(...l)); return r; });
test('of either length', '2: 1 21: "a"', () => { const f = k => all(...(k ? [ n, 2 ] : [ 'a' ])); return f(n) + f(0); });
test('no list', 'TypeError', () => { const l = n > 5 ? [ 1 ] : null; return three.apply(null, l) + all.apply(null, undefined) + three(...l); });
test('text and sets', '2: "a" "1",x y z,2: 1 2,1 1,2', () => [ all(...'a' + n), three(...'xyz'), all(...new Set([ n, 2 ])), count(...new Map([ [ n, 2 ] ])) ]);
test('zeros', '2: -0 0,2: -0 0,false,true,-Infinity,-Infinity', () => { const z = n * -0, l = [ z, 0 ]; return [ all(...l), all.apply(null, l), Object.is(...l), Object.is(...[ z, z ]), 1 / Math.max(...[ z, -0 ]), 1 / Math.min(...[ 0, z ]) ]; });

const kinds = (x, y, ...r) => { let q = ''; for (let i = 0; i < r.length; i++) q += typeof r[i] + ' '; return q + all(x, y, r[0]); };
test('literals before it', 'undefined number 3: 7 null undefined,number string 3: 7 null 1,3: 7 null undefined', () => [ kinds(7, null, ...[ , n ]), kinds(7, null, ...[ n, 'x' ]), kinds(7, null) ]);
test('values of several kinds', '5: -0 -0 0 NaN 0', () => { const l = [ n > 0, -0, n ], m = [ n > 5, -0, -n ]; return all(Math.min(...l), Math.min.apply(null, l), Math.max(...m), Math.min(...[ 'x', n ]), Math.max(...[ null, -n ])); });

const pick = k => k ? Math.max : (...a) => a.length;
test('one of two functions', '5,3,5,3,9,4', () => { const l = [ 1, 5, 3 ].map(x => x * n); return [ pick(n)(...l), pick(0)(...l), pick(n).apply(null, l), pick(0).apply(null, l), pick(n)(9, ...l), pick(0)(9, ...l) ]; });
test('push', '4,6,13,13,15|15: 0 1 undefined 3 1 "x" 4 0 1 undefined 3 1 "x" "y" "z"', () => {
  const a = [ 0 ], holes = [ n, , 3 ], r = [ a.push(...holes), a.push(...[ n, 'x' ]), a.push(4, ...a), a.push(...[]), a.push(...'yz') ];
  return r + '|' + all(...a);
});
test('unshift', '3,7,7|7: "a" 1 2 0 1 2 0', () => { const a = [ 0 ], r = [ a.unshift(...[ n, 2 ]), a.unshift('a', ...a), a.unshift(...[]) ]; return r + '|' + all(...a); });
test('push arguments', '8,10,5: "a" 1 2 1 2', () => { const a = [ 'a' ]; const f = function () { return a.push(...arguments) + a.push.apply(a, arguments); }; return [ f(n, 2), f(), all(...a) ]; });
test('built-ins', '2,NaN,-Infinity,AB,0,1,2,7,2,4,2021,3', () => {
  const l = [ n, 2 ], texts = [ 'b', 'a' + n ];
  return [ Math.max(...l), Math.min(...texts), Math.max(...[]), String.fromCharCode(...[ 64 + n, 66 ]), [ 0 ].concat(...[ [ n ], 2 ]), Math.max.call(...[ null, n, 7 ]), new Array(...l).length, new Array(...[ 4 ]).length, new Date(...[ 2020 + n, 3 ]).getFullYear(), Object.assign({}, ...[ { a: n }, { a: 3 } ]).a ];
});
test('built-ins without a list', '1,2,1,2', () => { const l = JSON.parse(`[${n},2]`), { slice } = Array.prototype; return [ slice.apply(l), slice.apply(l, null) ]; });

class Base { constructor(kind, ...r) { this.kind = kind; this.n = r.length; this.last = r[r.length - 1]; } }
class A extends Base { constructor(...a) { super(...a); } }
class B extends A { constructor(...a) { super('b', ...a); } }
class C extends B {}
class D extends Base { constructor(a, ...r) { super(...r, a); } }
class E extends Error { constructor(...a) { super(...a); this.n = a.length; } }
const show = x => `${x.kind} ${x.n} ${x.last}`;
test('constructors', 'k 2 2,k 2 2,b 3 2,b 3 2,1 2 k,b 0 undefined,undefined 0 undefined', () => { const l = [ 'k', n, 2 ]; return [ new Base(...l), new A(...l), new B(...l), new C(...l), new D(...l), new B(), new A(...[]) ].map(show); });
test('errors', 'text1,2,2,other,,false,Error: other', () => { const e = new E('text' + n, { cause: n + 1 }), f = new E(...[ 'other' ]); return [ e.message, e.cause, e.n, f.message, f.cause, 'cause' in f, String(f) ]; });
test('one of two classes', '1 0 undefined,b 2 3,undefined 0 undefined', () => { const f = (K, ...a) => show(new K(...a)); return [ f(n ? A : B, 1), f(n ? B : A, 2, 3), f(Base) ]; });

const callIt = (f, ...a) => f(...a), applyIt = function (f) { return f.apply(this, arguments); }, twice = (...a) => callIt(all, ...a, ...a);
test('handed on', '1 2 undefined,0: ,1: 1,2,1,4: 1 "x" 1 "x"', () => [ callIt(three, n, 2), callIt(all), callIt(callIt, all, n), applyIt(function () { return arguments.length; }, 5), applyIt((f, a) => a, n), twice(n, 'x') ]);
test('arguments next to a rest parameter', '2: 1 "x"r,3: 1 1 "x"r,2: 1 2r,2: 1 3r', () => {
  const f = function (...r) { r.length = 1; r[0] = 'r'; return all(...arguments) + r; }, g = function* () { yield n; yield 'x'; };
  return [ f(...g()), f(n, ...g()), f.apply(null, [ n, 2 ]), f(...[ n, 3 ]) ];
});
test('kept lists', '1,2|x,2|1,2,y', () => { const f = (...a) => a, l = [ n, 2 ], x = f(...l), y = f.apply(null, l); x[0] = 'x'; y.push('y'); return [ l, x, y ].join('|'); });
test('objects in it', '2,2,6,1,3', () => { const f = (...o) => { for (const x of o) x.v++; return o.length; }, a = { v: n }, b = { v: 5, w: 1 }; return [ f(...[ a, b ]), a.v, b.v, f.apply(null, [ a ]), a.v ]; });

const seen = [], valued = v => ({ valueOf() { seen.push(v); return v; } });
test('objects given to Math', '9 -4 ABC 9 5;9,5,-4,1,66,9,1,5', () => {
  const l = [ valued(n * 9), 3, valued(5) ], m = [ 7, valued(-4), valued(n) ];
  return [ Math.max(...l), Math.min.apply(null, m), String.fromCharCode(65, ...[ valued(66), 67 * n ]), Math.max.apply(null, [ valued(9), valued(n) ]), Math.min(...[ valued(5) ]) ].join(' ') + ';' + seen;
});
test('values of other kinds before it', '1 0 0,0 9 9,9 9 3,NaN NaN', () => {
  const codes = s => [ ...s ].map(x => x.charCodeAt()).join(' '), sets = [ new Set([ valued(n) ]), new Set([ '3', n > 0 ]), new Set([ {} ]) ];
  return [ codes(String.fromCharCode(n > 0, ...Object.entries({ a: n, b: 2 }))), [ Math.min(null, ...sets[0]), Math.max(9 * n, ...sets[0]), Math.max(valued(9), ...sets[1]) ].join(' '), [ Math.max('9', ...sets[0]), Math.max(valued(9), ...sets[0]), Math.max(n < 0, ...sets[1]) ].join(' '), [ Math.max(9 * n, ...sets[2]), Math.min(n, ...Object.entries({ a: n })) ].join(' ') ];
});
test('zeros before it', '-Infinity -Infinity -Infinity Infinity -Infinity', () => {
  const s = new Set([ n, 0 ]), z = -0 * n, or = n > 0 ? -0 : 4;
  return [ Math.min(z, ...s), Math.min(or, ...s), Math.min(or, z, ...s), Math.max(z, or, ...new Set([ -n, 0 ])), Math.max(or, ...new Set([ -n ]), z) ].map(x => 1 / x).join(' ');
});
test('objects that change the list', '9 3 1,2 2', () => {
  const l = [ { valueOf() { l.length = 1; return n; } }, 9 ], m = [ n, { valueOf() { m[2] = 50; m.push(60); return 2; } }, 3 ], r = [ Math.max(...l), Math.max(...m) ];
  const k = [ { valueOf() { k.pop(); return 2; } }, 2 * n ];
  return [ ...r, [ l.length, k.length ], Math.min.apply(null, k) ].join(' ');
});
test('objects in arguments', '77 1 6,3 1 3,NaN NaN 1', () => {
  const f = function () { return Math.max(...arguments) + ' ' + Math.min.apply(null, arguments) + ' ' + String.fromCharCode(...arguments).length; }, o = { valueOf: () => 77 * n };
  return [ f(n, 2, 3, 4, 5, o), f(n, '2', 3), f({}) ];
});
test('objects in a rest parameter', '77 2,3 1', () => { const f = (...a) => Math.max(...a) + ' ' + Math.min(n * 2, ...a), o = { valueOf: () => 77 * n }; return [ f(2, 3, o), f(n, '3') ]; });

process.exit(failed ? 1 : 0);
