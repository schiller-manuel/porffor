// spread, rest and Object.assign give what plain loops do. Everything runs several times: the first copies are planned, later ones use the plan
function check(name, actual, expected) {
  if (actual !== expected) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
function throws(name, type, fn) {
  try { fn(); } catch (e) { check(name, e instanceof type, true); return; }
  throw new Error(name + ': did not throw');
}
const text = v => typeof v === 'function' ? 'function' : typeof v === 'object' && v !== null ? 'object' : String(v);
const show = o => Reflect.ownKeys(o).map(k => {
  const d = Object.getOwnPropertyDescriptor(o, k);
  return String(k) + '=' + ('value' in d ? text(d.value) : 'accessor') + (d.writable ? 'w' : '') + (d.enumerable ? 'e' : '') + (d.configurable ? 'c' : '');
}).join() + (Object.getPrototypeOf(o) === Object.prototype ? '' : ' with a prototype');

const sym = Symbol('s'), sym2 = Symbol('t');
class Point { constructor(x) { this.x = x; this.a = -x; } get sum() { return this.x + this.a; } }
class Counted { static count = 1; static a = 2; }
const sources = {
  empty: i => ({}),
  small: i => ({ a: i, b: 'text', c: null }),
  other: i => ({ c: i, b: [ i ], a: { i } }),
  one: i => ({ a: undefined }),
  eight: i => ({ a: i, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: i }),
  nine: i => ({ a: i, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8, i }),
  seventeen: i => ({ k0: i, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: i, k8: 8, k9: 9, k10: 10, k11: 11, k12: 12, k13: 13, k14: i, k15: 15, k16: 16 }),
  forty: i => ({ k0: i, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: i, k8: 8, k9: 9, k10: 10, k11: 11, k12: 12, k13: 13, k14: i, k15: 15, k16: 16, k17: 17, k18: 18, k19: 19, k20: 20, k21: i, k22: 22, k23: 23, k24: 24, k25: 25, k26: 26, k27: 27, k28: i, k29: 29, k30: 30, k31: 31, k32: 32, k33: 33, k34: 34, k35: i, k36: 36, k37: 37, k38: 38, k39: 39 }),
  fortyOne: i => ({ k0: i, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: i, k8: 8, k9: 9, k10: 10, k11: 11, k12: 12, k13: 13, k14: i, k15: 15, k16: 16, k17: 17, k18: 18, k19: 19, k20: 20, k21: i, k22: 22, k23: 23, k24: 24, k25: 25, k26: 26, k27: 27, k28: i, k29: 29, k30: 30, k31: 31, k32: 32, k33: 33, k34: 34, k35: i, k36: 36, k37: 37, k38: 38, k39: 39, k40: 40 }),
  sixtyThree: i => ({ k0: i, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: i, k8: 8, k9: 9, k10: 10, k11: 11, k12: 12, k13: 13, k14: i, k15: 15, k16: 16, k17: 17, k18: 18, k19: 19, k20: 20, k21: i, k22: 22, k23: 23, k24: 24, k25: 25, k26: 26, k27: 27, k28: i, k29: 29, k30: 30, k31: 31, k32: 32, k33: 33, k34: 34, k35: i, k36: 36, k37: 37, k38: 38, k39: 39, k40: 40, k41: 41, k42: i, k43: 43, k44: 44, k45: 45, k46: 46, k47: 47, k48: 48, k49: i, k50: 50, k51: 51, k52: 52, k53: 53, k54: 54, k55: 55, k56: i, k57: 57, k58: 58, k59: 59, k60: 60, k61: 61, k62: 62 }),
  sixtyFour: i => ({ k0: i, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: i, k8: 8, k9: 9, k10: 10, k11: 11, k12: 12, k13: 13, k14: i, k15: 15, k16: 16, k17: 17, k18: 18, k19: 19, k20: 20, k21: i, k22: 22, k23: 23, k24: 24, k25: 25, k26: 26, k27: 27, k28: i, k29: 29, k30: 30, k31: 31, k32: 32, k33: 33, k34: 34, k35: i, k36: 36, k37: 37, k38: 38, k39: 39, k40: 40, k41: 41, k42: i, k43: 43, k44: 44, k45: 45, k46: 46, k47: 47, k48: 48, k49: i, k50: 50, k51: 51, k52: 52, k53: 53, k54: 54, k55: 55, k56: i, k57: 57, k58: 58, k59: 59, k60: 60, k61: 61, k62: 62, k63: i }),
  seventy: i => ({ k0: i, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: i, k8: 8, k9: 9, k10: 10, k11: 11, k12: 12, k13: 13, k14: i, k15: 15, k16: 16, k17: 17, k18: 18, k19: 19, k20: 20, k21: i, k22: 22, k23: 23, k24: 24, k25: 25, k26: 26, k27: 27, k28: i, k29: 29, k30: 30, k31: 31, k32: 32, k33: 33, k34: 34, k35: i, k36: 36, k37: 37, k38: 38, k39: 39, k40: 40, k41: 41, k42: i, k43: 43, k44: 44, k45: 45, k46: 46, k47: 47, k48: 48, k49: i, k50: 50, k51: 51, k52: 52, k53: 53, k54: 54, k55: 55, k56: i, k57: 57, k58: 58, k59: 59, k60: 60, k61: 61, k62: 62, k63: i, k64: 64, k65: 65, k66: 66, k67: 67, k68: 68, k69: 69 }),
  grown: i => { const o = {}; for (const k of 'abcdefghi') o[k] = i; return o; },
  parsed: i => JSON.parse('{ "a": ' + i + ', "b": [ 1 ], "nested": { "c": 1 } }'),
  parsedMany: i => JSON.parse('{' + Array.from({ length: 70 }, (_, j) => '"p' + j + '": ' + (i + j)).join() + '}'),
  ownProto: i => JSON.parse('{ "a": 1, "__proto__": ' + i + ', "b": 2 }'),
  instance: i => new Point(i),
  nullProto: i => { const o = Object.create(null); o.a = i; o.b = 2; return o; },
  inherits: i => { const o = Object.create({ inherited: 1, b: 2 }); o.a = i; return o; },
  deleted: i => { const o = { a: 1, b: i, c: 3 }; delete o.b; o.d = i; return o; },
  hidden: i => Object.defineProperty({ a: i, b: 2 }, 'hidden', { value: 3 }),
  hiddenFirst: i => { const o = Object.defineProperty({}, 'b', { value: 3 }); o.a = i; o.c = 1; return o; },
  readonly: i => Object.defineProperty({ a: i }, 'b', { value: 3, enumerable: true }),
  frozen: i => Object.freeze({ a: i, b: 2 }),
  getter: i => ({ a: 1, get b() { return i; }, c: 3 }),
  setter: i => ({ a: i, set b(v) {}, c: 3 }),
  symbol: i => ({ a: 1, [sym]: i, b: 2 }),
  symbols: i => ({ [sym]: i, a: 1, [sym2]: 2 }),
  numbers: i => ({ 2: 'two', a: i, 1: 'one' }),
  wide: i => ({ 'ключ': i, a: 1 }),
  prototypeObject: i => Point.prototype,
  array: i => [ i, , 2 ],
  arrayWithMore: i => { const o = [ i ]; o.a = 1; return o; },
  string: i => 'ab' + i,
  boxed: i => new String('ab'),
  func: i => { const o = () => i; o.a = i; return o; },
  cls: i => Counted,
  typed: i => new Uint8Array([ i, 2 ]),
  map: i => new Map([ [ 1, 2 ] ]),
  number: i => i,
  boolean: i => true,
  nothing: i => undefined,
  nil: i => null
};

// the same with plain code
const enumerable = src => src == null ? [] : Reflect.ownKeys(Object(src)).filter(k => Object.getOwnPropertyDescriptor(Object(src), k).enumerable);
const define = (o, k, value) => Object.defineProperty(o, k, { value, writable: true, enumerable: true, configurable: true });
const copy = (o, src, skip = []) => { for (const k of enumerable(src)) if (!skip.includes(k)) define(o, k, src[k]); return o; };
const set = (o, src) => { for (const k of enumerable(src)) o[k] = src[k]; return o; };

const extra = { b: 'extra', q: 1 };
for (const name in sources) for (let i = 0; i < 5; i++) {
  const src = sources[name](i);
  const is = (kind, actual, expected) => check(name + ' ' + kind, show(actual), show(expected));
  is('spread', { ...src }, copy({}, src));
  is('spread, keys', { ...src, b: i, e: 5 }, define(define(copy({}, src), 'b', i), 'e', 5));
  is('keys, spread', { z: 1, b: 0, ...src }, copy({ z: 1, b: 0 }, src));
  is('keys, spread, keys', { z: 1, b: 0, ...src, b: i, y: src }, define(define(copy({ z: 1, b: 0 }, src), 'b', i), 'y', src));
  is('two spreads', { ...src, ...extra }, copy(copy({}, src), extra));
  is('two spreads, other way', { ...extra, ...src }, copy(copy({}, extra), src));
  is('mixed', { m: i, ...src, b: 1, ...extra, a: 2, ['c' + i]: 3, d: 4, ...src, last: i }, define(copy(define(define(define(copy(define(copy({ m: i }, src), 'b', 1), extra), 'a', 2), 'c' + i, 3), 'd', 4), src), 'last', i));
  is('accessors', { ...src, get a() { return 1; }, a: 2, b: 3, get b() { return 4; } }, Object.defineProperty(define(copy({}, src), 'a', 2), 'b', { get() {}, enumerable: true, configurable: true }));
  is('prototype', { ...src, __proto__: extra, a: 1 }, define(Object.setPrototypeOf(copy({}, src), extra), 'a', 1));
  is('prototype first', { __proto__: extra, ...src, b: 1 }, define(copy(Object.create(extra), src), 'b', 1));

  if (src != null) {
    const { ...all } = src;
    is('rest of all', all, copy({}, src));
    const { a, ...rest } = src;
    is('rest', rest, copy({}, src, [ 'a' ]));
    const { a: a2, k0, missing, k39, 1: one, ...more } = src;
    is('rest of more', more, copy({}, src, [ 'a', 'k0', 'missing', 'k39', '1' ]));
    const { ['a' + '']: a3, [sym]: s, [1]: one1, ...computed } = src;
    is('rest of computed', computed, copy({}, src, [ 'a', sym, '1' ]));
    const { b = 5, x: { ...inner } = src, ...defaults } = src;
    is('rest with defaults', defaults, copy({}, src, [ 'b', 'x' ]));
    is('inner rest', inner, copy({}, src.x === undefined ? src : src.x));
  }

  if (name !== 'ownProto') {
    is('assign', Object.assign({}, src), set({}, src));
    is('assign several', Object.assign({ b: 1, z: 2 }, src, extra, { e: i }, src), set(set(set(set({ b: 1, z: 2 }, src), extra), { e: i }), src));
    is('assign to instance', Object.assign(new Point(7), src), set(new Point(7), src));
    is('assign to null prototype', Object.assign(Object.create(null), src), set(Object.create(null), src));
    is('assign to array', Object.assign([ 1, 2 ], src), set([ 1, 2 ], src));
    is('assign to function', Object.assign(function () {}, src), set(function () {}, src));
    const args = [ { a: 0 }, src, extra ];
    is('assign from array', Object.assign(...args), set(set({ a: 0 }, src), extra));
    const { assign } = Object;
    is('assign by name', assign({ a: 0 }, src, null, undefined, 5), set({ a: 0 }, src));
  }
}

// one place gets all kinds of sources in turn, so what it keeps for one must not be used for another
const places = [
  src => [ { ...src }, copy({}, src) ],
  (src, i) => [ { ...src, b: i, e: 5 }, define(define(copy({}, src), 'b', i), 'e', 5) ],
  (src, i) => [ { ...src, b: 1, b: i, list: [], fn: () => i }, define(define(define(copy({}, src), 'b', i), 'list', []), 'fn', () => i) ],
  (src, i) => [ { ...src, b: i, ['c' + i]: 3, d: 4 }, define(define(define(copy({}, src), 'b', i), 'c' + i, 3), 'd', 4) ],
  (src, i) => [ { ...src, b: i, ...extra, q: i }, define(copy(define(copy({}, src), 'b', i), extra), 'q', i) ],
  (src, i) => [ { ...src, k0: 0, k1: i, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: 7 }, copy(copy({}, src), { k0: 0, k1: i, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: 7 }) ],
  (src, i) => [ { ...src, k0: 0, k1: i, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: 7, k8: 8 }, copy(copy({}, src), { k0: 0, k1: i, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: 7, k8: 8 }) ],
  src => { const { a, b, ...rest } = src ?? {}; return [ rest, copy({}, src, [ 'a', 'b' ]) ]; },
  src => { const { k0, k3, ...rest } = src ?? {}; return [ rest, copy({}, src, [ 'k0', 'k3' ]) ]; },
  // the last of what is left have indexes above 31
  src => {
    const { k0, k1, k2, k3, k4, k5, k6, k7, k8, k9, k10, k11, k12, k13, k14, k15, k16, k17, k18, k19, k20, k21, k22, k23, k24, k25, ...rest } = src ?? {};
    return [ rest, copy({}, src, Array.from({ length: 26 }, (_, i) => 'k' + i)) ];
  },
  src => [ Object.assign({}, src), set({}, src) ],
  (src, i) => [ Object.assign({}, src, { b: i, e: 5 }), set(set({}, src), { b: i, e: 5 }) ],
  (src, i) => [ Object.assign({}, src, { b: i, e: 5 }, extra, { z: i }), set(set(set(set({}, src), { b: i, e: 5 }), extra), { z: i }) ]
];
for (let round = 0; round < 4; round++) for (const name in sources) places.forEach((place, at) => {
  if (at > 9 && name === 'ownProto') return;
  const [ actual, expected ] = place(sources[name](round), round);
  check(name + ' at place ' + at, show(actual), show(expected));
  for (let i = 0; i < 12; i++) actual['more' + i] = expected['more' + i] = i;
  check(name + ' at place ' + at + ', grown', show(actual), show(expected));
});

// the keys after the first ones of small objects are copied at once
const values = [ 1, 'two', null, undefined, true, { six: 6 }, [ 7 ], sym, 9n, NaN ];
const firsts = [
  ({ ...rest }) => rest,
  ({ v0, ...rest }) => rest,
  ({ v0, v1, ...rest }) => rest,
  ({ v0, v1, v2, ...rest }) => rest,
  ({ v0, v1, v2, v3, v4, v5, ...rest }) => rest,
  ({ v0, v1, v2, v3, v4, v5, v6, ...rest }) => rest
];
for (let round = 0; round < 4; round++) for (let n = 1; n <= 10; n++) {
  const src = {};
  for (let i = 0; i < n; i++) src['v' + i] = values[(i + round) % 10];
  firsts.forEach((place, at) => {
    const skip = [ 0, 1, 2, 3, 6, 7 ][at];
    for (const from of [ src, { ...src } ]) {
      const actual = place(from), expected = copy({}, src, Array.from({ length: skip }, (_, i) => 'v' + i));
      check(n + ' keys without the first ' + skip, show(actual), show(expected));
      for (let i = 0; i < 12; i++) actual['more' + i] = expected['more' + i] = i;
      check(n + ' keys without the first ' + skip + ', grown', show(actual), show(expected));
    }
  });
}

// values are evaluated in order
for (let i = 0; i < 5; i++) {
  let n = i;
  const src = { a: 1, count: i };
  check('later value', show({ ...src, a: n, b: n = 10, c: n++, d: n }), 'a=' + i + 'wec,count=' + i + 'wec,b=10wec,c=10wec,d=11wec');
  check('spread changes a variable', show({ a: n, ...(n = 20, src), b: n, ...(n = 30, extra), c: n }), 'a=1wec,count=' + i + 'wec,b=extrawec,q=1wec,c=30wec');
  check('value changes the source', show({ ...src, b: src.count++, c: src.count }), 'a=1wec,count=' + i + 'wec,b=' + i + 'wec,c=' + (i + 1) + 'wec');
  check('spread of a changed source', show({ ...src, b: (src.a = 5, src.added = 1), ...src }), 'a=5wec,count=' + (i + 1) + 'wec,b=1wec,added=1wec');
  check('same key twice', show({ ...src, b: 1, a: 2, b: 3 }), 'a=2wec,count=' + (i + 1) + 'wec,added=1wec,b=3wec');
  let log = '';
  const logs = { get a() { log += 'get a,'; n = 40; return 1; }, b: 2, get c() { log += 'get c,'; return n; } };
  const made = { x: (log += 'x,', n), ...logs, y: (log += 'y,', n) };
  check('getters', log + show(made), 'x,get a,get c,y,x=30wec,a=1wec,b=2wec,c=40wec,y=40wec');
  const { a, ...rest } = logs;
  check('rest runs other getters once', log + show(rest), 'x,get a,get c,y,get a,get c,b=2wec,c=40wec');
  log = '';
  Object.assign({ set a(v) { log += 'set a,'; }, set c(v) { log += 'set c,'; } }, logs);
  check('assign order', log, 'get a,set a,get c,set c,');
  throws('value throws', RangeError, () => ({ ...src, b: 1, c: (() => { throw new RangeError(); })() }));
}

// Object.assign with literals: all arguments are evaluated before anything is copied
let shared = 0, source = null;
for (let i = 0; i < 5; i++) {
  const src = { a: 1, count: i };
  shared = i;
  check('getter changes a variable', show(Object.assign({}, { get a() { shared = 'changed'; return 1; } }, { b: shared }, { c: shared + 1 })), 'a=1wec,b=' + i + 'wec,c=' + (i + 1) + 'wec');
  source = { b: 'before' };
  check('getter changes a source', show(Object.assign({}, { get a() { source = { b: 'after' }; return 1; } }, source)), 'a=1wec,b=beforewec');
  check('value changes the source', show(Object.assign({}, src, { b: src.a = 5, c: src.added = 6 })), 'a=5wec,count=' + i + 'wec,added=6wec,b=5wec,c=6wec');
  check('literals only', show(Object.assign({}, { a: i }, {}, { b: 2, a: 3 }, { c: undefined })), 'a=3wec,b=2wec,c=undefinedwec');
  check('literal target', show(Object.assign({ b: 0, z: 1 }, { a: i, b: 2 })), 'b=2wec,z=1wec,a=' + i + 'wec');
  check('nothing to copy', show(Object.assign({}, {})) + show(Object.assign({}, null, undefined, i, {})), '');
  check('index keys', show(Object.assign({}, { b: 1, 1: 2, 0: i })), '0=' + i + 'wec,1=2wec,b=1wec');

  let set = '';
  const target = () => ({ set a(v) { set += 'a' + v; }, set b(v) { set += 'b' + v; }});
  Object.assign(target(), { b: 1, a: 2 }, { a: 3 });
  Object.assign(target(), { a: 4, b: 5, a: 6 });
  check('setters', set, 'b1a2a3' + 'a6b5');
  throws('frozen target', TypeError, () => Object.assign(Object.freeze({ a: 1 }), { a: 2 }));
  throws('getter only target', TypeError, () => Object.assign({ get a() { return 1; } }, { a: 2 }));
  set = '';
  throws('null target', TypeError, () => Object.assign(null, { a: set += 'evaluated' }));
  check('evaluated first', set, 'evaluated');

  check('array target', show(Object.assign([ 1, 2, 3 ], { a: i, length: 1 })), '0=1wec,length=1w,a=' + i + 'wec with a prototype');
  check('function target', Object.assign(() => 1, { a: i, b: 2 }).a, i);
  throws('function name', TypeError, () => Object.assign(function () {}, { name: 'x' }));
  check('primitive target', typeof Object.assign(5, { a: i }) + Object.assign('ab', { a: i }).a, 'object' + i);
  check('own prototype', Object.getPrototypeOf(Object.assign({}, { __proto__: extra, a: 1 })), Object.prototype);

  const o = Object.assign({}, src, { arrow: () => i, plain: function () {}, method() { return this.count; }, cls: class {}, text() { return super.toString === Object.prototype.toString; } });
  check('function names', o.arrow.name + ',' + o.plain.name + ',' + o.method.name + ',' + o.cls.name, 'arrow,plain,method,cls');
  check('methods', o.method() + ',' + o.arrow() + ',' + o.text(), i + ',' + i + ',true');
  check('accessors in a literal', show(Object.assign({}, { get a() { return i; }, ['b' + i]: 1, ...src })), 'a=5wec,b' + i + '=1wec,count=' + i + 'wec,added=6wec');
  const g = (function* () { return Object.assign({}, yield 1, { b: yield 2 }, { c: i }); })();
  g.next(); g.next(src);
  check('generator', show(g.next('b').value), 'a=5wec,count=' + i + 'wec,added=6wec,b=bwec,c=' + i + 'wec');
}

// more keys after a spread than one group takes
for (let i = 0; i < 5; i++) {
  const o = { ...extra, k0: i, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: i, k8: 8, k9: 9, k10: 10, k11: 11, k12: 12, k13: 13, k14: i, k15: 15, k16: 16, k17: 17, k18: 18, k19: 19, k20: 20, k21: i, k22: 22, k23: 23, k24: 24, k25: 25, k26: 26, k27: 27, k28: i, k29: 29, k30: 30, k31: 31, k32: 32, k33: 33, k34: 34, k35: i, k36: 36, k37: 37, k38: 38, k39: 39, b: i };
  check('many keys', Object.keys(o).length + ',' + o.k0 + ',' + o.k32 + ',' + o.k39 + ',' + o.b, '42,' + i + ',32,39,' + i);
  const big = { ...o, k0: i, k1: 1, k2: 2, k3: 3, k4: 4, k5: 5, k6: 6, k7: i, k8: 8, k9: 9, k10: 10, k11: 11, k12: 12, k13: 13, k14: i, k15: 15, k16: 16, k17: 17, k18: 18, k19: 19, k20: 20, k21: i, k22: 22, k23: 23, k24: 24, k25: 25, k26: 26, k27: 27, k28: i, k29: 29, k30: 30, k31: 31, k32: 32, k33: 33, k34: 34, k35: i, k36: 36, k37: 37, k38: 38, k39: 39, k40: 40, k41: 41, k42: i, k43: 43, k44: 44, k45: 45, k46: 46, k47: 47, k48: 48, k49: i, k50: 50, k51: 51, k52: 52, k53: 53, k54: 54, k55: 55, k56: i, k57: 57, k58: 58, k59: 59, k60: 60, k61: 61, k62: 62, k63: i, k64: 64, k65: 65, k66: 66, k67: 67, k68: 68, k69: 69 };
  check('too many for a shape', Object.keys(big).length + ',' + big.k69 + ',' + big.b, '72,69,' + i);
}

// methods, super and suspended functions
const parent = { hello() { return 'hello ' + this.name; } };
function* steps(src) { return { ...src, b: yield 1, c: yield 2, ...(yield 3) }; }
for (let i = 0; i < 5; i++) {
  const src = { name: 'n' + i };
  check('method', { ...src, get() { return this.name; } }.get(), 'n' + i);
  check('super', { __proto__: parent, ...src, hello() { return super.hello() + '!'; }, z: 1 }.hello(), 'hello n' + i + '!');
  check('super after spread', { ...src, __proto__: parent, hello() { return super.hello() + '!'; } }.hello(), 'hello n' + i + '!');
  check('default super', { ...src, text() { return super.toString === Object.prototype.toString; } }.text(), true);
  check('function name', { ...src, fn: () => {} }.fn.name, 'fn');
  const g = steps(src);
  g.next(); g.next(i); g.next('c');
  check('generator', show(g.next(extra).value), 'name=n' + i + 'wec,b=extrawec,c=cwec,q=1wec');
}

// what a set finds on the prototype chain can change
class Base {}
class Child extends Base { constructor() { super(); this.own = 1; } }
const assigned = () => Object.assign(new Child(), { a: 1, b: 2 });
for (let i = 0; i < 5; i++) check('chain', show(assigned()), 'own=1wec,a=1wec,b=2wec with a prototype');
let got = '';
Object.defineProperty(Base.prototype, 'a', { set(v) { got += v; }, configurable: true });
for (let i = 0; i < 5; i++) check('setter added', show(assigned()), 'own=1wec,b=2wec with a prototype');
check('setter ran', got, '11111');
Object.defineProperty(Child.prototype, 'b', { value: 0, configurable: true });
for (let i = 0; i < 5; i++) throws('read-only added', TypeError, assigned);
delete Child.prototype.b;
delete Base.prototype.a;
for (let i = 0; i < 5; i++) check('both removed', show(assigned()), 'own=1wec,a=1wec,b=2wec with a prototype');
Object.setPrototypeOf(Child.prototype, { set b(v) { got += v; } });
for (let i = 0; i < 5; i++) check('prototype replaced', show(assigned()), 'own=1wec,a=1wec with a prototype');
check('its setter ran', got, '1111111111' + '22222');
for (let i = 0; i < 5; i++) {
  const o = Object.assign(Object.create({ set a(v) { this.fromSetter = v; } }), { a: i, b: 2 });
  check('a prototype per object', show(o), 'fromSetter=' + i + 'wec,b=2wec with a prototype');
  check('array on the chain', show(Object.assign(Object.create([]), { a: i, 0: 1 })), '0=1wec,a=' + i + 'wec with a prototype');
  check('function on the chain', show(Object.assign(Object.create(() => {}), { a: i })), 'a=' + i + 'wec with a prototype');
}

// targets that are prototypes
function Plain() {}
const plain = new Plain();
for (let i = 0; i < 5; i++) {
  check('prototype before', plain['m' + i], undefined);
  Object.assign(Plain.prototype, { ['m' + i]: i, same: i });
  check('prototype after', plain['m' + i] + ',' + plain.same, i + ',' + i);
}

// targets that can't take all keys, themselves
for (let i = 0; i < 5; i++) {
  throws('frozen', TypeError, () => Object.assign(Object.freeze({ a: 1 }), { a: 2 }));
  throws('inextensible', TypeError, () => Object.assign(Object.preventExtensions({ a: 1 }), { a: 2, b: 3 }));
  check('sealed', show(Object.assign(Object.seal({ a: 1, b: 1 }), { a: 2, b: i })), 'a=2we,b=' + i + 'we');
  const readonly = Object.defineProperty({ a: 1 }, 'b', { value: 1 });
  throws('read-only', TypeError, () => Object.assign(readonly, { a: 2, b: 3, c: 4 }));
  check('stops at the read-only one', show(readonly), 'a=2wec,b=1');
  check('hidden stays hidden', show(Object.assign(Object.defineProperty({}, 'a', { value: 1, writable: true }), { a: i })), 'a=' + i + 'w');
  throws('getter only', TypeError, () => Object.assign({ get a() { return 1; } }, { a: 2 }));
  const o = { a: 1, b: { c: 2 } };
  check('itself', Object.assign(o, o) === o && show(o), 'a=1wec,b=objectwec');
  check('itself inside', Object.assign(o, { o }).o === o, true);
  throws('undefined', TypeError, () => Object.assign(undefined, {}));
  throws('null', TypeError, () => Object.assign(null, {}));
  check('primitive', typeof Object.assign(1, { a: 1 }) + Object.assign('ab', { a: 5 }).a, 'object5');
  check('no source', show(Object.assign({ a: i })), 'a=' + i + 'wec');
}

// more pairs of shapes than are remembered, and a source per shape
const many = [];
for (let i = 0; i < 1500; i++) many.push({ ['key' + i]: i, shared: -i });
for (let round = 0; round < 3; round++) for (let i = 0; i < 1500; i++) {
  const o = { ...many[i], b: round }, { shared, ...rest } = many[i], p = Object.assign({ first: 1 }, many[i]);
  if (o['key' + i] !== i || o.shared !== -i || o.b !== round || rest['key' + i] !== i || 'shared' in rest || p['key' + i] !== i || p.shared !== -i || p.first !== 1) throw new Error('many shapes: ' + i);
}

// copies keep what they refer to alive, also old ones given young values
const make = i => { let last; for (let j = 0; j < 20000; j++) last = { j, k: [ j ] }; return { i, last: last.j }; };
const ballast = [], kept = [];
for (let i = 0; i < 300000; i++) ballast.push({ i, next: null });
for (let i = 0; i < 100; i++) {
  const src = { young: { i }, list: [ i ] }, spread = { ...src, made: make(i), n: i }, target = { n: i };
  make(i);
  const { n, ...rest } = spread;
  kept.push(spread, rest, Object.assign(target, spread, { again: make(i) }));
}
for (let i = 0; i < 30; i++) make(i);
for (let i = 0; i < 300; i++) {
  const o = kept[i], n = (i / 3) | 0;
  check('kept', o.young.i + ',' + o.list[0] + ',' + o.made.i + ',' + o.made.last + ',' + o.n + ',' + (o.again && o.again.i), n + ',' + n + ',' + n + ',19999,' + (i % 3 === 1 ? undefined : n) + ',' + (i % 3 === 2 ? n : undefined));
}

// the same when it is made without calls, values set with a copy included
const spreads = (src, list, n) => ({ ...src, list, n }), assigns = (src, list, n) => Object.assign({}, src, { list, n }), rests = ({ n, ...rest }) => rest;
const ring = [];
for (let i = 0; i < 150000; i++) ring[i % 20000] = [ spreads({ first: { i } }, [ i ], i), assigns({ first: { i } }, [ i ], i), rests({ first: { i }, list: [ i ], n: i }) ];
for (let i = 130000; i < 150000; i++) {
  const [ a, b, c ] = ring[i % 20000];
  if (a.first.i !== i || a.list[0] !== i || a.n !== i || b.first.i !== i || b.list[0] !== i || b.n !== i || c.first.i !== i || c.list[0] !== i || 'n' in c) throw new Error('ring: ' + i);
}

// a replaced Object.assign is called
const original = Object.assign;
Object.assign = (...args) => args.length;
check('replaced', Object.assign({}, {}, {}), 3);
Object.assign = original;
throws('no constructor', TypeError, () => new Object.assign({}, {}));
check('name and length', Object.assign.name + Object.assign.length, 'assign2');
