// named properties and prototypes of built-in things are like those of plain objects, also where one place sees all of them
'use strict';
const kinds = {
  bytes: () => new Uint8Array([ 7, 8 ]),
  clamped: () => new Uint8ClampedArray(3),
  floats: () => new Float64Array(2).subarray(1),
  tracking: () => new Int16Array(new ArrayBuffer(8, { maxByteLength: 16 })),
  view: () => new DataView(new ArrayBuffer(8)),
  buffer: () => new ArrayBuffer(8),
  map: () => new Map([ [ 1, 2 ] ]),
  set: () => new Set([ 1 ]),
  weakMap: () => new WeakMap(),
  weakSet: () => new WeakSet(),
  weakRef: () => new WeakRef(kinds),
  date: () => new Date(5),
  regexp: () => /a/g,
  error: () => new RangeError('message'),
  promise: () => Promise.resolve(1),
  number: () => new Number(5),
  boolean: () => new Boolean(false),
  text: () => new String('ab'),
  list: () => [ 1, 2 ],
  empty: () => [],
  fn: () => function () {},
  arrow: () => () => 1,
  generator: () => (function* () { yield 1; })(),
  entries: () => [ 1 ].entries(),
  keys: () => new Map([ [ 1, 2 ] ]).keys(),
};
const names = [ 'alpha', 'beta', 'gamma', 'delta' ];
const read = [ o => o.alpha, o => o.beta, o => o.gamma, o => o.delta ];
const write = [ (o, v) => { o.alpha = v; }, (o, v) => { o.beta = v; }, (o, v) => { o.gamma = v; }, (o, v) => { o.delta = v; } ];
const call = [ o => o.alpha(3), o => o.beta(3), o => o.gamma(3), o => o.delta(3) ];
const add = [ o => o.alpha += 1, o => o.beta += 1, o => o.gamma += 1, o => o.delta += 1 ];
const has = [ o => 'alpha' in o, o => 'beta' in o, o => 'gamma' in o, o => 'delta' in o ];
const drop = [ o => delete o.alpha, o => delete o.beta, o => delete o.gamma, o => delete o.delta ];

let seed = 5;
const random = n => {
  seed = (seed * 48271) % 2147483647;
  return seed % n;
};
let me = null, stored = [];
const show = x => typeof x === 'function' ? 'function ' + x.id : x === me ? 'me' : typeof x === 'object' && x !== null ? Object.keys(x).map(k => k + '=' + show(x[k])).join() : typeof x + String(x);
const run = (o, f) => {
  me = o;
  stored = [];
  let out;
  try { out = show(f(o)); } catch (e) { out = e.name; }
  return out + stored.join();
};
const method = id => {
  const f = function (x) { return this === me ? id + x : 'other'; };
  f.id = id;
  return f;
};
const getter = id => function () { return this === me ? id : 'other'; };
const setter = id => function (v) { stored.push(this === me ? id : 'other', show(v)); };
const value = i => i % 5 === 0 ? 'text' + i : i % 5 === 1 ? i / 2 : i % 5 === 2 ? method(i) : i % 5 === 3 ? null : i;
const descriptor = i => {
  const kind = random(6), rest = { enumerable: random(2) === 0, configurable: random(5) !== 0 };
  if (kind === 0) return { get: getter(i), ...rest };
  if (kind === 1) return { get: getter(i), set: setter(i), ...rest };
  if (kind === 2) return { set: setter(i), ...rest };
  return { value: value(i), writable: kind !== 3, ...rest };
};

