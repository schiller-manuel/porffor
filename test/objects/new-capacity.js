// objects of a constructor start with the room earlier ones needed
function check(name, actual, expected) {
  if (actual !== expected) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
const show = o => Object.keys(o).map(k => k + '=' + String(o[k])).join();

class A { constructor(x) { this.a = x; } }
class B extends A { constructor(x) { super(x); this.b = x; this.c = x; } }
class C extends B { constructor(x) { super(x); this.d = x; this.e = x; this.f = x; this.g = x; this.h = [ x ]; this.i = 'i' + x; } }
const kept = [];
for (let i = 0; i < 2000; i++) {
  const c = new C(i);
  if (i % 7 === 0) kept.push(c);
  check('inherit', show(new B(i)), 'a=' + i + ',b=' + i + ',c=' + i);
  check('inherit more', show(c), 'a=' + i + ',b=' + i + ',c=' + i + ',d=' + i + ',e=' + i + ',f=' + i + ',g=' + i + ',h=' + i + ',i=i' + i);
}
for (let i = 0; i < kept.length; i++) check('kept', kept[i].h[0] + kept[i].i, i * 7 + 'i' + i * 7);

// each object with its own count, up to a dictionary, and garbage in the unused room
function Bag(n) { for (let i = 0; i < n; i++) this['k' + i] = i % 3 === 0 ? { i } : i; }
const bags = [];
for (let round = 0; round < 60; round++) for (let n = 0; n < 80; n += 1 + (round & 3)) bags.push(new Bag(n));
let at = 0;
for (let round = 0; round < 60; round++) for (let n = 0; n < 80; n += 1 + (round & 3)) {
  const bag = bags[at++];
  check('bag', Object.keys(bag).length, n);
  if (n > 0) check('bag first', bag.k0.i, 0);
  if (n > 1) check('bag last', typeof bag['k' + (n - 1)] === 'object' ? bag['k' + (n - 1)].i : bag['k' + (n - 1)], n - 1);
}

// many constructors made at run time, the same ones coming back
const made = [];
for (let i = 0; i < 200; i++) made.push(function (x) { this.init(x); });
for (let i = 0; i < 200; i++) made[i].prototype.init = function (x) { for (let j = 0; j <= i % 10; j++) this['m' + j] = x; };
for (let round = 0; round < 20; round++) for (let i = 0; i < 200; i++) check('made', Object.keys(new made[i](round)).length, i % 10 + 1);

// more fields than an object has room for by default: set one by one, several at once, behind a condition, in a parent, private
function Wide(x) {
  this.a = this.b = this.c = x;
  this.d = this.e = [ x ];
  if (x % 2 === 0) this.even = { x };
  this.f = this.g = this.h = this.i = 'i' + x;
  for (const y of [ x ]) this.j = this.k = y;
  this.l = this.m = this.n = this.o = this.p = this.q = null;
}
Wide.make = function (x) { return new this(x); };
class Closed {
  #a = 1; #b; #c = [];
  d = this.#a;
  constructor(x) { this.#b = x; this.#c.push(x); this.e = this.f = this.g = x; }
  sum() { return this.#a + this.#b + this.#c[0] + this.d + this.e + this.f + this.g; }
}
class Wider extends Closed { h = 1; i = 2; j = 3; k = 4; constructor(x) { super(x); this.l = this.m = x; } }
const wide = x => 'c=' + x + ',b=' + x + ',a=' + x + ',e=' + x + ',d=' + x + (x % 2 === 0 ? ',even=[object Object]' : '') +
  [ 'i', 'h', 'g', 'f' ].map(k => ',' + k + '=i' + x).join('') + ',k=' + x + ',j=' + x + ',q=null,p=null,o=null,n=null,m=null,l=null';
// which one is only known at run time
const create = (C, x) => new C(x);
const held = [];
for (let i = 0; i < 3000; i++) {
  const objects = [ new Wide(i), Wide.make(i), create(Wide, i), create(Closed, i), create(Wider, i), new Wider(i) ];
  if (i % 97 === 0) held.push(objects);
  if (i % 11 === 0) {
    for (let j = 0; j < 3; j++) { check('wide', show(objects[j]), wide(i)); check('wide values', objects[j].d === objects[j].e && objects[j].d[0], i); }
    for (let j = 3; j < 6; j++) check('private', objects[j].sum(), i * 5 + 2);
    check('wider', show(objects[4]), 'd=1,g=' + i + ',f=' + i + ',e=' + i + ',h=1,i=2,j=3,k=4,m=' + i + ',l=' + i);
    check('wider again', show(objects[5]), show(objects[4]));
  }
}
for (let i = 0; i < held.length; i++) {
  const x = i * 97;
  for (let j = 0; j < 3; j++) check('held', show(held[i][j]) + held[i][j].e[0], wide(x) + x);
  for (let j = 3; j < 6; j++) check('held private', held[i][j].sum(), x * 5 + 2);
}

// functions and what else new can get
for (const [ C, count ] of [ [ Wide.bind(null, 2), 18 ], [ new Proxy(Wide, {}), 18 ], [ class extends Wide {}, 18 ], [ function () {}, 0 ] ]) check('others', Object.keys(create(C, 2)).length, count);
check('Reflect.construct', show(Reflect.construct(Wide, [ 3 ], Wider)), wide(3));
check('Reflect.construct', Object.getPrototypeOf(Reflect.construct(Wide, [ 3 ], Wider)), Wider.prototype);
for (const C of [ 1, null, {}, () => {} ]) {
  let error;
  try { create(C, 1); } catch (e) { error = e; }
  check('no constructor', error instanceof TypeError, true);
}
