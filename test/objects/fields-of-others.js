// class fields and Object.defineProperty on objects that are closed, or that somebody else made
'use strict';
const said = [], say = (...x) => said.push(x.map(String).join(' '));
const later = x => process.argv.length > 99 ? null : x;
const attempt = f => { try { f(); return 'nothing'; } catch (e) { return e.constructor.name + ': ' + e.message; } };

const s = Symbol('given'), none = Symbol();
const frozen = Object.freeze({ a: 1, [s]: 1 }), closed = Object.preventExtensions({ a: 1 }), fixed = Object.defineProperty({}, 'a', { value: 1 });
say(attempt(() => Object.defineProperty(frozen, 'a', { value: 2 })));
say(attempt(() => Object.defineProperty(frozen, 'b', { value: 2 })));
say(attempt(() => Object.defineProperty(frozen, s, { value: 2 })));
say(attempt(() => Object.defineProperty(frozen, none, { value: 2 })));
say(attempt(() => Object.defineProperty(frozen, later('b' + 1), { value: 2 })));
say(attempt(() => Object.defineProperty(frozen, 5, { get() {} })));
say(attempt(() => Object.defineProperty(fixed, 'a', { get() {} })));
say(attempt(() => Object.defineProperties(closed, { a: { value: 3 }, c: { value: 2 } })), closed.a);
say(attempt(() => closed.__defineGetter__('d', () => 1)));
say(attempt(() => fixed.__defineSetter__('a', () => 1)));
say(attempt(() => Object.defineProperty(Object.freeze([ 1 ]), 0, { value: 2 })));
say(attempt(() => Object.defineProperty(Object.freeze([ 1 ]), 1, { value: 2 })));
say(attempt(() => Object.defineProperty(Object.freeze([ 1 ]), 'length', { value: 2 })));
say(attempt(() => Object.defineProperty(Object.defineProperty([ 1 ], 'length', { writable: false }), 1, { value: 2 })));
say(attempt(() => Object.defineProperty(new Uint8Array(2), 5, { value: 2 })));
say(attempt(() => Object.defineProperty(new Uint8Array(2), 1, { value: 2, writable: false })));
say(attempt(() => Object.defineProperty(() => {}, 'name', { value: 2 })));
say(attempt(() => Object.defineProperty(class {}, 'prototype', { value: 2 })));
say(attempt(() => { class A { static [later('prototype')]() {} } }));

class Gives { constructor(o) { return o; } }
class Fields extends Gives { a = 1; b = 2; }
class Named extends Gives { [later('a')] = 1; }
class Listed extends Gives { 0 = 5; 1 = 6; }
class Late extends Gives { [later(1)] = 7; [later('x')] = 8; }
for (const close of [ Object.freeze, Object.seal, Object.preventExtensions ]) {
  for (const C of [ Fields, Named ]) {
    const o = close({ a: 0, b: 0 }), p = close({ b: 0 });
    say(close.name, C.name, attempt(() => new C(o)), o.a, o.b, attempt(() => new C(p)), p.a, p.b);
  }
  const l = close([ 1 ]);
  say(close.name, attempt(() => new Listed(l)), l.join());
}
say(attempt(() => new Fields(fixed)), fixed.a, fixed.b);
say(attempt(() => new Fields(Object.defineProperty({}, 'a', { get() { return 1; } }))));
say(attempt(() => new Fields(Object.defineProperty({}, 'a', { get() { return 1; }, configurable: true }))));