const makePrototypes = () => {
  const base = { delta: 'base' }, middle = Object.create(base), top = Object.create(middle), other = { beta: 'other' };
  return [ base, middle, top, other, class { alpha() { return this === me; } get gamma() { return 'class'; } }.prototype ];
};
let garbage = null, failed = 0;
for (const kind in kinds) {
  let prototypes = makePrototypes(), things = [], plain = [];
  for (let i = 0; i < 4000; i++) {
    const at = random(6), key = random(4), what = random(24);
    if (things[at] === undefined || what === 0 && random(4) === 0) {
      things[at] = kinds[kind]();
      plain[at] = {};
      if (random(3) !== 0) {
        const p = prototypes[random(prototypes.length)];
        Object.setPrototypeOf(things[at], p);
        Object.setPrototypeOf(plain[at], p);
      }
    }
    if (random(1500) === 0) prototypes = makePrototypes();
    let f;
    if (what < 8) f = read[key];
      else if (what < 12) { const v = value(i); f = o => write[key](o, v); }
      else if (what === 12) f = call[key];
      else if (what === 13) f = add[key];
      else if (what === 14) f = has[key];
      else if (what === 15) f = drop[key];
      else if (what === 16) { const d = descriptor(i); f = o => Object.defineProperty(o, names[key], d) === o; }
      else if (what === 17) f = o => Object.getOwnPropertyDescriptor(o, names[key]);
      else if (what === 18) f = o => Object.keys(o).filter(x => names.includes(x)).join() + Object.hasOwn(o, names[key]);
      else if (what === 19) { const p = random(9) === 0 ? null : prototypes[random(prototypes.length)]; f = o => Object.setPrototypeOf(o, p) === o && Object.getPrototypeOf(o) === p; }
      else if (what === 20) {
        const p = prototypes[random(prototypes.length)], d = descriptor(i);
        if (random(3) === 0) try { delete p[names[key]]; } catch {}
          else try { Object.defineProperty(p, names[key], d); } catch {}
        f = read[key];
      } else if (what === 21) f = random(12) === 0 && kind !== 'tracking' ? o => Object.isExtensible(Object.preventExtensions(o)) : read[key];
      else if (what === 22) { const v = value(i); f = o => Reflect.set(o, names[key], v); }
      else { garbage = [ garbage?.[0], new Uint8Array(100), { i } ]; f = o => o[names[key]]; }
    const state = seed;
    const actual = run(things[at], f);
    seed = state;
    const expected = run(plain[at], f);
    if (actual !== expected && failed++ < 10) console.log(`${kind}, step ${i}, ${what} ${names[key]}: ${actual}, expected ${expected}`);
  }
}
if (failed > 0) throw new Error(failed + ' steps failed');

const same = (actual, expected, what) => {
  if (!Object.is(actual, expected)) throw new Error(`${what}: ${String(actual)}, expected ${String(expected)}`);
};

// classes of built-in things, their fields, getters and methods
class Tagged extends Uint8Array {
  constructor(n, tag) { super(n); this.tag = tag; }
  get twice() { return this.tag * 2; }
  describe() { return this.length + ':' + this.tag; }
  fill(x) { return super.fill(x + 1); }
}
class Recent extends Map {
  constructor(max) { super(); this.max = max; this.asked = 0; }
  get(k) {
    this.asked++;
    const v = super.get(k);
    if (v !== undefined) { this.delete(k); super.set(k, v); }
    return v;
  }
  set(k, v) {
    super.set(k, v);
    if (this.size > this.max) this.delete(this.keys().next().value);
    return this;
  }
}
class Loud extends Recent { get size() { return super.size + 0; } set(k, v) { return super.set(k + '!', v); } }
class Stack extends Array { get top() { return this[this.length - 1]; } push(x) { return super.push(x, x); } }
class Failure extends Error { constructor(m) { super(m); this.code = m.length; } get long() { return this.name + this.code; } }
const describe = x => x.describe?.() ?? x.tag;
for (let i = 0; i < 200; i++) {
  const t = new Tagged(3, i), plain = new Uint8Array(3);
  same(describe(t), '3:' + i, 'method of a class');
  same(describe(plain), undefined, 'without that method');
  same(describe({ tag: i }), i, 'plain object there');
  same(t.twice, i * 2, 'getter');
  t.tag = i + 1;
  same(t.twice, i * 2 + 2, 'getter after a write');
  same(t.fill(i & 7)[2], (i & 7) + 1, 'overridden');
  same(plain.fill(i & 7)[2], i & 7, 'not overridden');
}
const recent = [ new Recent(3), new Loud(3) ];
let log = '';
for (let i = 0; i < 300; i++) {
  const r = recent[i & 1];
  r.set('k' + i % 7, i);
  log += r.get('k' + i % 5) ?? r.get('k' + i % 5 + '!') ?? '-';
  log += r.size;
}
same(log.length + ' ' + recent[0].asked + ' ' + recent[1].asked + ' ' + [ ...recent[1].keys() ].join(), '764 249 300 k1!,k3!,k5!', 'maps of a class');
const stack = new Stack();
for (let i = 0; i < 50; i++) { stack.push(i); same(stack.top, i, 'array of a class'); }
same(stack.length, 100, 'length of an array of a class');
for (let i = 0; i < 50; i++) same(new Failure('x'.repeat(i)).long, 'Error' + i, 'error of a class');

