// regexes, texts, dates, collections and arrays get an object for their own properties once one is set: looking at them before,
// after and without one has to show the same
const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
const throws = (name, fn) => {
  let error;
  try {
    fn();
  } catch (e) {
    error = e;
  }
  check(`${name} throws`, error instanceof TypeError, true);
};

const symbol = Symbol('mark');
const show = v => typeof v === 'function' ? 'function' : typeof v === 'symbol' ? 'symbol' : String(v);
const flags = d => (d.writable ? 'w' : '-') + (d.enumerable ? 'e' : '-') + (d.configurable ? 'c' : '-');
const own = (o, key) => {
  const d = Object.getOwnPropertyDescriptor(o, key);
  const has = [ Object.hasOwn(o, key), Object.prototype.hasOwnProperty.call(o, key) ];
  check(`hasOwn of ${show(key)}`, has.join(), `${d !== undefined},${d !== undefined}`);
  check(`enumerable of ${show(key)}`, Object.prototype.propertyIsEnumerable.call(o, key), d !== undefined && d.enumerable);
  if (d === undefined) return 'none';
  return 'value' in d ? `${show(d.value)} ${flags(d)}` : `${typeof d.get}/${typeof d.set} ${flags(d)}`;
};
const forIn = o => {
  const out = [];
  for (const k in o) out.push(k);
  return out;
};
const lists = o => [ Object.keys(o), Object.getOwnPropertyNames(o), Object.getOwnPropertySymbols(o).map(String), forIn(o), Object.keys({ ...o }), Object.keys(Object.assign({}, o)),
  Reflect.ownKeys(o).map(String), Object.entries(o).map(x => x.join(':')), Object.keys(Object.getOwnPropertyDescriptors(o)) ].map(x => x.join()).join(' | ');

const kinds = {
  regex: () => /a(b)c/g,
  date: () => new Date(5),
  map: () => new Map([ [ 1, 2 ] ]),
  set: () => new Set([ 1 ]),
  promise: () => Promise.resolve(1),
  buffer: () => new ArrayBuffer(8),
  array: () => [ 'x', 'y', 'z' ],
  holes: () => [ 'x', , 'z' ],
  empty: () => [],
  text: () => new String('ab'),
  number: () => new Number(5),
  boolean: () => new Boolean(false),
  function: () => function named(a, b) {},
  error: () => new TypeError('bad'),
  object: () => ({ a: 1 })
};
const keys = [ 'length', '0', '1', '7', 'lastIndex', 'extra', 'a', symbol ];
const wants = {
  regex: [ 'lastIndex=0 w--', ' | lastIndex |  |  |  |  | lastIndex |  | lastIndex', ' lastIndex=0 w-- extra=1 wec', 'extra | lastIndex,extra |  | extra | extra | extra | lastIndex,extra | extra:1 | lastIndex,extra' ],
  date: [ '', ' |  |  |  |  |  |  |  | ', ' extra=1 wec', 'extra | extra |  | extra | extra | extra | extra | extra:1 | extra' ],
  array: [ 'length=3 w-- 0=x wec 1=y wec', '0,1,2 | 0,1,2,length |  | 0,1,2 | 0,1,2 | 0,1,2 | 0,1,2,length | 0:x,1:y,2:z | 0,1,2,length', ' length=3 w-- 0=x wec 1=y wec extra=1 wec',
    '0,1,2,extra | 0,1,2,length,extra |  | 0,1,2,extra | 0,1,2,extra | 0,1,2,extra | 0,1,2,length,extra | 0:x,1:y,2:z,extra:1 | 0,1,2,length,extra' ],
  holes: [ 'length=3 w-- 0=x wec', '0,2 | 0,2,length |  | 0,2 | 0,2 | 0,2 | 0,2,length | 0:x,2:z | 0,2,length', ' length=3 w-- 0=x wec extra=1 wec',
    '0,2,extra | 0,2,length,extra |  | 0,2,extra | 0,2,extra | 0,2,extra | 0,2,length,extra | 0:x,2:z,extra:1 | 0,2,length,extra' ],
  empty: [ 'length=0 w--', ' | length |  |  |  |  | length |  | length', ' length=0 w-- extra=1 wec', 'extra | length,extra |  | extra | extra | extra | length,extra | extra:1 | length,extra' ],
  text: [ 'length=2 --- 0=a -e- 1=b -e-', '0,1 | 0,1,length |  | 0,1 | 0,1 | 0,1 | 0,1,length | 0:a,1:b | 0,1,length', ' length=2 --- 0=a -e- 1=b -e- extra=1 wec',
    '0,1,extra | 0,1,length,extra |  | 0,1,extra | 0,1,extra | 0,1,extra | 0,1,length,extra | 0:a,1:b,extra:1 | 0,1,length,extra' ],
  function: [ 'length=2 --c', null, ' length=2 --c extra=1 wec', null ],
  object: [ 'a=1 wec', 'a | a |  | a | a | a | a | a:1 | a', ' extra=1 wec a=1 wec', 'a,extra | a,extra |  | a,extra | a,extra | a,extra | a,extra | a:1,extra:1 | a,extra' ]
};
for (const same of [ 'map', 'set', 'promise', 'buffer', 'number', 'boolean' ]) wants[same] = wants.date;

