// functions get fields by Object.assign, names that mean more on functions stay what they are
const P = JSON.parse('{"n":[3,5,7],"o":{"x":1,"y":"two"},"named":{"name":"other"},"none":null,"yes":true,"keys":["prototype","name"]}');
let failed = 0;
const show = v => typeof v === 'function' ? 'function ' + v.name : typeof v === 'object' && v ? JSON.stringify(v) : typeof v === 'symbol' ? 'symbol' : String(v);
const check = (name, got, want) => { const g = got.map(show).join(' '); if (g !== want) { failed++; console.log(name + ': got ' + g + ', want ' + want); } };
const tries = f => { try { return f(); } catch (e) { return e.constructor.name; } };

{
  const f = x => x + 1, g = Object.assign(f, { a: 1, b: 'x' }, { b: 2.5, c: [ 4 ] });
  check('fields', [ f === g, g(P.n[0]), g.a, g.b, g.c, g.d, Object.keys(g) ], 'true 4 1 2.5 [4] undefined ["a","b","c"]');
}
{
  class Hash {
    constructor(n) { this.state = new Int32Array(4); this.n = n; }
    update(list) { for (let i = 0; i < list.length; i++) this.state[i & 3] = (this.state[i & 3] + list[i] * this.n) | 0; return this; }
    digest() { return this.state[0] * 100 + this.state[1]; }
  }
  const init = (hash, make, info) => { hash.size = make().n; hash.create = n => make(n); if (info) Object.assign(hash, info); return Object.freeze(hash); };
  const make = (cons, info) => init(list => cons().update(list).digest(), cons, info);
  const wrap = (hash, most) => { const short = list => list.length > most ? hash(list) : -1; return Object.freeze(Object.assign(short, hash)); };
  const a = wrap(make(() => new Hash(3), { id: 'three' }), 2), b = wrap(make(() => new Hash(5)), 100);
  check('hashes', [ a(P.n), b(P.n), a.size, a.id, b.size, b.id, a.create().update(P.n).digest(), Object.keys(b) ], '915 -1 3 three 5 undefined 915 ["size","create"]');
  check('frozen', [ tries(() => { 'use strict'; Object.assign(a, { more: 1 }); return 'fine'; }), a.more, tries(() => Object.assign(a, { size: 9 })), a.size ], 'TypeError undefined TypeError 3');
}
{
  const f = function plain(a, b) { return a; }, some = { name: 'x' }, long = { length: 9 };
  check('read only', [ tries(() => Object.assign(f, some)), tries(() => Object.assign(f, long)), f.name, f.length ], 'TypeError TypeError plain 2');
  check('unknown names', [ tries(() => Object.assign(f, P.named)), f.name, Object.assign(f, P.o) === f, f.x, f.y, f.z ], 'TypeError plain true 1 two undefined');
}
{
  const F = function () { this.own = 1; }, before = new F();
  Object.assign(F, { prototype: { up: 7 }, extra: 1 });
  const after = new F();
  check('prototype', [ before.up, before.own, after.up, after.own, F.extra, before instanceof F, after instanceof F ], 'undefined 1 7 1 1 false true');
  const by = {}; by[P.keys[0]] = { up: 8 };
  Object.assign(F, by);
  check('prototype by an unknown name', [ new F().up, after.up ], '8 7');
  const names = {}; names[P.keys[1]] = 'other';
  check('name by an unknown name', [ tries(() => Object.assign(F, names)), F.name ], 'TypeError F');
  class C { m() { return 1; } }
  check('class', [ tries(() => Object.assign(C, { prototype: {} })), new C().m(), Object.assign(C, { s: 5 }).s, new C().m() ], 'TypeError 1 5 1');
  const arrow = () => 1;
  Object.assign(arrow, { prototype: 6 });
  check('arrow', [ arrow.prototype, arrow() ], '6 1');
}
{
  const make = i => () => i, list = P.n.map(make);
  Object.assign(list[1], { tag: 'one' }); Object.assign(list[2], { tag: 2, other: true });
  check('some of them', list.flatMap(f => [ f(), f.tag, f.other ]), '3 undefined undefined 5 one undefined 7 2 true');
  list[1].tag = null; delete list[2].tag;
  check('later', list.map(f => f.tag), 'undefined null undefined');
}
{
  const from = function () { return 1; }; from.x = 1; from.y = P.o.y;
  const to = Object.assign(() => 2, from);
  check('from functions', [ to(), to.x, to.y, Object.keys(to), to.prototype ], '2 1 two ["x","y"] undefined');
  Object.defineProperty(from, 'name', { value: 'shown', enumerable: true });
  check('from a name', [ tries(() => Object.assign(() => 3, from)), Object.assign({}, from).name ], 'TypeError shown');
}
{
  let got = [];
  const f = () => 1, g = () => 2;
  Object.defineProperty(f, 'x', { set(v) { got.push(v); }, get() { return 'read'; } });
  Object.setPrototypeOf(g, { set y(v) { got.push(v, this === g); }, __proto__: Function.prototype });
  Object.assign(f, { x: 1, z: 2 }); Object.assign(g, { y: 3, z: 4 });
  check('setters', [ f.x, f.z, g.y, g.z, ...got ], 'read 2 undefined 4 1 3 true');
  const h = Object.assign(() => 1, { get a() { return P.n[1]; } });
  check('getters', [ h.a, Object.getOwnPropertyDescriptor(h, 'a').value ], '5 5');
}
{
  const s = Symbol('s'), f = Object.assign(() => 1, null, undefined, { [s]: 1, t: s }, 'ab', P.none);
  check('symbols and texts', [ f[s], f.t === s, f[0], f[1], Object.keys(f) ], '1 true a b ["0","1","t"]');
}
{
  const to = P.yes ? () => 'called' : { a: 0 }, both = Object.assign(to, { a: 3 });
  check('function or object', [ typeof both, both.a, both() ], 'function 3 called');
  const box = JSON.parse('{"a":1}'); box.f = Object.assign((x = 4) => x, { a: P.n, n: 1.5 });
  const f = box[Object.keys(box)[1]];
  f.n += 1; f.a.push(9);
  check('by unknown names', [ f(), f.n, f[Object.keys(f)[0]], Object.values(f)[1] ], '4 2.5 [3,5,7,9] 2.5');
}
if (failed) throw new Error(failed + ' failed');
