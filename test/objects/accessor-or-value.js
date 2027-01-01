// properties that are accessors at one time and hold a value at another
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const more = JSON.parse('{"yes":true,"no":false,"keys":["a","b","c","late"],"n":3}');
const kinds = list => list.map(x => typeof x).join();
// first an accessor, then a value, then one of another type
const o = {}; Object.defineProperty(o, 'x', { get() { return 1; }, configurable: true }); say(o.x + 1);
Object.defineProperty(o, 'x', { value: 5, writable: true, configurable: true }); say(o.x + 1); o.x = 'text'; say(o.x + 1); o.x = { deep: [ 1 ] }; say(o.x.deep.length, kinds([ o.x ]));
// either, only known at runtime
const make = first => { const d = first ? { get() { return this.y * 2; }, set(v) { this.y = v; }, configurable: true, enumerable: true } : { value: 'v', writable: true, configurable: true, enumerable: true }; const r = { y: 4 }; Object.defineProperty(r, 'x', d); return r; };
const p = make(more.yes), q = make(more.no); say(p.x, q.x); p.x = 9; q.x = 9; say(p.x, p.y, q.x, q.y); p.x = 'ab'; q.x = [ 'l' ]; say(p.x, p.y, q.x.length, q.y);
// on prototypes, read and written through instances
class A { constructor(n) { this.n = n; } } class B extends A { get k() { return 'k' + this.n; } } class C extends A {}
C.prototype.k = 'data'; const copy = (to, from, names) => { for (const k of names) { const d = Object.getOwnPropertyDescriptor(from, k); if (d) Object.defineProperty(to, k, d); } };
class D extends A {} copy(D.prototype, more.yes ? B.prototype : C.prototype, [ 'k', 'none' ]); class E extends A {} copy(E.prototype, more.no ? B.prototype : C.prototype, [ 'k', 'none' ]);
const d = new D(1), e = new E(2); say(d.k, e.k, d.none, e.none); e.k = 7; say(e.k, E.prototype.k, Object.keys(e).join());
try { 'use strict'; d.k = 7; } catch (x) { say(x.name); } say(d.k, Object.keys(d).join());
// a whole map of them, names known and not
class S { get size() { return this.list.length; } set size(n) { this.list.length = n; } get first() { return this.list[0]; } add(x) { this.list.push(x); return this; } constructor() { this.list = []; } }
const map = {}; for (const name of [ 'size', 'first' ]) map[name] = Object.getOwnPropertyDescriptor(S.prototype, name); map.own = { value: { of: 'map' }, writable: true, enumerable: true, configurable: true };
map.both = { get() { return this.list.join('+'); }, set(v) { this.list = [ v ]; }, configurable: true };
class T { constructor() { this.list = [ 'a', 'b', 'c' ]; } } Object.defineProperties(T.prototype, map);
const t = new T(); say(t.size, t.first, t.own.of, t.both); t.size = 2; t.both = 'z'; t.own = 5; say(t.size, t.first, t.own, t.both, T.prototype.own.of);
const named = {}; for (const k of more.keys) named[k] = k < 'c' ? { get() { return k + this.list.length; }, configurable: true } : { value: [ k ], configurable: true };
class V { constructor() { this.list = [ 1 ]; } } Object.defineProperties(V.prototype, named); const v = new V(); say(v.a, v.b, v.c.length, v.late[0], more.keys.map(k => String(v[k])).join());
class W { static s = 1; static get g() { return this.s; } } class X {} Object.defineProperties(X, Object.getOwnPropertyDescriptors({ s: 'mine', get g() { return this.s; }, [more.keys[3]]: 'l' })); say(X.s, X.g, X.late, W.g);
// not descriptors
for (const bad of [ undefined, null, 5, 'text' ]) { try { Object.defineProperty({}, 'x', bad); say('no'); } catch (x) { say(x.name); } } try { Object.defineProperties({}, { a: more.none }); say('no'); } catch (x) { say(x.name); }
try { Object.defineProperty({}, 'x', more.yes ? Object.getOwnPropertyDescriptor(S.prototype, 'none') : { value: 1 }); say('no'); } catch (x) { say(x.name); }
// back and forth
const z = { get v() { return 'got'; } }; say(z.v); Object.defineProperty(z, 'v', { value: 2.5, writable: true, configurable: true, enumerable: true }); say(z.v * 2); z.v = 'set'; say(z.v, JSON.stringify(z), Object.values(z).join(), { ...z }.v);
Object.defineProperty(z, 'v', { get() { return [ 3 ]; }, enumerable: true, configurable: true }); say(z.v.length, JSON.stringify(z), Object.values(z)[0].length, { ...z }.v[0]); z.v = 1; say(z.v.length);
class Y { get p() { return 'proto'; } } const y = new Y(), y2 = new Y(); Object.defineProperty(y, 'p', { value: 1, writable: true }); y.p = { own: true }; say(y.p.own, y2.p, String(new Y().p)); class Err extends Error { get message() { return 'dynamic ' + this.code; } } const er = new Err(); er.code = 3; say(String(er)); Object.defineProperty(er, 'message', { value: 'fixed', writable: true }); say(String(er)); er.message = 'changed'; say(String(er), er.message);

const want = [
  '2',
  '6',
  'text1',
  '1 object',
  '8 v',
  '18 9 9 4',
  'NaN ab 1 4',
  'k1 data undefined undefined',
  '7 data n,k',
  'k1 n',
  '3 a map a+b+c',
  '1 z 5 z map',
  'a1 b1 1 late a1,b1,c,late',
  'mine mine l 1',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'got',
  '5',
  'set {"v":"set"} set set',
  '1 {"v":[3]} 1 3',
  '1',
  'true proto proto',
  'Error: dynamic 3',
  'Error: fixed',
  'Error: changed changed'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
