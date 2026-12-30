// objects made by Object.create inherit from objects with a layout, and have one themselves
const said = [], log = (...x) => said.push(x.map(String).join(' ')), n = process.argv.length;
const fails = f => { try { return String(f()); } catch (e) { return e.constructor.name; } };
class Point { constructor(x, y) { this.x = x; this.y = y; } len() { return this.x * this.x + this.y * this.y; } get sum() { return this.x + this.y; } set sum(v) { this.x = v; this.y = 0; } }
class Priv { #v = 5; static read(o) { return o.#v; } #m() { return 7; } static call(o) { return o.#m(); } get v() { return this.#v; } static has(o) { return #v in o; } plain() { return 'plain'; } }

{
  const q = new Point(n, n + 1), o = Object.create(q);
  log('runtime', o.x, o.y, o.len(), o.sum);
  q.x = 100;
  log('later', o.x, o.len());
  o.sum = 7;
  log('setter', o.x, o.y, q.x, q.y, Object.keys(o).join());
}
{
  const o = Object.create(Point.prototype);
  log('prototype', o.x, o instanceof Point, o.constructor === Point);
  o.x = 3; o.y = n;
  log('filled', o.len(), Object.keys(o), JSON.stringify(o));
}
{
  let o = new Point(n, 9);
  for (let i = 0; i < 1; i++) o = Object.create(o);
  log('once', o.x, o.y);
}
{
  const base = { a: n, f() { return this.a + this.b; } }, o = Object.create(base);
  o.b = 4;
  log('literal', o.f(), o.a, 'a' in o, Object.hasOwn(o, 'a'), Object.hasOwn(o, 'b'));
  let s = ''; for (const k in o) s += k + '=' + typeof o[k] + ';';
  log('for in', s, Object.keys(o).join(), Object.entries(o).join(), { ...o }.a, { ...o }.b);
  log(Object.getPrototypeOf(o) === base, base.isPrototypeOf(o));
}
{
  const o = Object.create(Priv.prototype), q = new Priv(), r = Object.create(q);
  log('private', fails(() => Priv.read(o)), fails(() => Priv.call(o)), fails(() => o.v), Priv.has(o), o.plain());
  log('private of heirs', fails(() => Priv.read(r)), fails(() => Priv.call(r)), fails(() => r.v), Priv.has(r), r.plain(), Priv.has(q), q.v);
}
{
  const f = Object.freeze({ a: n, b: 1 }), o = Object.create(f);
  log('frozen', fails(() => { 'use strict'; o.a = 5; return o.a; }), o.a, Object.keys(o).join());
  const g = Object.create(Object.freeze({ a: 7 }));
  log('frozen, sloppy', (g.a = 5, g.a), Object.keys(g).length);
}
{
  const base = { get full() { return this.first + ' ' + this.last; }, set full(v) { [ this.first, this.last ] = v.split(' '); } };
  const o = Object.create(base);
  o.first = 'a' + n; o.last = 'b';
  log('getter', o.full);
  o.full = 'x y';
  log('setter', o.first, o.last, o.full, JSON.stringify(o));
}
{
  // several levels
  const a = { v: n, who() { return 'a' + this.v; } }, b = Object.create(a), c = Object.create(b);
  b.w = n + 1;
  log('levels', c.v, c.w, c.who(), 'w' in c, 'q' in c);
  c.v = 9;
  log('levels, own', c.v, b.v, a.v, c.who(), b.who());
  delete c.v;
  log('deleted', c.v, c.who());
  a.v = 'text';
  log('changed', c.v, b.v);
}
{
  // like scopes
  const root = { x: 1 };
  const walk = (s, d) => { const o = Object.create(s); o['v' + d] = d; o.last = d; return d ? walk(o, d - 1) : o; };
  const o = walk(root, 4), names = [];
  for (const k in o) names.push(k);
  log('scopes', names.join(), o.v3, o.last, o.x);
}
{
  const make = p => Object.create(p);
  const list = [ { a: n }, { a: 'text', b: 2 }, new Priv(), { get a() { return this.q; } } ].map(make);
  list[3].q = 4;
  log('one place', list.map(o => o.a).join(), list[1].b);
}
{
  function Animal(name) { this.name = name; }
  Animal.prototype.says = function () { return this.name + '!'; };
  const extend = (Child, Parent) => { Child.prototype = Object.create(Parent.prototype); Child.prototype.constructor = Child; Child.base = Parent; };
  function Dog(name) { Animal.call(this, name); this.legs = 4; }
  extend(Dog, Animal);
  Dog.prototype.walks = function () { return this.says() + this.legs; };
  function Puppy(name) { Dog.call(this, name + 'y'); }
  extend(Puppy, Dog);
  const d = new Dog('rex' + n), p = new Puppy('bob');
  log('old style', d.says(), d.walks(), p.walks(), p instanceof Animal, p instanceof Dog, d instanceof Puppy, p.constructor === Puppy, Object.keys(p).join());
}
{
  const local = () => {
    function Base(a) { this.a = a; }
    Base.prototype.sum = function () { return this.a + this.b; };
    function Sub(a, b) { Base.call(this, a); this.b = b; }
    Sub.prototype = Object.create(Base.prototype);
    Sub.prototype.constructor = Sub;
    Sub.prototype.twice = function () { return this.sum() * 2; };
    return new Sub(n, 5);
  };
  const x = local(), y = local();
  log('in a function', x.twice(), y.sum(), Object.getPrototypeOf(x) === Object.getPrototypeOf(y), x.constructor === y.constructor);
}
{
  const o = Object.create({ toString() { return 'mine' + this.q; }, q: n }), u = Object.create({ valueOf() { return 40; } });
  log('converted', `${o}`, u + 2, u > 39, o + '');
  const t = Object.create({ toJSON() { return { is: this.k }; } });
  t.k = n;
  log('toJSON', JSON.stringify([ t ]));
}
log('null', Object.getPrototypeOf(Object.create(null)), fails(() => Object.create()), fails(() => Object.create(5)), Object.create({ a: 1 }, { b: { value: n } }).b);
{
  const e = Object.create(Error.prototype);
  log('error', e instanceof Error, e.message === '', e.name, String(e), Object.keys(e).length);
  e.message = 'm' + n;
  log('error', String(e), Object.prototype.toString.call(e));
  const a = Object.create(Array.prototype);
  log('array', a.length, Array.isArray(a), a.push(n), a.length, a[0]);
  const m = Object.create(Map.prototype);
  log('map', fails(() => m.size), fails(() => m.get(1)), m instanceof Map);
  const o = Object.create(Object.prototype);
  o.z = n;
  log('object', JSON.stringify(o), String(o), Object.getPrototypeOf(o) === Object.prototype);
}
{
  class Shape { static make() { return Object.create(this.prototype); } area() { return 0; } get name() { return this.constructor.name + this.area(); } }
  class Sq extends Shape { area() { return this.s ** 2; } }
  const x = Sq.make(), y = Shape.make();
  x.s = n;
  log('made by the class', x.name, y.name, x instanceof Sq, y instanceof Sq);
  const z = Object.assign(Object.create(Sq.prototype), { s: 5 });
  log('assigned', z.name, JSON.stringify(z), Object.assign(Object.create(Object.getPrototypeOf(z)), z).name);
}

const want = [
  'runtime 2 3 13 5',
  'later 100 10009',
  'setter 7 0 100 3 x,y',
  'prototype undefined true true',
  'filled 13 x,y {"x":3,"y":2}',
  'once 2 9',
  'literal 6 2 true false true',
  'for in b=number;a=number;f=function; b b,4 undefined 4',
  'true true',
  'private TypeError TypeError TypeError false plain',
  'private of heirs TypeError TypeError TypeError false plain true 5',
  'frozen TypeError 2 ',
  'frozen, sloppy 7 0',
  'getter a2 b',
  'setter x y x y {"first":"x","last":"y"}',
  'levels 2 3 a2 true false',
  'levels, own 9 2 2 a9 a2',
  'deleted 2 a2',
  'changed text text',
  'scopes v0,last,v1,v2,v3,v4,x 3 0 1',
  'one place 2,text,,4 2',
  'old style rex2! rex2!4 boby!4 true true false true name,legs',
  'in a function 14 7 false false',
  'converted mine2 42 true mine2',
  'toJSON [{"is":2}]',
  'null null TypeError TypeError 2',
  'error true true Error Error 0',
  'error Error: m2 [object Object]',
  'array 0 false 1 1 2',
  'map TypeError TypeError true',
  'object {"z":2} [object Object] true',
  'made by the class Sq4 Shape0 true false',
  'assigned Sq25 {"s":5} Sq25'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
