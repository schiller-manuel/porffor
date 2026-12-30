// accessors without a getter, or one that is gone, and accessors defined under names only known at runtime
const said = [], K = process.argv[5] ?? 'x', T = process.argv[5] ?? 'toString', none = process.argv.length > 99 ? () => 1 : undefined;
const say = (...a) => { said.push(a.map(String).join(' ')); };
// names that are further up as well
{ const o = { get toString() { return 5; } }; say(typeof o.toString); Object.defineProperty(o, 'toString', { get: undefined }); say(typeof o.toString); }
{ const o = { get toString() { return 5; } }; say(typeof o.toString); Object.defineProperty(o, T, { get: none }); say(typeof o.toString); }
{ const o = {}; Object.defineProperty(o, 'toString', { set(v) { say('set', v); }, configurable: true }); say(typeof o.toString); o.toString = 1; Object.defineProperty(o, 'toString', { get: () => 9 }); say(typeof o.toString); }
{ const o = {}; Object.defineProperty(o, T, { get: undefined, configurable: true }); say(typeof o.toString); Object.defineProperty(o, 'toString', { value: 4 }); say(typeof o.toString); }
// setters found by name, replaced by one that isn't
{ const o = { set x(v) { say('first', v); } }; o.x = 1; Object.defineProperty(o, K, { set(v) { say('second', v); } }); o.x = 2; }
{ class A { set x(v) { say('first', v); } } const a = new A(); a.x = 1; Object.defineProperty(A.prototype, K, { set(v) { say('second', v); } }); a.x = 2; say(Object.keys(a).length); }
{ class A { get x() { return 'one'; } } const a = new A(); say(a.x); Object.defineProperty(A.prototype, K, { get() { return 2; } }); say(a.x + 1); }
{ class A { x = 1.5; } const a = new A(), b = new A(); Object.defineProperty(a, K, { get() { return 'got'; } }); say(a.x, b.x); }
{ const o = { x: 1 }; Object.defineProperty(o, K, { get() { return 'got'; } }); say(o.x); try { 'use strict'; o.x = 3; } catch (e) { say(e.name); } say(o.x); }
// what the descriptors tell then
{ const o = { get x() { return 5; } }; Object.defineProperty(o, 'x', { get: undefined }); const d = Object.getOwnPropertyDescriptor(o, 'x'); say(Object.keys(d).join(), 'value' in d, d.value, d.get, d.set, d.writable); }
{ const o = { get x() { return 5; } }; Object.defineProperty(o, K, { get: none }); const d = Object.getOwnPropertyDescriptor(o, 'x'); say(Object.keys(d).join(), 'value' in d, d.value, d.get, d.set, d.writable); }
{ const o = { get x() { return 5; }, y: 1 }; Object.defineProperty(o, 'x', { get: undefined, enumerable: true }); say(JSON.stringify(o), Object.values(o).join('-'), Object.entries({ ...o }).join('|')); for (const k in o) say(k, o[k]); }
{ class A { static get x() { return 'a'; } static get y() { return 'b'; } } say(A.x); Object.defineProperties(A, { x: { get: undefined }, y: { get: none } }); say(A.x, typeof A.y); }
{ const o = { get x() { return 5; } }; Object.defineProperty(o, K, { get: undefined }); say(o.x, typeof o.x); }
{ const o = { get x() { return 5; } }; Object.defineProperty(o, K, { get: none }); say(o.x, typeof o.x); }
{ const o = {}; Object.defineProperty(o, K, { get() { return 6; }, configurable: true }); say(o.x); Object.defineProperty(o, 'x', { get: undefined }); say(o.x, typeof o.x); }
{ const o = { set x(v) { say(v); } }; say(o.x); Object.defineProperty(o, K, { get() { return 8; } }); say(o.x, typeof o.x); o.x = 3; }
{ class A { get x() { return 'a'; } } const a = new A(); say(a.x); Object.defineProperty(A.prototype, K, { get: undefined }); say(a.x, typeof a.x); }
{ class A { static get x() { return 'a'; } } say(A.x); Object.defineProperties(A, { x: { get: undefined } }); say(A.x, typeof A.x); }
{ const o = { get x() { return 5; } }; const f = () => o.x; say(f()); Object.defineProperty(o, 'x', { get: none }); say(f(), typeof f()); }
{ const o = {}; Object.defineProperty(o, 'x', { set(v) {}, configurable: true }); const f = () => typeof o.x; say(f()); if (K === 'x') Object.defineProperty(o, 'x', { get: () => 'now' }); say(f()); }

const want = [
  'number',
  'undefined',
  'number',
  'undefined',
  'undefined',
  'set 1',
  'number',
  'undefined',
  'number',
  'first 1',
  'second 2',
  'first 1',
  'second 2',
  '0',
  'one',
  '3',
  'got 1.5',
  'got',
  'got',
  'get,set,enumerable,configurable false undefined undefined undefined undefined',
  'get,set,enumerable,configurable false undefined undefined undefined undefined',
  '{"y":1} -1 x,|y,1',
  'x undefined',
  'y 1',
  'a',
  'undefined undefined',
  'undefined undefined',
  'undefined undefined',
  '6',
  'undefined undefined',
  'undefined',
  '8 number',
  '3',
  'a',
  'undefined undefined',
  'a',
  'undefined undefined',
  '5',
  'undefined undefined',
  'undefined',
  'string'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