const describe = o => keys.map(k => [ show(k), own(o, k) ]).filter(x => x[1] !== 'none').map(x => x.join('=')).join(' ');
for (const kind in kinds) {
  if (!wants[kind]) continue;
  const [ before, listsBefore, after, listsAfter ] = wants[kind];
  for (const first of [ 'describe', 'lists', 'set', 'in' ]) {
    const o = kinds[kind]();
    if (first === 'describe') check(`${kind} before`, describe(o), before);
    if (first === 'lists' && listsBefore != null) check(`${kind} lists before`, lists(o), listsBefore);
    if (first === 'in') check(`${kind} in before`, [ 'extra' in o, symbol in o, 'toString' in o, 'lastIndex' in o ].join(), `false,false,true,${kind === 'regex'}`);
    check(`${kind} missing`, o.extra, undefined);
    o.extra = 1;
    check(`${kind} extra`, o.extra, 1);
    check(`${kind} after ${first}`, ' ' + describe(o), after[0] === ' ' ? after : ' ' + after);
    if (listsAfter != null) check(`${kind} lists after ${first}`, lists(o), listsAfter);
    o[symbol] = 2;
    check(`${kind} symbol`, own(o, symbol), '2 wec');
    check(`${kind} in after`, [ 'extra' in o, symbol in o, 'toString' in o, 'lastIndex' in o ].join(), `true,true,true,${kind === 'regex'}`);
    check(`${kind} symbols`, Object.getOwnPropertySymbols(o).map(String).join(), 'Symbol(mark)');
    check(`${kind} delete`, delete o.extra && own(o, 'extra'), 'none');
    Object.defineProperty(o, 'hidden', { value: 3, configurable: true });
    check(`${kind} hidden`, own(o, 'hidden'), '3 --c');
    check(`${kind} hidden from keys`, Object.keys(o).includes('hidden') || forIn(o).includes('hidden') || 'hidden' in { ...o }, false);
    Object.defineProperty(o, 'got', { get() { return this === o; }, enumerable: true, configurable: true });
    check(`${kind} got`, own(o, 'got'), 'function/undefined -ec');
    check(`${kind} got value`, o.got, true);
    check(`${kind} got copied`, { ...o }.got, true);
  }
}

// a regex keeps its place in the text, whatever was looked at
{
  const r = /./g, results = [];
  for (let i = 0; i < 6; i++) {
    const m = r.exec('abcd');
    results.push(m === null ? 'end' : m[0], r.lastIndex);
    if (i === 0) check('regex miss', r.nothing, undefined);
    if (i === 1) check('regex own', own(r, 'lastIndex'), '2 w--');
    if (i === 2) r.extra = 1;
    if (i === 3) check('regex own with others', own(r, 'lastIndex'), '4 w--');
  }
  check('regex results', results.join(), 'a,1,b,2,c,3,d,4,end,0,a,1');
  r.lastIndex = 3;
  check('regex set', r.exec('abcd')[0] + r.lastIndex, 'd4');
  Object.defineProperty(r, 'lastIndex', { value: 1, writable: false });
  check('regex read-only', own(r, 'lastIndex'), '1 ---');
  throws('regex exec', () => r.exec('abcd'));
  throws('regex set', () => { 'use strict'; r.lastIndex = 0; });
  const plain = /x/;
  Object.freeze(plain);
  check('regex frozen', own(plain, 'lastIndex'), '0 ---');
  check('regex frozen test', plain.test('x'), true);
}

