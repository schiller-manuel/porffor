// neighbouring field writes respect setters and read-only properties anywhere on the prototype chain
function check(name, actual, expected) {
  if (actual !== expected) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
function throws(name, type, fn) {
  try { fn(); } catch (e) { check(name, e instanceof type, true); return; }
  throw new Error(name + ': did not throw');
}
const show = o => Object.keys(o).map(k => k + '=' + String(o[k])).join();

// there from the start
let calls = 0;
class Setter { constructor(x) { this.a = x; this.b = x; this.c = x; } set b(v) { calls++; this._b = v; } get b() { return this._b * 2; } }
for (let i = 0; i < 100; i++) { const o = new Setter(i); check('setter', show(o) + o.b, 'a=' + i + ',_b=' + i + ',c=' + i + i * 2); }
check('setter calls', calls, 100);

// a setter changes what the next writes see
let shared = 1;
class Changes { constructor(x) { this.a = shared; this.b = shared; this.c = shared; this.d = x; } set b(v) { shared++; Object.defineProperty(this, 'b', { value: v, enumerable: true }); } }
for (let i = 0; i < 50; i++) { const before = shared; check('setter changes', show(new Changes(i)), 'a=' + before + ',b=' + before + ',c=' + (before + 1) + ',d=' + i); }

// a setter that extends or freezes the object itself
class Extends { constructor(x) { this.a = x; this.b = x; this.c = x; } set b(v) { this.z = v; } }
for (let i = 0; i < 50; i++) check('setter extends', show(new Extends(i)), 'a=' + i + ',z=' + i + ',c=' + i);
function Freezes(x) { this.a = x; this.b = x; this.c = x; }
Object.defineProperty(Freezes.prototype, 'b', { set() { Object.freeze(this); } });
for (let i = 0; i < 50; i++) check('setter freezes', show(new Freezes(i)), 'a=' + i);

// added after the site is warm, on every level
function make() {
  class A {}
  class B extends A {}
  class C extends B { constructor(x) { super(); this.a = x; this.b = x; this.c = x; } }
  for (let i = 0; i < 50; i++) check('warm', show(new C(i)), 'a=' + i + ',b=' + i + ',c=' + i);
  return [ A, B, C ];
}
for (let level = 0; level < 3; level++) {
  let classes = make(), got;
  Object.defineProperty(classes[level].prototype, 'b', { set(v) { got = v; }, configurable: true });
  check('late setter', show(new classes[2](7)) + got, 'a=7,c=77');
  delete classes[level].prototype.b;
  check('setter removed', show(new classes[2](8)), 'a=8,b=8,c=8');

  classes = make();
  Object.defineProperty(classes[level].prototype, 'c', { value: 1, configurable: true });
  throws('late read-only', TypeError, () => new classes[2](1));

  classes = make();
  classes[level].prototype.b = 3;
  check('late value', show(new classes[2](7)), 'a=7,b=7,c=7');
  Object.freeze(classes[level].prototype);
  throws('late freeze', TypeError, () => new classes[2](7));
}

// another prototype object or parent
function F(x) { this.a = x; this.b = x; }
for (let i = 0; i < 50; i++) new F(i);
let got;
F.prototype = { set a(v) { got = v; } };
for (let i = 0; i < 50; i++) check('new prototype', show(new F(i)) + got, 'b=' + i + i);
F.prototype = {};
for (let i = 0; i < 50; i++) check('plain prototype', show(new F(i)), 'a=' + i + ',b=' + i);
Object.setPrototypeOf(F.prototype, { set b(v) { got = -v; } });
for (let i = 1; i < 50; i++) check('new grandparent', show(new F(i)) + got, 'a=' + i + -i);
Object.setPrototypeOf(F.prototype, null);
for (let i = 1; i < 50; i++) check('no grandparent', Object.keys(new F(i)).join(), 'a,b');
F.prototype = new Proxy({}, {});
for (let i = 1; i < 50; i++) check('proxy prototype', show(new F(i)), 'a=' + i + ',b=' + i);
F.prototype = [];
for (let i = 1; i < 50; i++) check('array prototype', show(new F(i)), 'a=' + i + ',b=' + i);

// traps see each write in order
let log = '';
F.prototype = new Proxy({}, { set(target, key, value, receiver) { log += key; return Reflect.set(target, key, value, receiver); } });
for (let i = 0; i < 20; i++) check('trapped', show(new F(i)), 'a=' + i + ',b=' + i);
check('trap log', log, 'ab'.repeat(20));

// this is a proxy
class Returns { constructor(o) { return o; } }
class Stamp extends Returns { constructor(o, x) { super(o); this.a = x; this.b = x; } }
log = '';
const target = {};
for (let i = 0; i < 20; i++) new Stamp(new Proxy(target, { set(t, k, v) { log += k; t[k] = v; return true; }, defineProperty() { throw new Error('define'); } }), i);
check('this is a proxy', log + show(target), 'ab'.repeat(20) + 'a=19,b=19');
for (let i = 0; i < 20; i++) check('returned object', show(new Stamp({ z: i }, i)), 'z=' + i + ',a=' + i + ',b=' + i);

// another new.target
class Other { get c() { return 'other'; } }
function G(x) { this.a = x; this.b = x; }
for (let i = 0; i < 50; i++) { const o = Reflect.construct(G, [ i ], Other); check('new.target', show(o) + o.c, 'a=' + i + ',b=' + i + 'other'); }
