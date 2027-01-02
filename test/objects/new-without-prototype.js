// what new makes when the prototype of the constructor isn't an object
const said = [], say = (...x) => said.push(x.map(String).join(' '));
const later = x => process.argv.length > 99 ? null : x;
const name = x => x === Object.prototype ? 'Object.prototype' : x === null ? 'null' : typeof x === 'object' || typeof x === 'function' ? x.mark ?? 'another' : 'none';
function A(x) { this.x = x; }
function B(x) { this.x = x; }
function C(x) { this.x = x; this.y = 1; }
function D() {}
const own = { mark: 'own' }, list = Object.assign([], { mark: 'list' }), call = Object.assign(() => {}, { mark: 'function' });
for (const prototype of [ own, 5, 'text', undefined, null, Symbol('p'), true, 7n, list, null, call, own, null ]) {
  A.prototype = prototype;
  const a = new A(1);
  say(typeof prototype, name(Object.getPrototypeOf(a)), a instanceof Object, a.x, a.mark, typeof a.hasOwnProperty);
}
B.prototype = null;
for (let i = 0; i < (process.argv.length > 9 ? 3 : 2); i++) {
  const b = new B(i);
  say(name(Object.getPrototypeOf(b)), b.x, String(b), 'toString' in b);
}
C.prototype = later(null);
say(name(Object.getPrototypeOf(new C(1))), Object.keys(new C(1)).join());
D.prototype = later(null);
say(name(Object.getPrototypeOf(new D())), name(Object.getPrototypeOf(Reflect.construct(A, [ 5 ], D))), name(Object.getPrototypeOf(Reflect.construct(D, []))));
say(name(Object.getPrototypeOf(Reflect.construct(Map, [], D))) === 'null', Object.getPrototypeOf(Reflect.construct(Map, [], D)) === Map.prototype);
say(Object.getPrototypeOf(Reflect.construct(Array, [ 3 ], D)) === Array.prototype, Object.getPrototypeOf(Reflect.construct(Error, [ 'x' ], D)) === Error.prototype);
const Bound = A.bind(null, 4);
A.prototype = null;
say(name(Object.getPrototypeOf(new Bound())), new Bound().x);
class E { constructor() { this.t = new.target === E; } }
say(name(Object.getPrototypeOf(Reflect.construct(E, [], D))), Reflect.construct(E, [], D).t);
class F extends A { constructor() { super(3); } }
say(Object.getPrototypeOf(new F()) === F.prototype, new F().x, name(Object.getPrototypeOf(F.prototype)));
for (const x of [ Object.create(null), Object.setPrototypeOf({}, null), { __proto__: null } ]) say(name(Object.getPrototypeOf(x)));
const attempt = f => { try { return f(); } catch (e) { return e.constructor.name; } };
say(attempt(() => ({}) instanceof D), attempt(() => 5 instanceof D));

const want = [
  'object own true 1 own function',
  'number Object.prototype true 1 undefined function',
  'string Object.prototype true 1 undefined function',
  'undefined Object.prototype true 1 undefined function',
  'object Object.prototype true 1 undefined function',
  'symbol Object.prototype true 1 undefined function',
  'boolean Object.prototype true 1 undefined function',
  'bigint Object.prototype true 1 undefined function',
  'object list true 1 list function',
  'object Object.prototype true 1 undefined function',
  'function function true 1 function function',
  'object own true 1 own function',
  'object Object.prototype true 1 undefined function',
  'Object.prototype 0 [object Object] true',
  'Object.prototype 1 [object Object] true',
  'Object.prototype x,y',
  'Object.prototype Object.prototype Object.prototype',
  'false true',
  'true true',
  'Object.prototype 4',
  'Object.prototype false',
  'true 3 null',
  'null',
  'null',
  'null',
  'TypeError false'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
