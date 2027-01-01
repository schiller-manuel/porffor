// objects are created with room for the keys that later code gives them: that is only a guess, none of it may show
import * as names from './modules/later-keys.js';

const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const all = o => Reflect.ownKeys(o).map(String).join();

// a namespace, filled from everywhere
const space = {};
space.one = 1;
space.inner = {};
space.inner.a = 'a';
space.inner.b = { c: 'c' };
space.inner.b.d = 'd';
const alias = space.inner;
alias.e = 'e';
function later() {
  space.two = 2;
  alias.f = 'f';
  space.inner.b.g = 'g';
}
check('before', all(space), 'one,inner');
later();
later();
if (space.never) space.never2 = space.never3 = 1;
check('space', all(space), 'one,inner,two');
check('inner', all(space.inner), 'a,b,e,f');
check('innermost', all(space.inner.b), 'c,d,g');
check('values', JSON.stringify(space), '{"one":1,"inner":{"a":"a","b":{"c":"c","d":"d","g":"g"},"e":"e","f":"f"},"two":2}');

// the constructor, called or not
for (const make of [ () => Object(), () => new Object(), () => new Object(undefined), () => Object(null) ]) {
  const o = make();
  check('no keys', all(o), '');
  check('prototype', Object.getPrototypeOf(o), Object.prototype);
  for (let i = 0; i < 9; i++) o['k' + i] = i;
  check('nine keys', all(o), 'k0,k1,k2,k3,k4,k5,k6,k7,k8');
}
const given = {};
check('given', Object(given), given);

// keys that repeat, in every order
const block = (swap, x) => {
  const p = { x, y: 1 };
  p.x = 'x';
  p.z = p.y;
  if (swap) p.w = 0;
  const q = {};
  q.a = q.b = q.a = x;
  let r, s;
  r = {}, r.a = 1, r.b = 2, s = { r }, s.r.c = 3, s.t = s;
  r = { again: 1 };
  r.b = 2;
  return [ all(p), all(q), all(r), all(s), all(s.r) ].join(' ');
};
for (let i = 0; i < 3; i++) {
  check('block', block(false, i), 'x,y,z a,b again,b r,t a,b,c');
  check('block with w', block(true, i), 'x,y,z,w a,b again,b r,t a,b,c');
}

// indexes, computed keys, accessors, deleted keys and a changed prototype between them
const mixed = {};
mixed.b = 1;
mixed[2] = 2;
mixed['a'] = 3;
mixed[Symbol.iterator] = 4;
mixed[1] = 5;
Object.defineProperty(mixed, 'got', { get: () => 6, enumerable: false });
delete mixed.b;
mixed.b = 7;
Object.setPrototypeOf(mixed, { up: 8 });
mixed.last = mixed.up;
check('mixed', all(mixed), '1,2,a,got,b,last,Symbol(Symbol.iterator)');
check('mixed values', `${Object.values(mixed)} ${mixed.got} ${mixed[Symbol.iterator]}`, '5,2,3,7,8 6 4');

