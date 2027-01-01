// symbols the program knows as keys of values it knows nothing about
function check(name, actual, expected) {
  if (actual !== expected) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
const run = process.argv.length > 0;

const KEY = Symbol('key'), OTHER = Symbol('other'), SHARED = Symbol.for('shared'), HIDDEN = Symbol();
const text = x => typeof x === 'function' ? '()' : String(x);
const attempt = f => { try { return text(f()); } catch (e) { return e.constructor.name; } };
const get = o => o[KEY];
const has = o => KEY in o;
const set = (o, v) => { 'use strict'; o[KEY] = v; };
const setSloppy = new Function('KEY', 'return (o, v) => { o[KEY] = v; }')(KEY);
const all = (list, f) => list.map(x => attempt(() => f(x))).join(' ');
const often = (name, list, f, expected) => { for (let i = 0; i < 4; i++) check(name + ' ' + i, all(list, f), expected); };

class P {
  constructor(x) { this.x = x; this[KEY] = x * 2; }
  get [OTHER]() { return this.x + 1; }
  set [OTHER](v) { this.x = v; }
  [HIDDEN](y) { return this.x + y; }
  static [KEY] = 'static';
}
class Q extends P {
  get [SHARED]() { return super[OTHER] + 10; }
  [HIDDEN](y) { return super[HIDDEN](y) * 2; }
}

const objects = run ? [
  { [KEY]: 1 }, { a: 1, [KEY]: 2 }, { a: 1 }, {}, new P(3), new Q(4), Object.create({ [KEY]: 'proto' }), Object.create(Object.create({ [KEY]: 'deep' })),
  Object.create(null), Object.create(null, { [KEY]: { value: 'fixed' } }), { get [KEY]() { return this.b; }, b: 'getter' }, { b: 1, c: 2, [KEY]: 'third' }
] : [];
const others = run ? [ [], [ 1, 2 ], () => 1, P, Q, new Map(), new Date(0), /x/, new Uint8Array(3), Promise.resolve(), new Error('e') ] : [];
const primitives = run ? [ 'text', 'zwei\u20ac', '', 5, 0, NaN, true, false, 10n, Symbol('x') ] : [];
const nothing = run ? [ null, undefined ] : [];
often('objects', objects, get, '1 2 undefined undefined 6 8 proto deep undefined fixed getter third');
often('objects have', objects, has, 'true true false false true true true true false true true true');
often('others', others, get, 'undefined undefined undefined static static undefined undefined undefined undefined undefined undefined');
often('others have', others, has, 'false false false true true false false false false false false');
often('primitives', primitives, get, Array(10).fill('undefined').join(' '));
often('primitives have', primitives, has, Array(10).fill('TypeError').join(' '));
often('nothing', nothing, get, 'TypeError TypeError');
often('write to nothing', nothing, x => set(x, 1), 'TypeError TypeError');
often('methods and getters', objects.slice(4, 6), x => [ x[OTHER], x[HIDDEN](5), x[SHARED] ].join(), '4,8, 5,18,15');
often('calls', [ ...objects.slice(3, 6), ...others.slice(0, 1), ...primitives.slice(0, 1), ...nothing ], x => x[HIDDEN](1), 'TypeError 4 10 TypeError TypeError TypeError TypeError');

// a dictionary
const many = run ? {} : null, bare = run ? Object.create(null) : null;
for (let i = 0; i < 100; i++) many['k' + i * 7] = bare['k' + i] = i;
const dictionaries = [ many, bare, Object.create(many) ];
often('dictionary without', dictionaries, get, 'undefined undefined undefined');
set(many, 'in');
often('dictionary with', dictionaries, get, 'in undefined in');
often('dictionary has', dictionaries, has, 'true false true');
delete many[KEY];
often('deleted', dictionaries, get, 'undefined undefined undefined');
Object.defineProperty(many, KEY, { get() { return this.k7; }, configurable: true });
often('dictionary with a getter', dictionaries, get, '1 undefined 1');

// prototypes that change
const top = run ? { b: 1 } : null, middle = Object.create(top), low = Object.create(middle), chain = [ top, middle, low ];
often('nobody has it', chain, get, 'undefined undefined undefined');
often('nobody has it, asked', chain, has, 'false false false');
set(top, 'late');
often('the top has it', chain, get, 'late late late');
often('the top has it, asked', chain, has, 'true true true');
set(middle, 'own');
often('the middle has it', chain, get, 'late own own');
delete middle[KEY];
delete top[KEY];
often('nobody has it again', chain, get, 'undefined undefined undefined');
Object.setPrototypeOf(middle, { [KEY]: 'swapped' });
often('another prototype', chain, get, 'undefined swapped swapped');

// setters, frozen objects, refused writes
const seen = [];
const watched = run ? { set [KEY](v) { seen.push(v); }, get [KEY]() { return seen.length; } } : null, below = Object.create(watched);
for (let i = 0; i < 4; i++) { set(watched, i); set(below, 'b' + i); check('watched', get(below), i * 2 + 2); }
check('values seen', seen.join(), '0,b0,1,b1,2,b2,3,b3');
check('nothing of its own', Object.getOwnPropertySymbols(below).length, 0);
const ice = run ? Object.freeze({ [KEY]: 'ice' }) : null, onIce = Object.create(ice), getterOnly = run ? { get [KEY]() { return 'only'; } } : null;
often('frozen', [ ice, onIce, getterOnly ], x => set(x, 2), 'TypeError TypeError TypeError');
often('frozen, sloppy', [ ice, onIce, getterOnly ], x => setSloppy(x, 2), 'undefined undefined undefined');
often('still frozen', [ ice, onIce, getterOnly ], get, 'ice ice only');

// writes to everything
const targets = () => run ? [ {}, { q: 1 }, [], [ 1 ], () => 1, new Map(), new Date(0), Object.create({ [KEY]: 'p' }), new Proxy({}, {}), new Uint8Array(2), new P(1) ] : [];
for (let round = 0; round < 3; round++) for (const x of targets()) {
  set(x, round);
  check('written', get(x), round);
  check('of its own', Object.getOwnPropertySymbols(x).length, 1);
  setSloppy(x, 'again');
  check('written again', get(x), 'again');
  check('kept under the symbol', Object.keys(x).includes('Symbol(key)'), false);
}
often('writes to primitives', primitives, x => set(x, 1), Array(10).fill('TypeError').join(' '));
often('sloppy writes to primitives', primitives, x => setSloppy(x, 1), Array(10).fill('undefined').join(' '));

// more shapes at one place than it remembers
const crowd = [];
for (let i = 0; i < 40; i++) { const o = run ? {} : null; o['n' + i] = i; if (i % 3) o[KEY] = i; crowd.push(i % 5 ? o : Object.create(o)); }
for (let round = 0; round < 5; round++) for (let i = 0; i < 40; i++) {
  check('crowd', get(crowd[i]), i % 3 ? i : undefined);
  check('crowd has', has(crowd[i]), i % 3 > 0);
}
for (let round = 0; round < 3; round++) for (let i = 0; i < 40; i++) { set(crowd[i], round * i); check('crowd written', get(crowd[i]), round * i); }

// proxies get the symbol itself
const asked = [];
const spy = run ? new Proxy({}, {
  get(t, k) { asked.push(k === KEY); return typeof k; }, has(t, k) { asked.push(k === KEY); return true; }, set(t, k, v) { asked.push(k === KEY && v === 7); return true; }
}) : null;
for (const x of [ spy, Object.create(spy) ]) for (let i = 0; i < 3; i++) { check('proxy', get(x), 'symbol'); check('proxy has', has(x), true); set(x, 7); }
check('asked', asked.length + ' ' + asked.every(x => x), '18 true');

// the language's symbols
const iterator = x => x[Symbol.iterator], tag = x => x[Symbol.toStringTag], iterable = x => Symbol.iterator in x;
class Range { constructor(n) { this.n = n; } * [Symbol.iterator]() { for (let i = 0; i < this.n; i++) yield i; } get [Symbol.toStringTag]() { return 'Range' + this.n; } [Symbol.toPrimitive](hint) { return hint === 'number' ? this.n : 'range'; } }
const kinds = run ? [ [], new Map(), new Set(), {}, new Uint8Array(1), Promise.resolve(), new Range(3), (function* () {})(), () => 1 ] : [];
often('iterators', kinds, iterator, '() () () undefined () undefined () () undefined');
often('iterable', kinds, iterable, 'true true true false true false true true false');
often('tags', kinds, tag, 'undefined Map Set undefined Uint8Array Promise Range3 Generator undefined');
often('tags of primitives', primitives, tag, 'undefined undefined undefined undefined undefined undefined undefined undefined BigInt Symbol');
often('iterators of primitives', primitives, iterator, '() () () undefined undefined undefined undefined undefined undefined undefined');
often('own symbols of the language', kinds.slice(6, 7), x => [ [ ...x ].join('-'), `${x}`, +x, Object.prototype.toString.call(x), [ ...x[Symbol.iterator]() ].length ].join(), '0-1-2,range,3,[object Range3],3');
kinds[3][Symbol.toStringTag] = 'mine';
kinds[0][Symbol.iterator] = 0;
often('iterators written', kinds, iterator, '0 () () undefined () undefined () () undefined');
often('tags written', kinds, tag, 'undefined Map Set mine Uint8Array Promise Range3 Generator undefined');

// on the prototypes of the language, last because it changes everything
const mixed = run ? [ {}, [], 'text', 5, true, () => 1, bare, low, Object.create(null) ] : [];
often('before', mixed, get, 'undefined undefined undefined undefined undefined undefined undefined swapped undefined');
Object.prototype[KEY] = 'root';
often('on the root', mixed, get, 'root root root root root root undefined swapped undefined');
often('chain on the root', chain, get, 'root swapped swapped');
often('root has', mixed.filter(x => typeof x === 'object'), has, 'true true false true false');
Array.prototype[KEY] = 'arrays';
Number.prototype[KEY] = 'numbers';
String.prototype[KEY] = 'texts';
often('on several', mixed, get, 'root arrays texts numbers root root undefined swapped undefined');
delete Array.prototype[KEY];
delete Object.prototype[KEY];
delete Number.prototype[KEY];
often('gone', mixed, get, 'undefined undefined texts undefined undefined undefined undefined swapped undefined');
