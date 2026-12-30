// copies of objects with more keys than shapes are used for give what plain loops do, and stay separate from their source
function check(name, actual, expected) {
  if (actual !== expected) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
const text = v => typeof v === 'function' ? 'function' : typeof v === 'object' && v !== null ? 'object' : String(v);
const show = o => Reflect.ownKeys(o).map(k => {
  const d = Object.getOwnPropertyDescriptor(o, k);
  return String(k) + '=' + ('value' in d ? text(d.value) : 'accessor') + (d.writable ? 'w' : '') + (d.enumerable ? 'e' : '') + (d.configurable ? 'c' : '');
}).join() + (Object.getPrototypeOf(o) === Object.prototype ? '' : ' with a prototype');

const sym = Symbol('s'), sym2 = Symbol('t');
const fill = (o, i, n) => { for (let j = 0; j < n; j++) o['k' + j] = j % 7 ? j : i; return o; };
const ids = (n, i) => { const o = {}; for (let j = 0; j < n; j++) o[1000 + j] = j % 3 ? j : i; return o; };
const without = (o, ...keys) => { for (const k of keys) delete o[k]; return o; };
class Point { constructor(x) { this.x = x; } }
const sources = {
  sixtyFour: i => fill({}, i, 64),
  sixtyFive: i => fill({}, i, 65),
  hundred: i => fill({}, i, 100),
  full: i => fill({}, i, 128),
  many: i => fill({}, i, 1000),
  deleted: i => without(fill({}, i, 130), 'k0', 'k1', 'k64', 'k129'),
  mostlyDeleted: i => without(fill({}, i, 100), ...Array.from({ length: 90 }, (_, j) => 'k' + j)),
  allDeleted: i => without(fill({}, i, 80), ...Array.from({ length: 80 }, (_, j) => 'k' + j)),
  addedAgain: i => Object.assign(without(fill({}, i, 80), 'k3', 'k5'), { k5: 'again', k3: i }),
  hidden: i => Object.defineProperty(Object.defineProperty(fill({}, i, 80), 'k0', { enumerable: false }), 'k2', { writable: false }),
  frozen: i => Object.freeze(fill({}, i, 80)),
  getter: i => Object.defineProperty(fill({}, i, 80), 'k40', { get() { return i; } }),
  hiddenGetter: i => Object.defineProperty(fill({}, i, 80), 'k40', { get() { throw new Error('read'); }, enumerable: false }),
  symbols: i => Object.assign(fill({ [sym]: i }, i, 80), { [sym2]: 2 }),
  ownProto: i => Object.defineProperty(fill({}, i, 80), '__proto__', { value: { i }, writable: true, enumerable: true, configurable: true }),
  appended: i => { const o = fill({ text: '' }, i, 80); for (let j = 0; j < 40; j++) o.text += 'part ' + i; o.k7 += 'a'; return o; },
  wide: i => fill({ 'ключ': i, 'ключ2': 'значение' }, i, 80),
  // converted from a shape
  literal: i => without({ k0: i, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: i, k8: 8, k9: 9, k10: 10, k11: 11, k12: 12, k13: 13, k14: i, k15: 15, k16: 16, k17: 17, k18: 18, k19: 19, k20: 20, k21: i, k22: 22, k23: 23, k24: 24, k25: 25, k26: 26, k27: 27, k28: i, k29: 29, k30: 30, k31: 31, k32: 32, k33: 33, k34: 34, k35: i, k36: 36, k37: 37, k38: 38, k39: 39, k40: 40, k41: 41, k42: i, k43: 43, k44: 44, k45: 45, k46: 46, k47: 47, k48: 48, k49: i, k50: 50, k51: 51, k52: 52, k53: 53, k54: 54, k55: 55, k56: i, k57: 57, k58: 58, k59: 59, k60: 60, k61: 61, k62: 62, k63: i, k64: 64, k65: 65, k66: 66, k67: 67, k68: 68, k69: 69 }, 'k9'),
  fewLeft: i => without({ a: i, b: 2, c: 3, d: 4, k0: 5 }, 'b'),
  parsed: i => JSON.parse('{' + Array.from({ length: 90 }, (_, j) => '"k' + j + '": ' + (i + j)).join() + '}'),
  numbers: i => { const o = {}; for (let j = 80; j > 0; j--) o[j * 3] = j + i; o.k0 = i; return o; },
  ids: i => ids(5, i),
  noIds: i => without(ids(3, i), 1000, 1001, 1002),
  sixteenIds: i => ids(16, i),
  manyIds: i => ids(200, i),
  frozenIds: i => Object.freeze(ids(5, i)),
  manyFrozenIds: i => Object.freeze(ids(200, i)),
  sealedIds: i => Object.seal(ids(20, i)),
  someIds: i => without(ids(40, i), 1000, 1007, 1039),
  hiddenId: i => Object.defineProperty(ids(20, i), 1000, { enumerable: false }),
  constantId: i => Object.defineProperty(ids(20, i), 1003, { writable: false, configurable: false }),
  idGetter: i => Object.defineProperty(ids(20, i), 1003, { get() { return i; } }),
  idTexts: i => { const o = ids(20, i); for (let j = 0; j < 30; j++) o[1004] += 'part ' + i; return o; },
  idsThenNames: i => Object.assign(fill(ids(6, i), i, 12), { [sym]: i }),
  namesThenIds: i => Object.assign(fill({}, i, 12), ids(6, i)),
  namesAndIds: i => without(Object.assign(fill({}, i, 12), ids(6, i)), 'k1', 1002),
  nameAndId: i => without({ gone: 1, k0: i, [i]: 'id' }, 'gone'),
  namesAndHiddenId: i => Object.defineProperty(without(Object.assign(fill({}, i, 12), ids(2, i)), 'k1', 1000), 1001, { enumerable: false }),
  idObjects: i => { const o = ids(30, i); for (const key in o) o[key] = { key }; return o; },
  idsUnderPoint: i => Object.assign(new Point(i), ids(40, i)),
  instance: i => fill(new Point(i), i, 80),
  nullProto: i => fill(Object.create(null), i, 80),
  func: i => fill(function () {}, i, 80),
  array: i => fill([ i, , 2 ], i, 80)
};

const enumerable = src => Reflect.ownKeys(src).filter(k => Object.getOwnPropertyDescriptor(src, k).enumerable);
const define = (o, k, value) => Object.defineProperty(o, k, { value, writable: true, enumerable: true, configurable: true });
const copy = (o, src, skip = []) => { for (const k of enumerable(src)) if (!skip.includes(k)) define(o, k, src[k]); return o; };
const set = (o, src) => { for (const k of enumerable(src)) o[k] = src[k]; return o; };
const later = o => { for (let j = 0; j < 150; j++) o['later' + j] = j; return o; };

const extra = { k1: 'extra', q: 1 };
const parent = { set k5(v) { this.got = v; }, get k11() { return 'parent'; }, set k11(v) { this.k11Got = v; }, other: 1 };
const readK7 = o => o.k7;
for (const name in sources) for (let i = 0; i < 3; i++) {
  const src = sources[name](i), before = show(src);
  const is = (kind, actual, expected) => check(name + ' ' + kind, show(actual), show(expected));
  is('spread', { ...src }, copy({}, src));
  is('spread, keys', { ...src, k1: i, e: 5 }, define(define(copy({}, src), 'k1', i), 'e', 5));
  is('spread, computed', { ...src, ['k' + i]: i, ['n' + i]: 1 }, define(define(copy({}, src), 'k' + i, i), 'n' + i, 1));
  is('keys, spread', { z: 1, k1: 0, ...src }, copy({ z: 1, k1: 0 }, src));
  is('two spreads', { ...src, ...extra }, copy(copy({}, src), extra));
  is('two spreads, other way', { ...extra, ...src }, copy(copy({}, extra), src));
  is('spread of a spread', { ...{ ...src, last: i } }, define(copy({}, src), 'last', i));

  const { ...all } = src;
  is('rest of all', all, copy({}, src));
  const { k0, missing, k39, 6: six, ...rest } = src;
  is('rest', rest, copy({}, src, [ 'k0', 'missing', 'k39', '6' ]));
  const { ['k' + i]: k, [sym]: s, [9]: nine, ...computed } = src;
  is('rest of computed', computed, copy({}, src, [ 'k' + i, sym, '9' ]));

  is('assign', Object.assign({}, src), set({}, src));
  is('assign several', Object.assign({}, src, extra, { e: i }), set(set(set({}, src), extra), { e: i }));
  is('assign to others', Object.assign({ k1: 1, z: 2 }, src), set({ k1: 1, z: 2 }, src));
  is('assign to many', Object.assign(fill({ z: 1 }, 'old', 90), src), set(fill({ z: 1 }, 'old', 90), src));
  is('assign to instance', Object.assign(new Point(7), src), set(new Point(7), src));
  is('assign to array', Object.assign([ 1, 2 ], src), set([ 1, 2 ], src));

  // to objects without keys
  is('no prototype', Object.assign(Object.create(null), src), set(Object.create(null), src));
  is('usual prototype', Object.assign(Object.create(Object.getPrototypeOf({ i })), src), set({}, src));
  is('setters of the prototype', Object.assign(Object.create(parent), src), set(Object.create(parent), src));
  is('spread next to setters', { __proto__: parent, ...src }, copy(Object.create(parent), src));
  is('spread after nothing', { ...null, ...{}, ...src }, copy({}, src));
  is('assign to emptied', Object.assign(without({ a: 1, b: i }, 'b', 'a'), src), set({}, src));
  is('assign to emptied of many', Object.assign(without(fill({}, i, 90), ...Array.from({ length: 90 }, (_, j) => 'k' + j)), src), set({}, src));
  const base = {}, child = Object.create(base);
  check(name + ' before', readK7(child) + ',' + ('k7' in child), 'undefined,false');
  Object.assign(base, src);
  check(name + ' inherited', text(readK7(child)) + ',' + ('k7' in child), text(({ ...src }).k7) + ',' + enumerable(src).includes('k7'));
  let refused = '';
  try { Object.assign(Object.preventExtensions({}), src); } catch (e) { refused = e.name; }
  check(name + ' closed', refused, enumerable(src).length ? 'TypeError' : '');

  // later changes only show where they are made
  const one = { ...src }, two = { ...one, added: 0 }, three = Object.assign({}, src), four = { ...computed };
  const shown = [ one, two, three, four ].map(show);
  later(one);
  for (const key of Reflect.ownKeys(two)) delete two[key];
  check(name + ' emptied', show(two), '');
  two.k3 = 'new';
  check(name + ' filled again', show(two), 'k3=newwec');
  for (const key of Object.keys(three)) if (key !== '__proto__') three[key] = key;
  four.k5 = 'changed';
  delete four.k6;
  check(name + ' source', show(src), before);
  check(name + ' grown', show(one), show(later(copy({}, src))));
  check(name + ' changed', Object.keys(three).every(key => key === '__proto__' || three[key] === key), true);
  check(name + ' found', four.k5 + ',' + ('k6' in four) + ',' + four.k11, 'changed,false,' + computed.k11);
  check(name + ' copied again', [ { ...src }, { ...src, added: 0 }, Object.assign({}, src), { ...computed } ].map(show).join('|'), shown.join('|'));
}

// setters and constants every object inherits: an assignment meets them, a spread doesn't
let caught = [];
const inherited = {
  setter: { set(v) { caught.push(v); }, configurable: true },
  constant: { value: 'constant', configurable: true }
};
for (const kind in inherited) for (const [ key, src ] of [ [ 'k3', fill({}, 1, 80) ], [ '1003', ids(5, 1) ], [ '1003', ids(200, 1) ], [ 'k3', Object.freeze(fill({}, 1, 90)) ] ]) {
  const name = kind + ' ' + key + ' of ' + Object.keys(src).length;
  const run = () => [ () => Object.assign({}, src), () => Object.assign(Object.create(null), src), () => ({ ...src }), () => Object.assign(Object.create(Object.prototype), src) ].map(make => {
    try { return show(make()); } catch (e) { return e.name; }
  });
  const usual = run();
  Object.defineProperty(Object.prototype, key, inherited[kind]);
  const seen = run();
  delete Object.prototype[key];
  check(name + ' caught', caught.join(), kind === 'setter' ? src[key] + ',' + src[key] : '');
  check(name + ' assigned', seen[0], kind === 'setter' ? show(without({ ...src }, key)) : 'TypeError');
  check(name + ' next to it', seen[1] + seen[2], usual[1] + usual[2]);
  check(name + ' assigned to a created one', seen[3], seen[0]);
  check(name + ' after', run().join('|'), usual.join('|'));
  caught = [];
}

// strings that are still appended to are copied as they are now
const log = fill({ text: 'a' }, 0, 80), logs = [];
for (let i = 0; i < 50; i++) { log.text += i; logs.push({ ...log }, Object.assign({}, log)); }
let expected = 'a';
for (let i = 0; i < 50; i++) {
  expected += i;
  check('text', logs[i * 2].text + logs[i * 2 + 1].text, expected + expected);
  logs[i * 2].text += '!';
}
check('text of the source', log.text, expected);

// setters behind more names than are looked at one by one
const names = Array.from({ length: 60 }, (_, i) => 'inherited' + i), under = fill({ inherited3: 3, inherited59: 59 }, 1, 200);
for (const key of names) Object.defineProperty(Object.prototype, key, { set(v) { caught.push(key + v); }, configurable: true });
check('behind many', show(Object.assign({}, under)), show(fill({}, 1, 200)));
check('caught behind many', caught.join(), 'inherited33,inherited5959');
check('spread behind many', show({ ...under }), show(under));
for (const key of names) delete Object.prototype[key];
check('none behind many', show(Object.assign({}, under)), show(under));
caught = [];

// a loop over the keys goes on while copies leave some out
const looped = fill({}, 1, 80);
let count = 0;
for (const key in looped) {
  const { [key]: value, ...others } = looped;
  check('left out', (key in others) + ',' + Object.keys(others).length, 'false,79');
  count++;
}
check('all keys', count, 80);

// no key is copied twice when a getter moves it
const moving = i => {
  const o = without(fill({}, i, 64), 'k0', 'k1');
  return Object.defineProperty(o, 'k30', { get() { delete o.k2; o.k2 = 'moved'; return i; } });
};
for (const o of [ { ...moving(1) }, (({ k3, ...rest }) => rest)(moving(2)), Object.assign({}, moving(3)), { k2: 1, ...moving(4) } ]) {
  const keys = Object.keys(o);
  check('each key once', keys.every((key, i) => keys.indexOf(key) === i), true);
}

// copies keep what they refer to alive
const garbage = i => { let last; for (let j = 0; j < 3000; j++) last = { j, k: [ j ] }; return last.j; };
const ballast = [], kept = [];
for (let i = 0; i < 300000; i++) ballast.push({ i, next: null });
for (let i = 0; i < 300; i++) {
  const src = {};
  for (let j = 0; j < 80; j++) src['k' + j] = { value: [ i + j ] };
  src.text = 'text';
  src.text += i;
  const { k79, ...rest } = src;
  kept.push({ ...src, more: { i } }, rest, Object.assign({}, src, { more: garbage(i) }));
}
for (let i = 0; i < 300; i++) for (let n = 0; n < 3; n++) {
  const o = kept[i * 3 + n];
  for (let j = 0; j < 79; j++) if (o['k' + j].value[0] !== i + j) throw new Error('kept: ' + i + ', ' + n + ', k' + j);
  check('kept text', o.text, 'text' + i);
}
