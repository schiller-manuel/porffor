
// getters and setters get the object they are asked for as this, whoever put them above it and whatever name is asked
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const read = (o, k) => o[k], write = (o, k, v) => { o[k] = v; return o; };
const accessors = () => ({ get y() { return this.at.x; }, set y(v) { this.at.x += v; } });

// put on what the language has
Object.defineProperty(Array.prototype, 'end', { get() { return this[1].x; }, set(v) { this[1].x += v; }, configurable: true });
Object.defineProperty(Object.prototype, 'deep', { get() { return this.at.x; }, set(v) { this.at.x += v; }, configurable: true });
for (let i = 1; i < 3; i++) {
  check('of arrays', read([ { a: i }, { x: i } ], any('end')), i);
  const l = write([ { b: i }, { x: i } ], any('end'), 5);
  check('set on arrays', l[1].x + Object.keys(l).join(), i + 5 + '0,1');
  check('of objects', read({ c: i, at: { x: i } }, any('deep')), i);
  const o = write({ d: i, at: { x: i } }, any('deep'), 5);
  check('set on objects', o.at.x + Object.keys(o).join(), i + 5 + 'd,at');
}
delete Array.prototype.end;
delete Object.prototype.deep;

// without a setter
Object.defineProperty(Object.prototype, 'deep', { get() { return this.at.x; }, configurable: true });
const refuse = (o, k) => { 'use strict'; try { o[k] = 1; } catch (e) { return e.constructor.name; } };
check('only read', refuse({ e: 1, at: { x: 1 } }, any('deep')), 'TypeError');
delete Object.prototype.deep;

// what an object inherits from is known to others, or not known at all
class First { constructor(x) { this.first = 1; this.at = { x }; } }
Object.setPrototypeOf(First.prototype, any(accessors()));
class Second { constructor(x) { this.second = 2; this.at = { x }; } }
any(Object.setPrototypeOf)(Second.prototype, accessors());
class Third { constructor(x) { this.third = 3; this.at = { x }; } }
any(Third).prototype.__defineGetter__('y', function () { return this.at.x; });
any(Third).prototype.__defineSetter__('y', function (v) { this.at.x += v; });
class Fourth extends any(class { get y() { return this.at.x; } set y(v) { this.at.x += v; } }) {
  constructor(x) { super(); this.fourth = 4; this.at = { x }; }
}
const base = { fifth: 5 };
any(Object.setPrototypeOf)(base, accessors());
class Fifth { constructor(x) { this.at = { x }; } }
Fifth.prototype.__proto__ = any(new Proxy(accessors(), {}));
const makes = [ x => new First(x), x => new Second(x), x => new Third(x), x => new Fourth(x), x => new Fifth(x), x => ({ __proto__: base, at: { x } }), x => ({ __proto__: any(accessors()), at: { x } }) ];
for (let i = 1; i < 3; i++) for (const [ n, make ] of makes.entries()) {
  check(n + ': by its name', make(i).y, i);
  check(n + ': by any name', read(make(i), any('y')), i);
  const o = make(i);
  o.y = 5;
  check(n + ': set by its name', o.at.x, i + 5);
  check(n + ': set by any name', write(make(i), any('y'), 5).at.x, i + 5);
}

// through super
const home = { get y() { return 'home ' + super.y; }, __proto__: any(accessors()) };
for (let i = 1; i < 3; i++) check('super', { sixth: 6, at: { x: i }, __proto__: home }.y, 'home ' + i);
console.log('fine');
