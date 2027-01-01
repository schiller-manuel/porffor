// setters and read-only properties put on prototypes between two uses of a constructor
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
function Base(strength) { this.strength = strength; }
function Right() { Base.call(this); }
new Right();
Object.defineProperty(Right.prototype, 'strength', { set() { say('called'); } });
const r = new Right();
say(Object.keys(r).length);
class A { constructor(v) { this.x = v; this.y = 1; } }
const a = new A(1);
Object.defineProperty(A.prototype, 'x', { set(v) { this.z = v; } });
const b = new A(2);
say(a.x, b.x, b.z, a.z, b.y);
a.x = 5;
say(a.x, a.z);
class P { constructor(v) { this.x = v; } }
class Q extends P { constructor(v) { super(v); this.q = v; } }
const q = new Q(1);
Object.setPrototypeOf(P.prototype, { set x(v) { this.w = v; } });
const s = new Q(2);
say(q.x, q.w, s.x, s.w, s.q);
class R { constructor(v) { this.x = v; } }
const t = new R(1);
Object.defineProperty(R.prototype, 'x', { value: 7, writable: false, configurable: true });
let e = 'none';
try { new R(2); } catch (x) { e = x.name; }
say(e, t.x, R.prototype.x);
class F1 { constructor() { this.v = 5; } set v(x) { this.got = x; } }
class F2 extends F1 { v = 1; }
const f2 = new F2();
f2.v = 9;
say(f2.v, f2.got, Object.keys(f2).join());
class G1 { constructor() { this.v = 5; } }
class G2 extends G1 { get v() { return 'getter'; } set v(x) { this.got = x; } }
const g1 = new G1(), g2 = new G2();
say(g1.v, g2.v, g2.got);
const lit = i => { const o = { a: i }; o.b = i; return o; };
const l1 = lit(1);
Object.defineProperty(Object.prototype, 'b', { set(v) { this.c = v; }, configurable: true });
const l2 = lit(2);
delete Object.prototype.b;
say(JSON.stringify([ l1, l2, lit(3) ]));

const want = [
  'called',
  '0',
  '1 undefined 2 undefined 1',
  '5 undefined',
  '1 undefined undefined 2 2',
  'TypeError 1 7',
  '9 5 got,v',
  '5 getter 5',
  '[{"a":1,"b":1},{"a":2,"c":2},{"a":3,"b":3}]'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
