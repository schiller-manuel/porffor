// what objects of literals look like is known before the program runs: objects that got the same properties in another way,
// and what becomes of either later, go on from there
import { make as makeElsewhere, more as moreElsewhere } from './modules/literals.js';

const check = (got, want, name) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const copy = s => s.split('').join('');
const short = s => { let h = 0; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return h; };
const text = o => Reflect.ownKeys(o).map(k => `${String(k)}=${String(o[k])}`).join();

const makers = {
  none: () => ({}),
  one: i => ({ a: i }),
  pair: i => ({ a: i, b: i + 1 }),
  text: i => ({ a: i, b: i + 1, c: 'c' + i }),
  other: i => ({ a: i, b: i + 1, d: i * 2 }),
  both: i => ({ a: i, b: i + 1, c: 'c' + i, d: i * 2 }),
  turned: i => ({ b: i, a: i + 1 }),
  nine: i => ({ one: i, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 }),
  eleven: i => ({ one: i, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11 }),
  twelve: i => ({ one: i, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }),
  more: i => ({ one: i, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, a: 13, b: 14, c: 15, d: 16, e: 17 }),
  places: i => ({ 3: 'c', 1: 'a', x: i }),
  between: i => ({ x: i, 7: 'seven', y: 1, 2: 'two', z: 3 }),
  // these have the same hash, see porf_key_hash
  alike: i => ({ ndac: i, rlkc: i + 1 }),
  alikeLater: i => ({ a: i, uyrc: 1, b: 2, mwtc: 3, c: 4 }),
  first: i => ({ xyda: i }),
  second: i => ({ jcae: i }),
  most: i => ({
    k0: i, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: 7, k8: 8, k9: 9, k10: 10, k11: 11, k12: 12, k13: 13, k14: 14, k15: 15, k16: 16,
    k17: 17, k18: 18, k19: 19, k20: 20, k21: 21, k22: 22, k23: 23, k24: 24, k25: 25, k26: 26, k27: 27, k28: 28, k29: 29, k30: 30, k31: 31,
    k32: 32, k33: 33, k34: 34, k35: 35, k36: 36, k37: 37, k38: 38, k39: 39, k40: 40, k41: 41, k42: 42, k43: 43, k44: 44, k45: 45, k46: 46,
    k47: 47, k48: 48, k49: 49, k50: 50, k51: 51, k52: 52, k53: 53, k54: 54, k55: 55, k56: 56, k57: 57, k58: 58, k59: 59, k60: 60, k61: 61,
    k62: 62, k63: 63, k64: 64, k65: 65, k66: 66
  }),
  elsewhere: makeElsewhere,
  moreElsewhere
};
// one of each goes through everything that leaves nothing known about the others
const shake = o => {
  Object.defineProperty(o, 'hidden', { value: 1, configurable: true });
  delete o.hidden;
  Object.setPrototypeOf(o, { up: 1 });
  check(o.up, 1, 'prototype');
};
for (const name in makers) shake(makers[name](0));

// the same properties, one after the other and from elsewhere
const ways = {
  literal: o => o,
  named: o => { const to = {}; for (const k of Object.keys(o)) to[copy(k)] = o[k]; return to; },
  spread: o => ({ ...o }),
  assigned: o => Object.assign({}, o),
  parsed: o => JSON.parse(JSON.stringify(o)),
  entries: o => Object.fromEntries(Object.entries(o)),
  defined: o => { const to = {}; for (const k of Object.keys(o)) Object.defineProperty(to, k, { value: o[k], writable: true, enumerable: true, configurable: true }); return to; }
};
// what one of them goes through, none of the others shows
const fates = {
  kept: o => o,
  grown: o => { o.later = 1; o.a = 'a'; o.c = 'c'; o[5] = 'five'; return o; },
  filled: o => { for (let i = 0; i < 20; i++) o['f' + i] = i; return o; },
  without: o => { delete o[Object.keys(o)[0]]; o.last = 'last'; return o; },
  popped: o => { delete o[Object.keys(o).at(-1)]; o.last = 'last'; return o; },
  frozen: o => { Object.freeze(o); check(Reflect.set(o, 'a', 'changed'), false, 'set'); check(Reflect.set(o, 'new', 1), false, 'add'); return o; },
  sealed: o => { Object.seal(o); check(Reflect.set(o, 'new', 1), false, 'add'); return o; },
  closed: o => Object.preventExtensions(o),
  hidden: o => { for (const k of Object.keys(o).slice(0, 2)) Object.defineProperty(o, k, { enumerable: false }); return o; },
  getter: o => Object.defineProperty(o, 'a', { get: () => 'got', enumerable: true, configurable: true }),
  heir: o => Object.setPrototypeOf(o, { inherited: 'yes', a: 'up' }),
  alone: o => Object.setPrototypeOf(o, null)
};
const named = o => [ o.a, o.b, o.c, o.d, o.one, o.twelve, o.x, o.ndac, o.rlkc, o.uyrc, o.mwtc, o.xyda, o.jcae, o.k0, o.k66, o.later, o.last, o.inherited ].map(String).join();
const asked = [ 'a', 'b', 'c', 'x', 'y', 'one', 'eleven', 'twelve', '1', '2', '3', '7', 'ndac', 'rlkc', 'uyrc', 'mwtc', 'xyda', 'jcae', 'k0', 'k63', 'k64', 'k66', 'later', 'last' ];
const told = o => `${text(o)} ${named(o)} ${asked.map(k => `${+(k in o)}${+Object.hasOwn(o, copy(k))}${String(o[copy(k)])}`)} ${Object.isFrozen(o)} ${Object.isSealed(o)}`;

for (const name in makers) for (const fate in fates) {
  let want = null;
  for (const way in ways) {
    const before = makers[name](1), o = fates[fate](ways[way](makers[name](1)));
    const got = told(o);
    if (want === null) { want = got; console.log(name, fate, short(got)); }
    check(got, want, `${name} ${fate} ${way}`);
    // the others of the literal stay as they were
    check(text(makers[name](1)), text(before), `${name} after ${fate} ${way}`);
  }
}

// more layouts than the program starts with
const many = [];
for (let i = 0; i < 1500; i++) {
  const o = i % 2 ? makers.pair(i) : makers.twelve(i);
  o['n' + i] = i;
  o['m' + i % 700] = -i;
  many.push(o);
}
let garbage = 0;
for (let i = 0; i < 300000; i++) garbage += [ makers.text(i), { i } ].length;
check(garbage, 600000, 'garbage');
for (let i = 0; i < 1500; i++) {
  const o = many[i];
  check(o['n' + i], i, 'n' + i);
  check(o['m' + i % 700], -i, 'm' + i);
  check(Object.keys(o).length, i % 2 ? 4 : 14, 'keys of ' + i);
  check(i % 2 ? o.b : o.twelve, i % 2 ? i + 1 : 12, 'own of ' + i);
}
for (const name in makers) check(text(makers[name](5)), text(ways.named(makers[name](5))), name + ' at the end');
console.log('done');