const rounds = process.argv.length > 9 ? 3 : 2;
for (let i = 0; i < rounds; i++) {
  const l = [ 1 ], m = new Listed(l);
  say(l.length, l.join(), m === l, l.reduce((a, b) => a + b, 0));
  const t = [ 'a', 'b', 'c' ];
  new Listed(t);
  say(t.length, t.join());
  const u = new Uint8Array(4);
  new Listed(u);
  say(u.length, u.join(), attempt(() => new Listed(new Uint8Array(1))));
  const q = [ 1.5, 2.5 ];
  new Late(q);
  say(q.length, q.join(), q.x, Object.keys(q).join());
  const o = { a: 1 };
  new Listed(o); new Late(o);
  say(Object.keys(o).join(), Object.values(o).join());
  const far = [ 1 ];
  new (class extends Gives { 5 = 1; })(far);
  say(far.length, far.join(), 3 in far);
  const f = function () {};
  new Listed(f); new Late(f);
  say(f[0], f[1], f.x, Object.keys(f).join());
  const map = new Map([ [ 1, 2 ] ]);
  new Listed(map); new Late(map);
  say(map[0], map[1], map.x, map.size, Object.keys(map).join());
}
class Vec extends Array { 0 = 1; 1 = 2; title = 'v'; }
class Pair extends Array { constructor(a, b) { super(a, b); } 0 = 'x'; }
const v = new Vec(), p = new Pair(5, 6);
say(v.length, v[0], v[1], v.title, JSON.stringify(v), Object.keys(v).join());
say(p.length, p[0], p[1], p.join());

const want = [
  'TypeError: Cannot redefine property: a',
  'TypeError: Cannot define property b, object is not extensible',
  'TypeError: Cannot redefine property: Symbol(given)',
  'TypeError: Cannot define property Symbol(), object is not extensible',
  'TypeError: Cannot define property b1, object is not extensible',
  'TypeError: Cannot define property 5, object is not extensible',
  'TypeError: Cannot redefine property: a',
  'TypeError: Cannot define property c, object is not extensible 3',
  'TypeError: Cannot define property d, object is not extensible',
  'TypeError: Cannot redefine property: a',
  'TypeError: Cannot redefine property: 0',
  'TypeError: Cannot define property 1, object is not extensible',
  'TypeError: Cannot redefine property: length',
  'TypeError: Cannot define property 1, object is not extensible',
  'TypeError: Invalid typed array index',
  'TypeError: Cannot redefine property: 1',
  'nothing',
  'TypeError: Cannot redefine property: prototype',
  'TypeError: Classes may not have a static property named \'prototype\'',
  'freeze Fields TypeError: Cannot redefine property: a 0 0 TypeError: Cannot define property a, object is not extensible undefined 0',
  'freeze Named TypeError: Cannot redefine property: a 0 0 TypeError: Cannot define property a, object is not extensible undefined 0',
  'freeze TypeError: Cannot redefine property: 0 1',
  'seal Fields TypeError: Cannot redefine property: a 0 0 TypeError: Cannot define property a, object is not extensible undefined 0',
  'seal Named TypeError: Cannot redefine property: a 0 0 TypeError: Cannot define property a, object is not extensible undefined 0',
  'seal TypeError: Cannot redefine property: 0 1',
  'preventExtensions Fields nothing 1 2 TypeError: Cannot define property a, object is not extensible undefined 0',
  'preventExtensions Named nothing 1 0 TypeError: Cannot define property a, object is not extensible undefined 0',
  'preventExtensions TypeError: Cannot define property 1, object is not extensible 5',
  'TypeError: Cannot redefine property: a 1 undefined',
  'TypeError: Cannot redefine property: a',
  'nothing',
  '2 5,6 true 11',
  '3 5,6,c',
  '4 5,6,0,0 TypeError: Cannot redefine property: 1',
  '2 1.5,7 8 0,1,x',
  '0,1,a,x 5,7,1,8',
  '6 1,,,,,1 false',
  '5 7 8 0,1,x',
  '5 7 8 1 0,1,x',
  '2 5,6 true 11',
  '3 5,6,c',
  '4 5,6,0,0 TypeError: Cannot redefine property: 1',
  '2 1.5,7 8 0,1,x',
  '0,1,a,x 5,7,1,8',
  '6 1,,,,,1 false',
  '5 7 8 0,1,x',
  '5 7 8 1 0,1,x',
  '2 1 2 v [1,2] 0,1,title',
  '2 x 6 x,6'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
