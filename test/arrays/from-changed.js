// Array.from, spread, push and for...of in a program that replaces iterators and gives prototypes elements
const show = v => Array.isArray(v) ? '[' + Reflect.apply(Array.prototype.map, v, [ show ]).join(' ') + ']' : typeof v === 'string' ? `'${v}'` : String(v);
const check = (name, got, want) => {
  if (show(got) !== want) throw new Error(`${name}: got ${show(got)}, want ${want}`);
};
const { defineProperty, getPrototypeOf, getOwnPropertyDescriptor } = Object;
// f with something else in the place of a property, then as before
const changed = (o, key, descriptor, f) => {
  const old = getOwnPropertyDescriptor(o, key);
  defineProperty(o, key, { configurable: true, ...descriptor });
  try {
    return f();
  } finally {
    if (old) defineProperty(o, key, old);
      else delete o[key];
  }
};
const collect = list => { const all = []; let n = 0; for (const x of list) all[n++] = x; return all; };
const pairs = list => { const all = []; let n = 0; for (const [ i, x ] of list.entries()) { all[n++] = i; all[n++] = x; } return all; };
const keys = list => { const all = []; let n = 0; for (const i of list.keys()) all[n++] = i; return all; };
const all = make => [ Array.from(make()), Array.from(make(), x => x), [ ...make() ], [ 0, ...make() ], (a => { a.push(...make()); return a; })([]), collect(make()), Math.max(...make()) ];
const two = function* () { yield 40; yield 41; };

const bytes = new Uint8Array([ 1, 2 ]), list = [ 1, 2 ], set = new Set([ 1, 2 ]), map = new Map([ [ 1, 5 ], [ 2, 6 ] ]);
const plain = '[[1 2] [1 2] [1 2] [0 1 2] [1 2] [1 2] 2]';
const makers = { bytes: () => bytes, list: () => list, set: () => set, values: () => list.values(), typedValues: () => bytes.values(), keys: () => map.keys() };
for (const name in makers) check(name, all(makers[name]), plain);
check('pairs', [ pairs(bytes), pairs(list), pairs(set), pairs(map), keys(bytes) ], '[[0 1 1 2] [0 1 1 2] [1 1 2 2] [1 5 2 6] [0 1]]');

// [Symbol.iterator]
check('length with an iterator for all objects', changed(Object.prototype, Symbol.iterator, { value: two }, () => [ Array.from({ length: 1 }), Array.from({ length: 1 }, x => x) ]), '[[40 41] [40 41]]');
check('length without it', [ Array.from({ length: 1 }), Array.from({ length: 1 }, (x, i) => i) ], '[[undefined] [0]]');

// next
const ArrayIterator = getPrototypeOf([].values()), MapIterator = getPrototypeOf(map.keys());
const third = old => function () { const step = old.call(this); return step.done ? step : { done: false, value: Array.isArray(step.value) ? step.value : step.value * 3 }; };
const next = ArrayIterator.next, tripled = '[[3 6] [3 6] [3 6] [0 3 6] [3 6] [3 6] 6]';
for (const name of [ 'values', 'typedValues' ]) check(`next, ${name}`, changed(ArrayIterator, 'next', { value: third(next) }, () => all(makers[name])), tripled);
let steps = 0;
check('next, pairs', changed(ArrayIterator, 'next', { value() { steps++; return next.call(this); } }, () => [ pairs(bytes), pairs(list), keys(bytes) ]), '[[0 1 1 2] [0 1 1 2] [0 1]]');
check('steps', steps > 8, 'true');
check('next of a map', changed(MapIterator, 'next', { value: third(MapIterator.next) }, () => all(makers.keys)), tripled);
let closed = 0;
check('return', changed(ArrayIterator, 'return', { value() { closed++; return {}; } }, () => {
  for (const x of list.values()) break;
  for (const x of bytes.entries()) break;
  for (const x of bytes.keys()) break;
  try { Array.from(list.values(), () => { throw 1; }); } catch {}
  try { Array.from(bytes.keys(), () => { throw 1; }); } catch {}
  return closed;
}), '5');

// entries of single objects
check('own entries', (b => { b.entries = () => [ [ 'own', 1 ] ]; return pairs(b); })(new Uint8Array(3)), `['own' 1]`);
check('own entries of a list', (b => { b.entries = () => [ [ 'own', 1 ] ]; return pairs(b); })([ 5 ]), `['own' 1]`);
check('others', [ pairs(bytes), pairs(list) ], '[[0 1 1 2] [0 1 1 2]]');

// elements of prototypes
const holes = [ , 'b', , ];
check('holes read the prototype', changed(Array.prototype, 2, { value: 'p', writable: true }, () => [ Array.from(holes), Array.from(holes, x => x), [ ...holes ], [ 0, ...holes ], (a => { a.push(...holes); return a; })([]), collect(holes), pairs(holes) ]),
  `[[undefined 'b' 'p'] [undefined 'b' 'p'] [undefined 'b' 'p'] [0 undefined 'b' 'p'] [undefined 'b' 'p'] [undefined 'b' 'p'] [0 undefined 1 'b' 2 'p']]`);
let written = 0;
const setter = { get: () => 'got', set() { written++; } };
check('new elements do not reach setters', changed(Array.prototype, 1, setter, () => {
  const out = [ Array.from('abc'), Array.from('abc', x => x), Array.from({ length: 3 }), Array.from({ length: 3 }, (_, i) => i), [ ...'abc' ], [ 'x', ...'ab' ], Array.from(bytes), Array.from(two()), Array.from(map.keys()), Array.from({ length: 2, 0: 'k' }) ];
  return [ ...out, written ];
}), `[['a' 'b' 'c'] ['a' 'b' 'c'] [undefined undefined undefined] [0 1 2] ['a' 'b' 'c'] ['x' 'a' 'b'] [1 2] [40 41] [1 2] ['k' undefined] 0]`);
check('push reaches setters', changed(Array.prototype, 1, setter, () => { const a = [ 0 ]; a.push(...'bc'); return [ a.length, 1 in Object.keys(a), a[1], a[2], written ]; }), `[3 true 'got' 'c' 1]`);
check('push does not reach read-only ones', changed(Array.prototype, 1, { value: 'p' }, () => { const a = [ 0 ]; try { a.push(...'bc'); } catch (e) { return [ e.name, a.length, a[1] ]; } }), `['TypeError' 1 'p']`);
check('elements of all objects', changed(Object.prototype, 1, { value: 'all' }, () => [ Array.from({ length: 3 }), Array.from({ length: 2 }, x => x), Array.from([ , , 5 ]), [ ...[ , , ] ] ]), `[[undefined 'all' undefined] [undefined 'all'] [undefined 'all' 5] [undefined 'all']]`);
check('after all', [ all(makers.list), all(makers.bytes), Array.from({ length: 2 }), pairs(holes) ], `[${plain} ${plain} [undefined undefined] [0 undefined 1 'b' 2 undefined]]`);

console.log('ok');
