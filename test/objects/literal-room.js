// objects that literals made show how much room the next ones need, big literals are filled in parts, and a bundle's modules
// get their exports from one function: how much room an object has never shows
import { fill, holder } from './modules/room.js';

const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const names = n => Array.from({ length: n }, (_, i) => 'k' + i);
const all = o => Reflect.ownKeys(o).map(String).join();
const same = (name, o, n, start = '') => {
  check(`${name}, ${n} keys`, all(o), [ ...start ].concat(names(n)).join());
  for (let i = 0; i < n; i++) check(`${name}, k${i} of ${n}`, o['k' + i], i);
};

// one site each, by how many keys its objects get: the first few, or later ones, none fits the others
const sizes = [
  [ 0, 0, 5, 5, 5 ], [ 5, 5, 5, 0, 1 ], [ 7, 30, 3, 30, 7, 9 ], [ 20, 20, 1, 20, 21, 22, 23, 24, 25, 26, 27 ], [ 33, 2, 6, 6, 33, 34 ],
  [ 1, 40, 40, 2 ], [ 64, 65, 64, 3 ], [ 200, 1, 5, 5, 200 ], [ 32, 32, 33, 32, 31 ], [ 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17 ]
];
const makers = () => [
  () => ({}), () => ({ a: 'a' }), () => ({ a: 'a', b: 'b', c: 'c', d: 'd', e: 'e' }), () => { const o = {}; o.a = 'a'; return o; },
  () => ({ ...{ a: 'a', b: 'b' } }), () => ({ a: 'a', ...{ b: 'b', c: 'c' } }), () => ({ a: 'a', get b() { return 'b'; } })
];
const starts = [ '', 'a', 'abcde', 'a', 'ab', 'abc', 'ab' ];
const kept = [];
for (const list of sizes) {
  for (let round = 0; round < 3; round++) {
    // the same functions in each round and for each list, so sites see all sizes too
    makers().forEach((make, which) => {
      for (const n of list) {
        const o = make();
        for (let i = 0; i < n; i++) o['k' + i] = i;
        same(`maker ${which}`, o, n, starts[which]);
        for (const x of starts[which]) check('start', o[x], x);
        kept.push([ `kept from ${which}`, o, n, starts[which] ]);
      }
    });
  }
}

// a copy of a copy: the site makes the inner objects while the outer ones are filled
const copy = x => {
  if (x === null || typeof x !== 'object') return x;
  const out = Array.isArray(x) ? [] : {};
  for (const key in x) out[key] = copy(x[key]);
  return out;
};
const nested = { a: { b: { c: 1, d: [ { e: 2 }, { f: 3, g: 4, h: 5, i: 6, j: 7, k: 8 } ] }, l: 9, m: 10, n: 11, o: 12 }, p: 13, q: null, r: undefined };
const text = JSON.stringify(nested);
for (let i = 0; i < 5; i++) {
  check('copy', JSON.stringify(copy(nested)), text);
  check('undefined copied', 'r' in copy(nested), true);
}

// objects whose first one is gone when the next ones grow
let garbage = 0;
const grow = n => {
  const o = {};
  for (let i = 0; i < n; i++) o['k' + i] = i;
  return o;
};
grow(2);
for (let i = 0; i < 100000; i++) garbage += Object.keys(grow(i % 100 === 0 ? 11 : 2)).length;
check('garbage', garbage, 209000);

// sites whose objects change, often enough that what they learned is wrong in between
const phases = [ () => ({}), () => ({ a: 'a' }), () => { const o = {}; o.a = 'a'; return o; }, () => ({ a: 'a', ...{} }) ];
phases.forEach((make, which) => {
  let sum = 0, want = 0;
  const start = which === 0 ? '' : 'a';
  for (const n of [ 20, 1, 20, 0, 5, 40, 2, 9 ]) {
    for (let i = 0; i < 2500; i++) {
      const o = make(), size = i % 7 === 6 ? 3 : n;
      for (let j = 0; j < size; j++) o['k' + j] = j;
      if (size > 0) sum += o['k' + (size - 1)];
      want += size > 0 ? size - 1 : 0;
      if (i % 500 === 0) kept.push([ `kept from phase ${which}`, o, size, start ]);
    }
  }
  check(`phases of ${which}`, sum, want);
});
for (const [ name, o, n, start ] of kept) same(name, o, n, start);

// what happens to the first object is not what the others are
const site = () => ({ first: 1 });
const touched = [ o => Object.freeze(o), o => Object.setPrototypeOf(o, { up: 1 }), o => { delete o.first; }, o => { Object.defineProperty(o, 'first', { get: () => 2 }); } ];
for (const touch of touched) {
  const local = () => ({ first: 1 });
  for (const make of [ site, local ]) {
    const o = make();
    touch(o);
    for (let i = 0; i < 9; i++) try { o['k' + i] = i; } catch {}
    const next = make();
    check('next', all(next), 'first');
    check('next value', next.first, 1);
    check('next prototype', Object.getPrototypeOf(next), Object.prototype);
    next.second = 2;
    check('next keys', all(next), 'first,second');
  }
}

