// for...in: which keys, in which order, and what happens to them on the way
const check = (got, want, what) => { if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };
const walk = o => { let s = ''; for (const k in o) s += k + '=' + o[k] + ' '; return s; };
const names = o => { const list = []; for (const k in o) list.push(k); return list.join(); };
const dictionary = o => { o.gone = 1; o.last = 1; delete o.gone; delete o.last; return o; };

// each shape twice: with a layout and as a dictionary
for (const make of [ o => o, dictionary ]) for (let round = 0; round < 2; round++) {
  check(walk(make({ a: 1, b: 'x', c: null, d: undefined, e: true, f: 1.5, g: [ 1, 2 ], h: 1n })), 'a=1 b=x c=null d=undefined e=true f=1.5 g=1,2 h=1 ', 'values');
  check(walk(make({ b: 1, 1: 2, a: 3, 0: 4, '01': 5, 10: 6, 9: 7 })), '0=4 1=2 9=7 10=6 b=1 a=3 01=5 ', 'indexes first');
  check(walk(make({ 'ä': 1, 'κλ': 2, 'a key with more than eight': 3, '': 4 })), 'ä=1 κλ=2 a key with more than eight=3 =4 ', 'texts');
  check(walk(make({ a: 1, [Symbol('q')]: 2, b: 3 })), 'a=1 b=3 ', 'symbols');
  check(walk(make({ p: 1, get q() { return this.p + 1; }, r: 3 })), 'p=1 q=2 r=3 ', 'getters');
  check(walk(make({})), '', 'empty');
  const hidden = make({ a: 1 });
  Object.defineProperty(hidden, 'hid', { value: 1, enumerable: false, configurable: true });
  hidden.b = 2;
  check(walk(hidden), 'a=1 b=2 ', 'not enumerable');
  const many = make({});
  let want = 0;
  for (let i = 0; i < 100; i++) want += many['key' + i] = i;
  let sum = 0;
  for (const k in many) sum += many[k];
  check(sum, want, 'many');
}

{
  // no objects
  check(walk(null) + walk(undefined) + walk(5) + walk(true) + walk(Symbol()), '', 'no objects');
  check(walk('héy'), '0=h 1=é 2=y ', 'string');
  check(walk(new String('ab')), '0=a 1=b ', 'string object');
  check(walk(new Uint8Array([ 7, 8 ])), '0=7 1=8 ', 'typed array');
  (function () { check(walk(arguments), '0=4 1=5 ', 'arguments'); })(4, 5);
  const f = () => {};
  f.x = 1;
  check(walk(f), 'x=1 ', 'function');
  class C { static s = 1; static m() {} t = 2; }
  check(walk(C) + walk(new C()), 's=1 t=2 ', 'class');
}

{
  // arrays: holes, other keys, changes on the way, also again after someone asked for its prototype
  const a = [ 5, , 7 ];
  for (let i = 0; i < 3; i++) {
    check(walk(a), '0=5 2=7 ', 'array');
    check(Object.keys(a).join(), '0,2', 'array');
    check(Object.getPrototypeOf(a), Array.prototype, 'array');
    check(a instanceof Array && !(a instanceof Map), true, 'array');
  }
  a.extra = 'e';
  check(walk(a), '0=5 2=7 extra=e ', 'array');
  a[1] = 6;
  check(walk(a), '0=5 1=6 2=7 extra=e ', 'array');
  const b = [ 1, 2, 3, 4, 5 ];
  let s = '';
  for (const k in b) { s += k + b[k] + ' '; if (k === '1') b.pop(); if (k === '2') delete b[3]; }
  check(s, '01 12 23 ', 'shorter array');
  s = '';
  for (const k in b) { s += k; b.push(9); }
  check(s, '012', 'longer array');
  const proto = Object.setPrototypeOf([ 1 ], { up: 2 });
  check(walk(proto), '0=1 up=2 ', 'array with another prototype');
  check(proto instanceof Array, false, 'array with another prototype');
  Array.prototype.everywhere = 1;
  check(names([ 1, 2 ]), '0,1,everywhere', 'Array.prototype');
  delete Array.prototype.everywhere;
  check(names([ 1, 2 ]), '0,1', 'Array.prototype');
  Array.prototype[1] = 'up';
  check(walk([ 1 ]), '0=1 1=up ', 'Array.prototype');
  delete Array.prototype[1];
  check(walk([ 1 ]), '0=1 ', 'Array.prototype');
}