// arrays with properties of their own: elements come and go as in others
{
  const tagged = () => {
    const a = [ 1, 2 ];
    a.start = 5;
    return a;
  };
  const push = (a, ...x) => a.push(...x), push1 = (a, x) => a.push(x);
  const text = a => Array.from(a, String).join();
  const a = tagged();
  for (let i = 0; i < 50; i++) check('push', push1(a, i), i + 3);
  check('push many', push(a, 'p', 'q', 'r'), 55);
  check('pushed', Array.from(a, String).join('').length + a.start, 2 + 10 + 80 + 3 + 5);
  check('push length', own(a, 'length'), '55 w--');
  a.length = 3;
  check('shortened', text(a) + own(a, 'length') + a.start, '1,2,03 w--5');
  check('pop', [ a.pop(), a.pop(), a.length, a.shift(), a.shift(), a.length ].map(String).join(), '0,2,1,1,undefined,0');
  check('pop length', own(a, 'length'), '0 w--');
  a[4] = 1;
  check('set past the end', a.length + own(a, 'length'), '55 w--');

  const fixed = tagged();
  Object.defineProperty(fixed, 'length', { writable: false });
  check('read-only length', own(fixed, 'length'), '2 ---');
  throws('push to read-only length', () => push1(fixed, 1));
  throws('pop from read-only length', () => fixed.pop());
  throws('length of read-only length', () => { 'use strict'; fixed.length = 1; });
  throws('define past read-only length', () => Object.defineProperty(fixed, 2, { value: 1 }));
  check('read-only elements', text(fixed) + fixed.length, '1,undefined2');
  fixed[0] = 9;
  check('read-only length, element set', text(fixed), '9,undefined');
  throws('writable again', () => Object.defineProperty(fixed, 'length', { writable: true }));
  Object.defineProperty(fixed, 'length', { value: 2 });

  const closed = Object.preventExtensions(tagged());
  throws('push to a closed one', () => push1(closed, 1));
  check('closed', text(closed) + closed.length, '1,22');

  const frozen = Object.freeze(tagged());
  throws('push to a frozen one', () => push1(frozen, 1));
  check('frozen', frozen.length + own(frozen, 'start'), '25 -e-');

  const mine = tagged();
  mine.push = function (x) { return `mine ${x} ${this.length}`; };
  check('own push', push1(mine, 3), 'mine 3 2');
  delete mine.push;
  check('own push gone', push1(mine, 3) + text(mine), '31,2,3');
  const named = tagged(), name = [ 'pu', 'sh' ].join('');
  named[name] = () => 'computed';
  check('own push, computed', push1(named, 3), 'computed');

  const other = Object.setPrototypeOf(tagged(), { push: x => `other ${x}`, __proto__: Array.prototype });
  check('push of a set prototype', push1(other, 3), 'other 3');
  class List extends Array { push(x) { return super.push(x * 2); } }
  const list = new List();
  list.start = 1;
  check('push of a class', push1(list, 3) + text(list) + list.start, '161');

  const many = tagged();
  for (let i = 0; i < 80; i++) many['key' + i] = i;
  check('push with many own keys', push1(many, 3) + text(many) + own(many, 'length') + many.key79, '31,2,33 w--79');

  const accessor = [ 1, 2, 3 ];
  Object.defineProperty(accessor, 1, { get: () => 'got', enumerable: true, configurable: true });
  check('push behind an accessor', push1(accessor, 4) + text(accessor), '41,got,3,4');
  check('element with a getter', own(accessor, '1') + own(accessor, '3'), 'function/undefined -ec4 wec');
  accessor.length = 1;
  check('accessor cut off', own(accessor, '1') + push1(accessor, 5) + text(accessor), 'none21,5');
  const sealed = [ 1, 2 ];
  Object.defineProperty(sealed, 0, { value: 1, writable: true, enumerable: true, configurable: false });
  throws('not configurable element', () => { 'use strict'; sealed.length = 0; });
  check('length stops there', sealed.length + own(sealed, '0'), '11 we-');
}

// a map's, set's or date's own property doesn't show up at others
{
  const one = new Map(), two = new Map();
  one.get = () => 'own';
  const get = m => m.get(1);
  check('own method of one', get(one) + get(two), 'ownundefined');
  two.extra = 1;
  check('own of the other', [ one.extra, Object.keys(one), Object.keys(two) ].join(), ',get,extra');
  check('text of a primitive', [ own('ab', 'length'), own('ab', 1), own('ab', 2), own('ab', 'x') ].join(), '2 ---,b -e-,none,none');
  check('number of a primitive', [ own(5, 'x'), own(true, 'toString'), own(Symbol.iterator, 'description') ].join(), 'none,none,none');
}
// an accessor of an index is still there when something was written to it
for (const make of [ () => [], () => [ 'x', 'y' ], () => (function () { return arguments; })('x') ]) {
  const o = make(), get = () => 'got', set = () => {};
  Object.defineProperty(o, '0', { get, set, configurable: true, enumerable: false });
  o[0] = 'written';
  const d = Object.getOwnPropertyDescriptor(o, '0');
  check('accessor of an index', `${d.get === get} ${d.set === set} ${flags(d)}`, 'true true --c');
  check('index enumerable', Object.prototype.propertyIsEnumerable.call(o, '0'), false);
  check('index is own', Object.hasOwn(o, 0), true);
}
console.log('ok');
