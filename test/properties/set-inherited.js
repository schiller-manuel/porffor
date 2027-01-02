// what Object.prototype and Function.prototype say about a key counts for assignments to every object
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};

class A {}
class B extends A {}
function F() {}
const all = () => [ {}, new A(), new B(), new F(), Object.create({}), [], new Map(), /a/, new Error('e'), () => 1, F, A, B, class extends B {} ];
const sloppy = (o, v) => { o.key = v; };
const strict = (o, v) => { 'use strict'; o.key = v; };
const computed = (o, v) => { o['ke' + 'y'] = v; };

// setter
let calls = 0;
Object.defineProperty(Object.prototype, 'key', { set(v) { calls += v; }, configurable: true });
for (const set of [ sloppy, strict, computed, (o, v) => Reflect.set(o, 'key', v) ]) {
  calls = 0;
  for (const o of all()) {
    set(o, 1);
    check(Object.hasOwn(o, 'key'), false, 'not added');
  }
  check(calls, 14, 'setter calls');
}
calls = 0;
({}).key = 1;
({ __proto__: { m() { return 1; } }, m() { super.key = 1; } }).m();
Object.create(null).key = 1;
check(calls, 2, 'setter calls');

// read-only data
Object.defineProperty(Object.prototype, 'key', { value: 'fixed', writable: false, configurable: true });
for (const o of all()) {
  sloppy(o, 1);
  computed(o, 1);
  check(o.key, 'fixed', 'read-only');
  let threw = false;
  try { strict(o, 1); } catch (e) { threw = e instanceof TypeError; }
  check(threw, true, 'read-only in strict mode');
}

// something nearer comes first
Object.defineProperty(Object.prototype, 'key', { set(v) { calls = 'far'; }, configurable: true });
Object.defineProperty(Function.prototype, 'key', { set(v) { calls = 'near'; }, configurable: true });
for (const o of [ () => 1, F, A, B ]) {
  calls = 0;
  sloppy(o, 1);
  check(calls, 'near', 'Function.prototype');
}
Object.defineProperty(A.prototype, 'key', { value: 0, writable: true, configurable: true });
calls = 0;
const b = new B();
sloppy(b, 5);
check(b.key + calls, 5, 'data in between');

delete Function.prototype.key;
delete Object.prototype.key;
for (const o of all()) { sloppy(o, 7); check(o.key, 7, 'added again'); }