{
  // objects that grow, before the loop and in it
  for (const n of [ 1, 4, 5, 9, 33, 63, 64, 65 ]) {
    const o = {};
    let want = '', s = '';
    for (let i = 0; i < n; i++) { o['k' + i] = i; want += `k${i}=${i} `; }
    check(walk(o), want, 'grown');
    for (const k in o) { o['n' + k] = 1; o[k] *= 2; s += k + '=' + o[k] / 2 + ' '; }
    check(s, want, 'growing');
    check(names(o).split(',').length, 2 * n, 'growing');
  }
}

{
  // changed, deleted and added keys
  for (const make of [ o => o, dictionary ]) {
    let o = make({ a: 1, b: 2, c: 3, d: 4 }), s = '';
    for (const k in o) { s += k + o[k]; delete o.c; }
    check(s, 'a1b2d4', 'deleted');
    o = make({ a: 1, b: 2, c: 3 });
    s = '';
    for (const k in o) { s += k + o[k]; delete o.c; }
    check(s, 'a1b2', 'last deleted');
    o = make({ a: 1, b: 2, c: 3 });
    s = '';
    for (const k in o) { s += k + o[k]; delete o[k]; }
    check(s + names(o), 'a1b2c3', 'all deleted');
    o = make({ a: 1, b: 2 });
    s = '';
    for (const k in o) { s += k + o[k]; o[k + k] = 1; }
    check(s + ' ' + names(o), 'a1b2 a,b,aa,bb', 'added');
    o = make({ a: 1, b: 2, c: 3 });
    s = '';
    for (const k in o) { s += k + o[k]; o.b = 7; o.c = 'c'; }
    check(s, 'a1b7cc', 'changed');
    o = make({ a: 1, b: 2, c: 3 });
    s = '';
    for (const k in o) { s += k + o[k]; if (k === 'a') { delete o.b; delete o.c; o.c = 5; } }
    check(s, 'a1c5', 'deleted and added again');
    o = make({ a: 1, b: 2, c: 3 });
    s = '';
    for (const k in o) { s += k + o[k]; if (k === 'a') { const c = o.c; delete o.c; o.other = c; } }
    check(s, 'a1b2', 'another key in its place');
    o = make({ a: 1, b: 2, c: 3 });
    s = '';
    for (const k in o) { s += k + o[k]; if (k === 'a') Object.defineProperty(o, 'b', { get: () => 'g', enumerable: true }); }
    check(s, 'a1bgc3', 'became a getter');
    o = make({ a: 1, b: 2 });
    s = '';
    for (const k in o) { s += o[k]; o = { b: 9, a: 8 }; }
    check(s, '19', 'another object');
    o = make({ a: 1, b: 2, c: 3 });
    s = '';
    for (let k in o) { k = 'c'; s += o[k]; }
    check(s, '333', 'another key');
  }
}

{
  // asked for first, which leaves the object and the key what they are unless they change
  const has = Object.prototype.hasOwnProperty, isOwn = (o, k) => has.call(o, k) && o[k] !== 0;
  for (const make of [ o => o, dictionary ]) for (let round = 0; round < 2; round++) {
    let o = make(Object.assign(Object.create({ up: 1 }), { a: 1, b: 2, c: 0 })), s = '';
    for (const k in o) if (has.call(o, k)) s += k + o[k];
    for (const k in o) if (isOwn(o, k)) s += k + o[k]; else s += '-' + o[k];
    check(s, 'a1b2c0a1b2-0-1', 'own keys');
    o = make({ a: 1, b: 2, c: 3 });
    s = '';
    for (const k in o) { if (has.call(o, k)) delete o.c; s += k + o[k]; }
    check(s, 'a1b2', 'deleted');
    o = make({ a: 1, b: 2, c: 3 });
    s = '';
    for (const k in o) { if (has.call(o, k)) delete o[k]; s += k + o[k]; }
    check(s, 'aundefinedbundefinedcundefined', 'deleted before it is read');
    o = make({ a: 1, b: 2, c: 3 });
    s = '';
    for (const k in o) { if (has.call(o, k)) o = { b: o.b + 7, a: 8, c: k }; s += o[k]; }
    check(s, '816c', 'another object');
    o = make({ a: 1, b: 2, c: 3 });
    s = '';
    for (let k in o) { if (isOwn(o, k) && k !== 'b') k = 'c'; s += k + o[k]; }
    check(s, 'c3b2c3', 'another key');
  }
}

