// what a getter gives is known for each object it is asked of
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const define = Object.defineProperty;
class P { constructor(x) { this.x = x; } twice() { return this.x * 2; } }
class Q { constructor(x) { this.x = 'q' + x; } }

// how bundlers give the exports of one module to others
const access = function (key) { return this[key]; };
const bound = mod => { const to = {}; for (const k of Object.getOwnPropertyNames(mod)) define(to, k, { get: access.bind(mod, k), enumerable: true }); return to; };
const listed = all => { const to = {}; for (const k in all) define(to, k, { get: all[k], enumerable: true, configurable: true }); return to; };
const linked = m => { const to = {}; for (const k of Object.keys(m)) define(to, k, { enumerable: true, get: function () { return m[k]; } }); return to; };

test('one getter for all names', '1 q1 2 5 ,half,P', () => {
  const ns = bound({ P, Q, half: x => x / 2, five: 5, nothing: undefined });
  return [ [ new ns.P(n).x, new ns.Q(n).x, new ns.P(n).twice(), ns.five, ns.nothing ].join(' '), ns.half.name, ns.P.name ];
});
test('one for each name', '2 q1 7', () => {
  let count = 7;
  const ns = listed({ P: () => P, Q: () => Q, count: () => count });
  return [ new ns.P(n).twice(), new ns.Q(n).x, ns.count ].join(' ');
});
test('through another object', '2 q1 0.5', () => {
  const inner = { P, Q, half: x => x / 2 }, ns = linked(inner), outer = bound(ns);
  return [ new outer.P(n).twice(), new outer.Q(n).x, outer.half(n) ].join(' ');
});
test('changed later', '1 q1,q1 1,text', () => {
  const m = { a: P, b: Q, c: 1 }, ns = bound(m), all = linked(m), r = [ new ns.a(n).x + ' ' + new all.b(n).x ];
  if (n) { m.a = Q; m.b = P; m.c = 'text'; }
  return r.concat(new ns.a(n).x + ' ' + new all.b(n).x, ns.c);
});
test('changed under a name only known later', 'function string', () => {
  const m = { a: P, b: Q }, ns = bound(m), before = typeof ns.a;
  m[[ '', 'a', 'b' ][n]] = 'text';
  return before + ' ' + typeof (n === 1 ? ns.a : ns.b);
});
test('on what they are asked of', '1 text 1,2', () => {
  const base = { get v() { return this.w; } }, a = Object.create(base), b = Object.create(base), c = Object.create(base);
  a.w = n; b.w = 'text'; c.w = [ n, 2 ];
  return [ a.v, b.v, c.v.join() ].join(' ');
});
test('of classes', '3 xy 1', () => {
  class A { constructor(l) { this.l = l; } get first() { return this.l[0]; } get size() { return this.l.length; } }
  class B extends A { get first() { return super.first + 'y'; } }
  return [ new A([ 3 ]).first, new B([ 'x' ]).first, new B([ n ]).size ].join(' ');
});
test('one function for several', '1 b true', () => {
  const get = function () { return this.v; }, l = [ n, 'b', true ].map(v => define({ v }, 'w', { get }));
  return [ l[0].w, l[1].w, l[2].w ].join(' ');
});
test('with a state', '1 2 text 4', () => {
  let c = 0;
  const o = { get next() { return ++c === 3 ? 'text' : c; } };
  return [ o.next, o.next, o.next, o.next ].join(' ');
});
test('that change the object', '1 first,2 first', () => {
  class Lazy { constructor(x) { this.x = x; this.kept = null; this.made = 0; } get value() { if (this.kept === null) { this.made++; this.kept = this.x + ' first'; } return this.kept; } }
  return [ 1, 2 ].map(x => { const l = new Lazy(x); l.value; return l.made === 1 ? l.value : 'made again'; });
});
test('that throw', 'RangeError 1', () => {
  const o = { get bad() { throw new RangeError('no'); }, get good() { return n; } };
  let r;
  try { r = o.bad; } catch (e) { r = e.constructor.name; }
  return r + ' ' + o.good;
});
test('that ask themselves', '3 1', () => {
  class Node { constructor(up) { this.up = up; } get depth() { return this.up ? this.up.depth + 1 : 1; } get root() { return this.up ? this.up.root : this; } }
  const top = new Node(null), x = new Node(new Node(top));
  return x.depth + ' ' + x.root.depth;
});
test('defined again', '1 text', () => {
  const o = {}, r = [];
  define(o, 'v', { get: () => n, configurable: true });
  r.push(o.v);
  if (n) define(o, 'v', { get: () => 'text', configurable: true });
  return r.concat(o.v).join(' ');
});
test('replaced by a value', '1 2', () => {
  const o = {};
  define(o, 'v', { get: () => n, configurable: true });
  const r = [ o.v ];
  define(o, 'v', { value: 2 });
  return r.concat(o.v).join(' ');
});
test('of one of several objects', '1 b q1', () => {
  const l = [ { get v() { return n; } }, { get v() { return 'b'; } }, { v: new Q(n) } ];
  let r = [];
  for (let k = 0; k < 3; k++) { const { v } = l[k]; r.push(typeof v === 'object' ? v.x : v); }
  return r.join(' ');
});
test('with another receiver', '5 text', () => {
  const o = { v: n, get w() { return this.v; } };
  return [ Reflect.get(o, 'w', { v: 5 }), Reflect.get(o, 'w', { v: 'text' }) ].join(' ');
});
test('handed on', '1 1 1', () => {
  const ns = bound({ a: n, P });
  const { a, P: C } = ns, copy = { ...ns };
  return [ a, new C(n).x, copy.a ].join(' ');
});
test('arguments', '0 undefined', () => {
  const o = { get count() { return arguments.length; } };
  define(o, 'first', { get: function (x) { return x; } });
  return o.count + ' ' + o.first;
});
process.exit(failed ? 1 : 0);