// filled by another module
for (let i = 0; i < 6; i++) {
  same('filled elsewhere', fill({}, 12), 12);
  same('held elsewhere', holder(12).inner, 12);
  same('smaller', holder(3).inner, 3);
}

// more properties than one part has, with room for the later ones
const table = {
  a0: 0, a1: 1, a2: 2, a3: 3, a4: 4, a5: 5, a6: 6, a7: 7, a8: 8, a9: 9, b0: 10, b1: 11, b2: 12, b3: 13, b4: 14, b5: 15, b6: 16, b7: 17, b8: 18, b9: 19,
  c0: 20, c1: 21, c2: 22, c3: 23, c4: 24, c5: 25, c6: 26, c7: 27, c8: 28, c9: 29, d0: 30, d1: 31, d2: 32, d3: 33, d4: 34, d5: () => table.d4, d6: { d: 36 }, d7: [ 37 ]
};
const readTable = () => table.a0 + table.d1 + table.d5() + table.d6.d + table.d7[0];
for (let i = 0; i < 3; i++) check('table', readTable(), 138);
check('its keys', Object.keys(table).length, 38);
table.later = 1;
table.d5 = () => 100;
for (let i = 0; i < 3; i++) check('changed table', readTable() + table.later, 205);
check('its last keys', Object.keys(table).slice(-3).join(), 'd6,d7,later');
// twice the same key, in both parts
const again = {
  x: 0, a1: 1, a2: 2, a3: 3, a4: 4, a5: 5, a6: 6, a7: 7, a8: 8, a9: 9, b0: 10, b1: 11, b2: 12, b3: 13, b4: 14, b5: 15, b6: 16, b7: 17, b8: 18, b9: 19,
  c0: 20, c1: 21, c2: 22, c3: 23, c4: 24, c5: 25, c6: 26, c7: 27, c8: 28, c9: 29, d0: 30, d1: 31, d2: 32, d3: 33, x: 'last', 5: 'index'
};
check('repeated key', again.x, 'last');
check('order', Object.keys(again).slice(0, 2).join() + Object.keys(again).length, '5,x35');
// too many for a shape
const huge = {
  a0: 0, a1: 1, a2: 2, a3: 3, a4: 4, a5: 5, a6: 6, a7: 7, a8: 8, a9: 9, b0: 10, b1: 11, b2: 12, b3: 13, b4: 14, b5: 15, b6: 16, b7: 17, b8: 18, b9: 19,
  c0: 20, c1: 21, c2: 22, c3: 23, c4: 24, c5: 25, c6: 26, c7: 27, c8: 28, c9: 29, d0: 30, d1: 31, d2: 32, d3: 33, d4: 34, d5: 35, d6: 36, d7: 37, d8: 38, d9: 39,
  e0: 40, e1: 41, e2: 42, e3: 43, e4: 44, e5: 45, e6: 46, e7: 47, e8: 48, e9: 49, f0: 50, f1: 51, f2: 52, f3: 53, f4: 54, f5: 55, f6: 56, f7: 57, f8: 58, f9: 59,
  g0: 60, g1: 61, g2: 62, g3: 63, g4: 64, g5: 65, g6: 66, g7: 67
};
huge.later = 68;
check('huge', Object.values(huge).join(), Array.from({ length: 69 }, (_, i) => i).join());

// what bundlers make of CommonJS modules
const wrap = (body, module) => () => (module || body((module = { exports: {} }).exports, module), module.exports);
const small = wrap(exports => { exports.one = 1; });
const large = wrap(exports => {
  Object.defineProperty(exports, '__esModule', { value: true });
  exports.a = exports.b = exports.c = undefined;
  exports.a = () => exports.b() + small().one;
  exports.b = () => exports.c;
  exports.c = 2;
  exports.d = exports.e = exports.f = exports.g = exports.h = 3;
  exports.default = exports.a;
});
const own = wrap((exports, module) => { module.exports = { a: large().a, own: true }; });
const looped = wrap(exports => { for (let i = 0; i < 70; i++) exports['k' + i] = i; });
for (let i = 0; i < 3; i++) {
  check('small', all(small()), 'one');
  check('large', all(large()), '__esModule,c,b,a,h,g,f,e,d,default');
  check('called', large().default() + own().a() + large().h, 9);
  check('replaced', all(own()), 'a,own');
  same('looped', looped(), 70);
}
const registry = {};
const load = id => (registry[id] ??= { id, loaded: false, exports: {} });
for (let i = 0; i < 4; i++) {
  const module = load(i % 2);
  module.exports['from' + i] = i;
  module.loaded = true;
}
check('registry', JSON.stringify(registry), '{"0":{"id":0,"loaded":true,"exports":{"from0":0,"from2":2}},"1":{"id":1,"loaded":true,"exports":{"from1":1,"from3":3}}}');