{
  // inherited keys, seen in time and not twice
  const base = { up: 1, both: 2 }, o = Object.create(base);
  o.own = 3;
  o.both = 4;
  for (let i = 0; i < 2; i++) check(walk(o), 'own=3 both=4 up=1 ', 'inherited');
  delete base.up;
  check(walk(o), 'own=3 both=4 ', 'nothing inherited');
  delete base.both;
  for (let i = 0; i < 2; i++) check(walk(o), 'own=3 both=4 ', 'nothing inherited');
  base.later = 5;
  check(walk(o), 'own=3 both=4 later=5 ', 'inherited later');
  const top = { top: 6 };
  Object.setPrototypeOf(base, top);
  check(walk(o), 'own=3 both=4 later=5 top=6 ', 'another prototype');
  Object.defineProperty(o, 'top', { value: 7, enumerable: false });
  check(walk(o), 'own=3 both=4 later=5 ', 'hidden by one that is not enumerable');
  let s = '';
  for (const k in Object.create({ x: 1, y: 2, z: 3 })) s += k;
  check(s, 'xyz', 'only inherited');
  s = '';
  const p = { x: 1, y: 2 }, c = Object.create(p);
  c.a = 0;
  for (const k in c) { s += k; delete p.y; }
  check(s, 'ax', 'inherited and deleted');
  check(names(Object.create(null)), '', 'no prototype');
}

{
  // instances of several classes in turns, a key on one of their prototypes later
  class A { constructor() { this.x = 1; this.y = 2; } get v() { return 5; } }
  class B extends A { constructor() { super(); this.z = 3; } }
  class C { constructor() { this.w = 4; } }
  const objects = [ new A(), new B(), new C(), new B(), {}, [ 1 ], new A() ];
  const all = () => objects.map(names).join('|');
  for (let i = 0; i < 3; i++) check(all(), 'x,y|x,y,z|w|x,y,z||0|x,y', 'instances');
  C.prototype.later = 1;
  check(all(), 'x,y|x,y,z|w,later|x,y,z||0|x,y', 'instances');
  A.prototype.later = 1;
  for (let i = 0; i < 2; i++) check(all(), 'x,y,later|x,y,z,later|w,later|x,y,z,later||0|x,y,later', 'instances');
  delete C.prototype.later;
  delete A.prototype.later;
  check(all(), 'x,y|x,y,z|w|x,y,z||0|x,y', 'instances');
  Object.prototype.root = 1;
  for (let i = 0; i < 2; i++) check(all(), 'x,y,root|x,y,z,root|w,root|x,y,z,root|root|0,root|x,y,root', 'instances');
  delete Object.prototype.root;
  Object.defineProperty(A.prototype, 'v', { enumerable: true });
  check(walk(objects[1]), 'x=1 y=2 z=3 v=5 ', 'enumerable getter');
  Object.setPrototypeOf(C.prototype, { deep: 1 });
  check(names(objects[2]), 'w,deep', 'another prototype');
}

{
  // prototypes that die, others in their place
  let sum = 0;
  for (let i = 0; i < 30000; i++) {
    const p = i % 7 === 0 ? { q: 1 } : {}, o = Object.create(p);
    o.a = 1;
    let n = 0;
    for (const k in o) n += k === 'q' ? 10 : 1;
    if (n !== (i % 7 === 0 ? 11 : 1)) check(n, i % 7 === 0 ? 11 : 1, 'prototype ' + i);
    sum += n;
  }
  check(sum, 30000 + 10 * Math.ceil(30000 / 7), 'prototypes');
}

{
  // targets, nested loops, leaving early
  const o = { a: { x: 1, y: 2 }, b: { x: 3 }, c: {} };
  let s = '';
  outer: for (const k in o) for (const j in o[k]) { s += k + j + o[k][j]; if (o[k][j] === 3) break outer; }
  check(s, 'ax1ay2bx3', 'nested');
  const to = {}, list = [];
  for (to.key in o) list.push(to.key);
  for (list[list.length] in o);
  check(list.join(), 'a,b,c,a,b,c', 'targets');
  for (var last in o) if (last === 'b') continue;
  check(last, 'c', 'var');
  const fs = [];
  for (const k in o) fs.push(() => k);
  check(fs.map(f => f()).join(), 'a,b,c', 'closures');
  s = '';
  for (const [ first, second ] in { ab: 1, cd: 2 }) s += second + first;
  check(s, 'badc', 'pattern');
  const add = k => typeof k === 'string' && (k + '!').length;
  s = 0;
  for (const k in { ab: 1, 'é€': 2 }) s += add(k);
  check(s, 6, 'keys are strings');
}