// names of the language as own properties
const own = new Map([ [ 'a', 1 ] ]), others = new Map([ [ 'a', 2 ] ]);
const size = m => m.size, get = m => m.get('a');
for (let i = 0; i < 20; i++) {
  same(size(own) + get(own) + size(others) + get(others), 5, 'before');
}
own.get = k => k + '?';
for (let i = 0; i < 20; i++) {
  same(get(own), 'a?', 'own method');
  same(size(own) + size(others), 2, 'size next to it');
  same(get(others), 2, 'method next to it');
}
same(delete own.get, true, 'delete');
same(get(own), 1, 'method again');
const re = /b/g;
re.note = 1;
same(re.test('abab') && re.lastIndex, 2, 'lastIndex');
re.lastIndex = 3;
same(re.lastIndex + ',' + re.exec('abab').index + ',' + re.lastIndex, '3,3,4', 'lastIndex written');
same([ re, /c/g ].map(r => { r.lastIndex += 1; return r.lastIndex; }).join(), '5,1', 'lastIndex of both');

// a method in front of one of the language
const hot = x => x.at(0);
const bytes = [ new Uint8Array([ 5 ]), new Tagged(1, 0) ];
for (let i = 0; i < 20; i++) same(hot(bytes[i & 1]), i & 1 ? 0 : 5, 'at');
Tagged.prototype.at = () => 'front';
for (let i = 0; i < 20; i++) same(hot(bytes[i & 1]), i & 1 ? 'front' : 5, 'in front');
delete Tagged.prototype.at;
for (let i = 0; i < 20; i++) same(hot(bytes[i & 1]), i & 1 ? 0 : 5, 'gone again');

// prototypes with more properties than a shape has, their names made while the program runs
const late = String(Date.now()).slice(99), mark = Symbol('mark');
const reads = [ o => o.many7, o => o.many80, o => o[mark], o => o.none ], called = o => o.many80(2);
for (const kind in { plain: 0, ...kinds }) {
  const make = kinds[kind] ?? (() => ({})), near = {}, between = Object.create(near), things = [ make(), make(), make(), make() ];
  for (let i = 0; i < 90; i++) near['many' + i + late] = i;
  near[mark] = 'symbol';
  const [ first, second, third, wide ] = things;
  second.own = 1;
  for (let i = 0; i < 90; i++) wide['own' + i + late] = i;
  for (const x of things) Object.setPrototypeOf(x, x === third ? between : near);
  const check = (what, ...expected) => {
    for (let n = 0; n < 3; n++) for (const x of things) for (let i = 0; i < 4; i++) {
      const e = expected[i];
      same(reads[i](x), typeof e === 'function' ? e(x) : e, `${what}, ${i} of ${kind} ${things.indexOf(x)}`);
    }
  };
  check('found', 7, 80, 'symbol');
  near.many80 = 'text';
  near[mark] = null;
  check('written', 7, 'text', null);
  delete near.many7;
  check('deleted', undefined, 'text', null);
  near['many7' + late] = 8;
  near.none = 9;
  check('added', 8, 'text', null, 9);
  delete near.none;
  Object.defineProperty(near, 'many7', { configurable: true, get() { return things.indexOf(this); } });
  check('getter', x => things.indexOf(x), 'text', null);
  Object.defineProperty(near, 'many7', { value: 'value' });
  second.many80 = 2;
  between.many80 = 3;
  between[mark] = 4;
  check('in front', 'value', x => x === second ? 2 : x === third ? 3 : 'text', x => x === third ? 4 : null);
  delete second.many80;
  delete between.many80;
  near.many80 = function (n) { return things.indexOf(this) * n; };
  for (let n = 0; n < 3; n++) for (const x of things) same(called(x), things.indexOf(x) * 2, 'method of ' + kind);
  for (const x of things) Object.setPrototypeOf(x, { many7: 'other' });
  check('other prototype', 'other', undefined, undefined);
}
console.log('ok');
