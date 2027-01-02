// one call site, methods on all kinds of receivers
'use strict';
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const throws = (fn, what) => {
  try { fn(); } catch (e) {
    if (e instanceof TypeError) return;
    throw new Error(what + ': threw ' + e);
  }
  throw new Error(what + ': did not throw');
};

// six methods of one name, some with other parameter counts, on objects of several shapes
class A { constructor() { this.v = 1; } kind(a, b) { return 'A' + this.v + a + b; } }
class B { constructor() { this.w = 0; this.v = 2; } kind(a) { return 'B' + this.v + a; } }
class C { constructor() { this.v = 3; this.w = 0; } kind() { return 'C' + this.v + arguments.length; } }
class D extends A { constructor() { super(); this.u = 0; } kind(a, b) { return 'D' + super.kind(a, b); } }
class E extends B { constructor() { super(); this.v = 5; } }
class F { constructor() { this.t = 0; this.v = 6; } kind(...rest) { return 'F' + this.v + rest.length; } }
class G { constructor() { this.s = 0; this.v = 7; } }
G.prototype.kind = (a, b) => 'G' + a + b;
const own = { v: 8, kind(a, b) { return 'own' + this.v + a + b; } };

const early = (o, a, b) => o.kind(a, b);
const late = (o, args) => o.kind(args.a, args.b);
const args = { a: 1, b: 2 };
const objects = [ new A(), new B(), new C(), new D(), new E(), new F(), new G(), own, new A(), new E() ];
const want = [ 'A112', 'B21', 'C32', 'DA112', 'B51', 'F62', 'G12', 'own812', 'A112', 'B51' ];
for (let round = 0; round < 6; round++) for (let i = 0; i < objects.length; i++) {
  const at = round % 2 ? i : objects.length - 1 - i;
  check(early(objects[at], 1, 2), want[at], 'early ' + at);
  check(late(objects[at], args), want[at], 'late ' + at);
}

// a shape shared by objects with and without the property of their own
for (const o of [ new A(), Object.assign(new A(), { kind: (a, b) => 'arrow' + a + b }), new A() ]) {
  const expected = Object.hasOwn(o, 'kind') ? 'arrow12' : 'A112';
  check(early(o, 1, 2) + late(o, args), expected + expected, 'own arrow');
}

// functions, arrays, primitives, proxies
const method = function (a, b) { return typeof this + a + b; };
const kinds = [ Object.prototype, Function.prototype, Array.prototype, String.prototype, Number.prototype, Boolean.prototype, Symbol.prototype, BigInt.prototype ];
const receivers = [ {}, () => {}, class {}, [], 'text', 5, true, Symbol('s'), 5n, new Map(), /x/, new Date(0), Object.create(null) ];
for (const r of receivers) throws(() => early(r, 1, 2), 'nothing there');
for (let i = 0; i < kinds.length; i++) kinds[i].kind = method;
for (let round = 0; round < 3; round++) for (const r of receivers.slice(0, -1)) {
  const expected = typeof r + '12';
  check(early(r, 1, 2), expected, 'early on ' + typeof r);
  check(late(r, args), expected, 'late on ' + typeof r);
}
throws(() => early(receivers.at(-1), 1, 2), 'null prototype');
Array.prototype.kind = (a, b) => 'array' + a + b;
check(early([], 1, 2) + early({}, 1, 2), 'array12object12', 'replaced for arrays');
for (let i = 0; i < kinds.length; i++) delete kinds[i].kind;
for (const r of receivers) throws(() => late(r, args), 'gone');
for (const r of [ undefined, null ]) {
  throws(() => early(r, 1, 2), 'early on ' + r);
  throws(() => late(r, args), 'late on ' + r);
}

const seen = [];
const proxied = new Proxy(new A(), { get(target, key, receiver) { seen.push(key); return Reflect.get(target, key, receiver); } });
check(early(proxied, 1, 2) + late(proxied, args), 'A112A112', 'proxy');
check(seen.join(), 'kind,v,kind,v', 'traps');
const overProxy = Object.create(proxied);
check(early(overProxy, 1, 2) + late(overProxy, args), 'A112A112', 'prototype is a proxy');
check(seen.length, 8, 'traps of the prototype');

// a nullish receiver throws before the arguments run
let ran = 0;
const count = () => ++ran;
throws(() => { const o = null; o.kind(count(), 1); }, 'null');
throws(() => { let o; o.kind(count(), 1); }, 'undefined');
check(ran, 0, 'arguments of nullish receivers');
throws(() => { const o = Object.create(null); o.kind(count(), 1); }, 'missing method');
check(ran, 1, 'arguments of missing methods');

// names builtins have methods and getters of
class List {
  constructor() { this.items = []; }
  add(x) { this.items.push(x); return this; }
  size() { return this.items.length; }
  push(x) { return this.add(x + 1).size(); }
  get(i) { return this.items[i]; }
  has(x) { return this.items.includes(x); }
  forEach(f) { for (const x of this.items) f.call(this, x); }
}
const fill = (l, x) => { l.add(x); l.add(l.zero ?? x); return l; };
const list = new List();
for (let i = 0; i < 3; i++) fill(list, i);
check(list.size() + ',' + list.push(9) + ',' + list.get(6) + ',' + list.has(10), '6,7,10,true', 'list');
const sizeOf = l => l.size();
check(sizeOf(list), 7, 'size()');
throws(() => sizeOf(new Map()), 'size of a map');
const set = fill(new Set(), 3), map = new Map([ [ 1, 2 ] ]);
check(set.size + ',' + set.has(3) + ',' + map.get(1) + ',' + map.has(2), '1,true,2,false', 'builtins');
let sum = 0;
for (const c of [ list, set, [ 1, 2 ], map ]) c.forEach(x => { sum += x; });
check(sum, 0 + 0 + 1 + 1 + 2 + 2 + 10 + 3 + 3 + 2, 'forEach');

// keys that look like a method and its number of arguments
{
  const key = [ 'kind', 2 ].join('/');
  const use = o => o['kind/2'](1, 2) + o.kind(1, 2) + o['kind/2'](3, 4);
  for (const o of [ new A(), new B(), new A(), new A() ]) {
    Object.getPrototypeOf(o)[key] = (a, b) => `<${a}${b}>`;
    for (let i = 0; i < 4; i++) check(use(o), `<12>${o.kind(1, 2)}<34>`, 'slash in a key');
  }
}

// arguments that suspend
const waits = async o => [ o.kind(await 1, 2), o.kind(1, await o.v), o.kind(await o.v, await 0) ].join();
function* yields(o) { return o.kind(yield 1, yield 2); }
const g = yields(objects[0]);
g.next();
g.next('p');
check(g.next('q').value, 'A1pq', 'yield');
const results = [];
(async () => {
  for (let round = 0; round < 3; round++) for (const o of [ objects[0], objects[1], objects[3] ]) results.push(await waits(o));
  check(results.slice(0, 3).join(' '), 'A112,A111,A110 B21,B21,B22 DA112,DA111,DA110', 'await');
  check(results.slice(6).join(), results.slice(0, 3).join(), 'await again');
  const p = { kind(a) { return 'old' + a; } }, o = Object.create(p);
  const pending = [ 0, 1, 2 ].map(async i => o.kind(await i));
  p.kind = a => 'new' + a;
  check((await Promise.all(pending)).join(), 'old0,old1,old2', 'replaced while suspended');
  check(o.kind(3), 'new3', 'after that');
})().catch(e => {
  console.log(e);
  process.exit(1);
});