// more than objects have as a shape
const many = {};
many.m0 = 0; many.m1 = 1; many.m2 = 2; many.m3 = 3; many.m4 = 4; many.m5 = 5; many.m6 = 6; many.m7 = 7; many.m8 = 8; many.m9 = 9;
many.m10 = 10; many.m11 = 11; many.m12 = 12; many.m13 = 13; many.m14 = 14; many.m15 = 15; many.m16 = 16; many.m17 = 17; many.m18 = 18; many.m19 = 19;
many.m20 = 20; many.m21 = 21; many.m22 = 22; many.m23 = 23; many.m24 = 24; many.m25 = 25; many.m26 = 26; many.m27 = 27; many.m28 = 28; many.m29 = 29;
many.m30 = 30; many.m31 = 31; many.m32 = 32; many.m33 = 33; many.m34 = 34; many.m35 = 35; many.m36 = 36; many.m37 = 37; many.m38 = 38; many.m39 = 39;
many.m40 = 40; many.m41 = 41; many.m42 = 42; many.m43 = 43; many.m44 = 44; many.m45 = 45; many.m46 = 46; many.m47 = 47; many.m48 = 48; many.m49 = 49;
many.m50 = 50; many.m51 = 51; many.m52 = 52; many.m53 = 53; many.m54 = 54; many.m55 = 55; many.m56 = 56; many.m57 = 57; many.m58 = 58; many.m59 = 59;
many.m60 = 60; many.m61 = 61; many.m62 = 62; many.m63 = 63; many.m64 = 64; many.m65 = 65; many.m66 = 66; many.m67 = 67; many.m68 = 68; many.m69 = 69;
const manyKeys = all(many);
check('many', manyKeys, Array.from({ length: 70 }, (_, i) => 'm' + i).join());
check('many values', Object.values(many).join(), Array.from({ length: 70 }, (_, i) => i).join());
const half = { m0: 0 };
half.m1 = 1; half.m2 = 2; half.m3 = 3; half.m4 = 4; half.m5 = 5; half.m6 = 6; half.m7 = 7; half.m8 = 8; half.m9 = 9; half.m10 = 10;
half.m11 = 11; half.m12 = 12; half.m13 = 13; half.m14 = 14; half.m15 = 15; half.m16 = 16; half.m17 = 17; half.m18 = 18; half.m19 = 19; half.m20 = 20;
half.m21 = 21; half.m22 = 22; half.m23 = 23; half.m24 = 24; half.m25 = 25; half.m26 = 26; half.m27 = 27; half.m28 = 28; half.m29 = 29; half.m30 = 30;
half.m31 = 31; half.m32 = 32; half.m33 = 33; half.m34 = 34; half.m35 = 35; half.m36 = 36; half.m37 = 37; half.m38 = 38; half.m39 = 39; half.m40 = 40;
half.more = 1;
for (let i = 0; i < 30; i++) half['n' + i] = i;
check('half', Object.keys(half).length, 72);
check('half values', `${half.m0} ${half.m40} ${half.more} ${half.n0} ${half.n29}`, '0 40 1 0 29');

// functions and classes
function fn(a, b) {}
fn.one = 1;
fn.two = 2;
fn.three = fn.four = fn.five = fn.six = 3;
check('function', all(fn).replace('arguments,caller,', ''), 'length,name,prototype,one,two,six,five,four,three');
check('own values', `${fn.length} ${fn.name} ${fn.one} ${fn.six} ${typeof fn.prototype}`, '2 fn 1 3 object');
const arrow = () => {};
arrow.a = arrow.b = arrow.c = arrow.d = arrow.e = 1;
check('arrow', all(arrow), 'length,name,e,d,c,b,a');
fn.prototype.m1 = function () { return 'm1'; };
fn.prototype.m2 = function () { return this.m1() + 'm2'; };
check('methods', new fn().m2(), 'm1m2');

class Base {
  static a = 1;
  static b = this.a + 1;
  static #hidden = 'h';
  static hidden() { return this.#hidden; }
  static get c() { return this.b + 1; }
  static ['d' + 1] = 4;
  static { this.e = 5; }
  static name = 'named';
}
Base.f = 6;
class Derived extends Base { static a = 'own'; }
Derived.g = 7;
check('class', all(Base), 'length,name,prototype,hidden,c,a,b,d1,e,f');
check('class values', `${Base.a} ${Base.b} ${Base.c} ${Base.d1} ${Base.e} ${Base.f} ${Base.name} ${Base.hidden()}`, '1 2 3 4 5 6 named h');
check('derived class', `${all(Derived)} ${Derived.a} ${Derived.b} ${Derived.f} ${Derived.g}`, 'length,name,prototype,a,g own 2 6 7');
const makeClass = i => {
  class Local { static one = i; }
  Local.two = i + 1;
  Local.three = i + 2;
  Local.four = i + 3;
  return Local;
};
for (let i = 0; i < 3; i++) check('local class', `${all(makeClass(i))} ${makeClass(i).one} ${makeClass(i).four}`, `length,name,prototype,one,two,three,four ${i} ${i + 3}`);

// from another module
names.fill(names.shared, 'x');
names.shared.here = 'h';
check('shared', all(names.shared), 'start,a,b,c,d,e,here');
check('shared values', Object.values(names.shared).join(), 's,x,x,x,x,x,h');
check('counter', `${all(names.counter)} ${names.counter()} ${names.counter()}`, 'length,name,prototype,count,step,unit 2 4');
