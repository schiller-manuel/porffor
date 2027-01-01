// methods that say what is an instance are called like any other: what they get keeps its layout and what they throw is known
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };

class Point { constructor(x, y) { this.x = x; this.y = y; } sum() { return this.x + this.y; } }
class Even { static [Symbol.hasInstance](n) { return n % 2 === 0; } }
class Thrower { static [Symbol.hasInstance](n) { const e = new Error('no ' + n); e.at = new Point(1, 2); throw e; } }
class HasX { static [Symbol.hasInstance](o) { this.asked = (this.asked ?? 0) + 1; return o != null && typeof o === 'object' && 'x' in o; } }
class Sub extends HasX {}
const five = { [Symbol.hasInstance](o) { return o === 5; } };
const later = class { static x = 1; };
Object.defineProperty(later, Symbol.hasInstance, { value: function (o) { return this.x === o; } });

const out = [];
for (let i = 0; i < 4; i++) {
  const p = new Point(i, i * 2);
  out.push(i instanceof Even, p instanceof HasX, p instanceof Sub, p instanceof Point, i instanceof later, i + 3 instanceof five, p.sum());
  try { out.push(p instanceof Thrower); } catch (e) { out.push(e.message, e.at.sum(), e instanceof Error); }
}
check('own methods', out.join(' '), [
  'true true true true false false 0 no [object Object] 3 true', 'false true true true true false 3 no [object Object] 3 true',
  'true true true true false true 6 no [object Object] 3 true', 'false true true true false false 9 no [object Object] 3 true'
].join(' '));
check('this', HasX.asked + ' ' + Sub.asked, '4 5');

let total = 0;
const add = o => { if (o instanceof HasX) total += o.x; else total -= 1; };
for (const o of [ new Point(7, 8), null, 3, { x: 4 }, { y: 4 } ]) add(o);
check('narrowed', total, 8);

for (const f of [ () => 1 instanceof {}, () => ({}) instanceof (() => {}), () => 1 instanceof 5 ]) {
  let e = null;
  try { f(); } catch (x) { e = x; }
  check('not callable', e?.constructor, TypeError);
}
check('no prototype asked', 1 instanceof (() => {}), false);

// changes what it is asked about
class Box { constructor(v) { this.v = v; } twice() { return this.v * 2; } }
globalThis.kinds = [ class { static [Symbol.hasInstance](o) { o.v = '1' + o.v; return true; } }, class {} ];
const boxes = JSON.parse('[0,1,0]').map(n => new Box(n + 3)), seen = [];
for (const [ n, b ] of boxes.entries()) {
  const K = globalThis['ki' + 'nds'][JSON.parse('[0,1,1]')[n]];
  seen.push(b instanceof K, b.twice(), typeof b.v);
}
check('changed', seen.join(' '), 'true 26 string false 8 number false 6 number');

// the one of all functions
class A {} class B extends A { constructor() { super(); this.n = 3; } }
const is = Function.prototype[Symbol.hasInstance];
check('native', [ is.call(A, new B()), is.call(B, new A()), is.call({}, new A()), typeof is, is.length, A[Symbol.hasInstance] === is, A[Symbol.hasInstance](new B()) ].join(' '), 'true false false function 1 true true');
class Loud { static [Symbol.hasInstance](o) { return super[Symbol.hasInstance](o) || o === 'loud'; } }
check('super', [ 'loud' instanceof Loud, new Loud() instanceof Loud, 'x' instanceof Loud ].join(' '), 'true true false');

function Base() { if (!(this instanceof Base)) return new Base(); this.kind = 'base'; }
Object.defineProperty(Base, Symbol.hasInstance, { value: function (o) { return Function.prototype[Symbol.hasInstance].call(this, o) || this === Base && o?.kind === 'base'; } });
function Derived() { Base.call(this); this.more = 1; }
Object.setPrototypeOf(Derived.prototype, Base.prototype); Object.setPrototypeOf(Derived, Base);
const all = [ Base(), new Base(), new Derived(), { kind: 'base' }, { kind: 'other' }, null, 4 ];
check('like streams', all.map(x => +(x instanceof Base) + '' + +(x instanceof Derived) + x?.kind).join(' '), '10base 10base 11base 10base 00other 00undefined 00undefined');

// functions without a prototype of their own can get one a getter gives
let asked = 0;
const gives = get => { const { m } = { m() {} }; Object.defineProperty(m, 'prototype', { get }); return m; };
const asPoint = gives(() => { asked++; return Point.prototype; }), bad = gives(() => { throw Object.assign(new Error('bad'), { at: new Point(7, 0) }); }), none = gives(() => asked);
check('getter', [ new Point(1, 2), {}, null, 'a', [ 1 ] ].map(x => x instanceof asPoint).join(' ') + ' ' + asked, 'true false false false false 3');
const point = new Point(4, 5);
check('getter, called', [ is.call(asPoint, point), is.call(asPoint, {}), is.call(asPoint, 5), asked, point instanceof asPoint && point.sum() ].join(' '), 'true false false 5 9');
const says = f => { try { return f(); } catch (e) { return e instanceof TypeError ? 'TypeError' : e.message + e.at.sum(); } };
check('getter that throws', [ () => point instanceof bad, () => 5 instanceof bad, () => is.call(bad, point), () => is.call(bad, 5), () => point instanceof none, () => is.call(none, point), () => 5 instanceof none ].map(says).join(' '), 'bad7 false bad7 false TypeError TypeError false');
const moves = gives(() => { point.x++; return Array.prototype; });
check('getter that changes', [ point instanceof moves, point.x, [] instanceof moves, point.x, is.call(moves, []), point.sum() ].join(' '), 'false 5 true 6 true 12');
