// more classes have a method of the same name than a call tests for: this.name() tests for those of its class
const expect = (got, want) => {
  if (got !== want) throw new Error(`${got} instead of ${want}`);
};
const twice = (make, want) => {
  for (let i = 0; i < 40; i++) expect(make(i), want(i));
};

class A { constructor(x) { this.x = x; } name(y) { return 'A' + this.x + y; } run(y) { return this.name(y); } }
class B extends A { name(y) { return 'B' + this.x + y; } }
class C extends B { name(y) { return 'C' + super.name(y); } }
class D extends A { field = this.name('f'); }
class E { x = 5; name() { return 'E' + this.x; } run() { return (() => this.name())(); } }
twice(i => new A(i).run(1), i => `A${i}1`);
twice(i => new B(i).run(1), i => `B${i}1`);
twice(i => new C(i).run(1), i => `CB${i}1`);
twice(i => new D(i).field + new D(i).run(2), i => `A${i}fA${i}2`);
twice(() => new E().run(), () => 'E5');

function F(x) { this.x = x; }
F.prototype.name = function (y) { return 'F' + this.x + y; };
F.prototype.run = function (y) { const self = this; return [ 1 ].map(() => self.name(y))[0]; };
function G(x) { F.call(this, x); }
G.prototype = Object.create(F.prototype);
G.prototype.constructor = G;
G.prototype.name = function (y) { return 'G' + F.prototype.name.call(this, y); };
function H(x) { this.x = x; }
H.prototype = new F(0);
H.prototype.name = function (y) { return 'H' + F.prototype.name.apply(this, arguments) + arguments.length; };
twice(i => new F(i).run(1), i => `F${i}1`);
twice(i => new G(i).run(1), i => `GF${i}1`);
twice(i => new H(i).run(1), i => `HF${i}11`);

const inherits = (to, from) => { to.prototype = Object.create(from.prototype); };
function I(x) { this.x = x; }
inherits(I, F);
function J(x) { this.x = x; }
inherits(J, F);
J.prototype.name = function () { return 'J' + this.x; };
twice(i => new I(i).run(1), i => `F${i}1`);
twice(i => new J(i).run(1), i => `J${i}`);

const extend = (to, from) => { for (const key in from) to[key] = from[key]; return to; };
function K(x) { this.x = x; }
K.prototype = extend(new F(0), { name() { return 'K' + this.x; } });
function L(x) { this.x = x; }
extend(L.prototype, { name() { return 'L' + this.x; }, run() { return this.name(); } });
function M(x) { this.x = x; }
Object.assign(M.prototype, { name() { return 'M' + this.x; }, run: function () { return this.name(); } });
twice(i => new K(i).run(1), i => `K${i}`);
twice(i => new L(i).run(), i => `L${i}`);
twice(i => new M(i).run(), i => `M${i}`);

const defineAll = (to, list) => { for (const x of list) Object.defineProperty(to.prototype, x.key, { value: x.value, writable: true, configurable: true }); return to; };
const N = (() => {
  function N(x) { this.x = x; }
  return defineAll(N, [ { key: 'name', value: function () { return 'N' + this.x; } }, { key: 'run', value: function () { return this.name(); } } ]);
})();
twice(i => new N(i).run(), i => `N${i}`);

const proto = F.prototype;
proto.both = function (y) { return this.name(y) + this.name.call(this, y) + this.name.apply(this, [ y ]); };
twice(i => new F(i).both(1), i => `F${i}1`.repeat(3));
twice(i => new J(i).both(1), i => `J${i}`.repeat(3));

const O = { x: 7, name() { return 'O' + this.x; }, run() { return this.name(); } };
twice(() => O.run(), () => 'O7');

// what none of these lists knows
const P = { __proto__: A.prototype, x: 1, name: y => 'P' + y };
twice(() => P.run(2), () => 'P2');
const own = new A(3);
expect(own.run(1), 'A31');
own.name = () => 'own';
expect(own.run(1), 'own');
delete own.name;
expect(own.run(1), 'A31');
const key = [ 'na', 'me' ].join('');
class Q extends A {}
const q = new Q(4);
twice(() => q.run(1), () => 'A41');
Q.prototype[key] = () => 'Q';
twice(() => q.run(1), () => 'Q');
A.prototype[key] = function () { return 'other' + this.x; };
twice(i => new A(i).run(1), i => `other${i}`);
expect(new D(1).run(1), 'other1');
expect(new B(1).run(1), 'B11');
expect(A.prototype.run.call({ name: y => y + 1 }, 1), 2);
let thrown = 0;
for (const x of [ {}, { name: 1 }, { name: null } ]) try { A.prototype.run.call(x); } catch (e) { if (e instanceof TypeError) thrown++; }
expect(thrown, 3);
