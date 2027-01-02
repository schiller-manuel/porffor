// reads and tests of keys on values of all types, plain objects or not: what they have themselves, what their prototypes have,
// and changes of both. each place below sees all of them
const check = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, want ${String(want)}`);
};
const isObject = x => (typeof x === 'object' && x !== null) || typeof x === 'function';
const fresh = k => typeof k === 'string' ? [ k.slice(0, 1), k.slice(1) ].join('') : k;
const attempt = f => {
  try {
    return f();
  } catch (e) {
    return e.name;
  }
};

const reads = [ x => x.mark, (x, k) => x[k], (x, k) => x[fresh(k)], x => x?.mark, x => { const { mark } = x; return mark; }, x => { let r; for (let i = 0; i < 3; i++) r = x.mark; return r; } ];
const tests = [ x => 'mark' in x, (x, k) => k in x, (x, k) => fresh(k) in x ];
const owns = [ (x, k) => Object.hasOwn(x, k), (x, k) => Object.prototype.hasOwnProperty.call(x, fresh(k)) ];
// each twice, so that caches answer the second time
const sees = (x, want, own, what) => {
  for (let i = 0; i < 2; i++) {
    reads.forEach((f, j) => check(f(x, 'mark'), want, `${what}, read ${j}`));
    owns.forEach((f, j) => check(f(x, 'mark'), own, `${what}, own ${j}`));
    tests.forEach((f, j) => check(attempt(() => f(x, 'mark')), isObject(x) ? own || want !== undefined : 'TypeError', `${what}, in ${j}`));
  }
};

class List extends Array {}
class Keyed extends Map { size2() { return this.size; } }
class Failure extends Error {}
class Point { x = 1; }
const kinds = {
  number: () => 5, nan: () => NaN, text: () => 'abc', 'wide text': () => 'ab\u1234', 'empty text': () => '', boolean: () => true, bigint: () => 5n, symbol: () => Symbol('some'),
  regex: () => /a/g, date: () => new Date(0), map: () => new Map([ [ 1, 2 ] ]), set: () => new Set(), weakmap: () => new WeakMap(), promise: () => Promise.resolve(1),
  buffer: () => new ArrayBuffer(8), view: () => new DataView(new ArrayBuffer(8)), array: () => [ 1, 2 ], 'empty array': () => [], bytes: () => new Uint8Array(4), floats: () => new Float64Array(2),
  function: () => function (a) {}, arrow: () => () => 1, class: () => class {}, error: () => new TypeError('bad'), 'text object': () => new String('ab'), 'number object': () => new Number(5),
  'boolean object': () => new Boolean(false), object: () => ({ a: 1 }), 'empty object': () => ({}), instance: () => new Point(), list: () => new List(1, 2), keyed: () => new Keyed(), failure: () => new Failure('bad')
};
const values = Object.entries(kinds).map(([ name, make ]) => ({ name, make, x: make() }));
const all = (want, what, own = false) => {
  for (const { name, x } of values) sees(x, typeof want === 'function' ? want(x, name) : want, own, `${name} ${what}`);
};
const protoOf = x => Object.getPrototypeOf(Object(x));
const inherits = (x, from) => {
  for (let p = protoOf(x); p !== null; p = Object.getPrototypeOf(p)) if (p === from) return true;
  return false;
};

all(undefined, 'without');
Object.prototype.mark = 'every';
all('every', 'of all');
Object.prototype.mark = 'each';
all('each', 'of all, changed');
// one prototype after the other gets its own
for (const { name, x } of values) {
  const p = protoOf(x);
  if (Object.hasOwn(p, 'mark') && p !== Object.prototype) continue;
  const before = p.mark;
  p.mark = name;
  sees(x, name, false, `${name} of its prototype`);
  for (const other of values) if (!inherits(other.x, p)) check(other.x.mark === name, false, `${other.name} from ${name}`);
    else sees(other.x, p === protoOf(other.x) || !Object.hasOwn(protoOf(other.x), 'mark') ? name : other.x.mark, false, `${other.name} from the prototype of ${name}`);
  let calls = 0;
  if (p !== Object.prototype) delete p.mark;
  Object.defineProperty(p, 'mark', { get() { 'use strict'; calls++; return Object.is(this, x) ? 'me' : 'other'; }, configurable: true, enumerable: true });
  sees(x, 'me', false, `${name} with a getter`);
  check(calls >= reads.length * 2, true, `${name} calls`);
  delete p.mark;
  if (p === Object.prototype) p.mark = before;
  sees(x, 'each', false, `${name} without its own`);
}
delete Object.prototype.mark;
all(undefined, 'without again');
Object.defineProperty(Object.prototype, 'mark', { value: 'read-only', configurable: true });
all('read-only', 'read-only one of all');
delete Object.prototype.mark;

// what they have themselves
for (const { name, make, x } of values) {
  if (!isObject(x)) continue;
  const one = make(), two = make();
  one.mark = 1;
  sees(one, 1, true, `own of ${name}`);
  sees(two, undefined, false, `the other ${name}`);
  one.mark = undefined;
  sees(one, undefined, true, `own undefined of ${name}`);
  one.first = 1;
  delete one.mark;
  sees(one, undefined, false, `deleted of ${name}`);
  Object.defineProperty(one, 'mark', { get() { return this === one; }, configurable: true });
  sees(one, true, true, `own getter of ${name}`);
  delete one.mark;
  Object.prototype.mark = 'every';
  sees(one, 'every', false, `inherited of ${name} with others`);
  for (let i = 0; i < 70; i++) two['key' + i] = i;
  sees(two, 'every', false, `inherited of ${name} with many`);
  two.mark = 2;
  sees(two, 2, true, `own of ${name} with many`);
  delete Object.prototype.mark;
  delete two.mark;
  sees(two, undefined, false, `${name} with many, without`);
  check(two[fresh('key33')], 33, `${name} with many`);
}

// other prototypes, none and handlers
for (const { name, make, x } of values) {
  if (!isObject(x)) continue;
  const one = make(), base = { mark: 'base' };
  // only the second object of a prototype gets a shape of its own
  Object.setPrototypeOf(make(), base);
  Object.setPrototypeOf(one, base);
  sees(one, 'base', false, `${name} with a set prototype`);
  one.other = 1;
  sees(one, 'base', false, `${name} with a set prototype and its own`);
  base.mark = 'changed';
  sees(one, 'changed', false, `${name}, changed`);
  delete base.mark;
  sees(one, undefined, false, `${name}, deleted`);
  Object.setPrototypeOf(one, null);
  sees(one, undefined, false, `${name} without a prototype`);
  check('toString' in one || one.toString !== undefined, false, `${name} without a prototype has no toString`);
  const asked = [];
  Object.setPrototypeOf(one, new Proxy({}, { get: (t, k, self) => { asked.push(k); return self === one ? 'handler' : 'other'; }, has: () => true }));
  sees(one, 'handler', false, `${name} with a handler`);
  check(asked.every(k => k === 'mark') && asked.length >= reads.length * 2, true, `${name} asks each time`);
}

// objects with the same own properties can have other prototypes by their type
{
  const named = [ new Map(), new Set(), new Date(0), Promise.resolve(), new WeakMap(), new ArrayBuffer(4), new Number(1), new Boolean(true) ];
  for (const x of named) x.extra = 1;
  const names = named.map(x => x.constructor.name);
  check(names.join(), 'Map,Set,Date,Promise,WeakMap,ArrayBuffer,Number,Boolean', 'constructors');
  const get = x => x.has, getTime = x => x.getTime, time = (x, k) => x[k], isTime = x => 'getTime' in x, then = x => x.then, value = x => x.extra;
  for (let i = 0; i < 3; i++) named.forEach((x, j) => {
    check(get(x), j === 0 ? Map.prototype.has : j === 1 ? Set.prototype.has : j === 4 ? WeakMap.prototype.has : undefined, `has of ${names[j]}`);
    check(getTime(x), j === 2 ? Date.prototype.getTime : undefined, `getTime of ${names[j]}`);
    check(time(x, 'getTime'), j === 2 ? Date.prototype.getTime : undefined, `computed getTime of ${names[j]}`);
    check(time(x, fresh('getTime')), j === 2 ? Date.prototype.getTime : undefined, `made getTime of ${names[j]}`);
    check(isTime(x), j === 2, `getTime in ${names[j]}`);
    check(then(x), j === 3 ? Promise.prototype.then : undefined, `then of ${names[j]}`);
    check(value(x), 1, `extra of ${names[j]}`);
  });
}

// constructors, replaced and put back
{
  const ctor = x => x.constructor, computed = (x, k) => x[k];
  const wants = [ [ 5, Number ], [ 'a', String ], [ true, Boolean ], [ 5n, BigInt ], [ /a/, RegExp ], [ new Date(), Date ], [ new Map(), Map ], [ [], Array ], [ () => 1, Function ], [ {}, Object ],
    [ new Keyed(), Keyed ], [ new List(), List ], [ new Failure(), Failure ], [ new RangeError(), RangeError ], [ new Uint8Array(1), Uint8Array ], [ new Point(), Point ], [ Point, Function ], [ function* () {}(), Object.getPrototypeOf(function* () {}).prototype.constructor ] ];
  const verify = what => {
    for (let i = 0; i < 2; i++) for (const [ x, want ] of wants) {
      check(ctor(x), want, `constructor ${what}`);
      check(computed(x, 'constructor'), want, `computed constructor ${what}`);
      check(computed(x, fresh('constructor')), want, `made constructor ${what}`);
    }
  };
  verify('as it is');
  for (const type of [ Number, String, Date, Map, RegExp, Array, Point ]) {
    const { prototype } = type, at = wants.filter(x => x[1] === type);
    prototype.constructor = Point;
    for (const x of at) x[1] = Point;
    verify(`of ${type.name} replaced`);
    prototype.constructor = type;
    for (const x of at) x[1] = type;
  }
  verify('put back');
}

// indexes, lengths and names that look like numbers
{
  const get = (x, k) => x[k], has = (x, k) => k in x, len = x => x.length;
  const list = [ 'a', , 'c' ], bytes = new Uint8Array([ 7, 8 ]), boxed = new String('xy'), r = /a/g;
  const cases = [
    [ list, [ 'a', undefined, 'c', undefined, undefined, undefined, undefined, undefined, 3 ] ],
    [ bytes, [ 7, 8, undefined, undefined, undefined, undefined, undefined, undefined, 2 ] ],
    [ boxed, [ 'x', 'y', undefined, undefined, undefined, undefined, undefined, undefined, 2 ] ],
    [ 'xy', [ 'x', 'y', undefined, undefined, undefined, undefined, undefined, undefined, 2 ] ],
    [ 5, Array(9).fill(undefined) ],
    [ new Date(0), Array(9).fill(undefined) ],
    [ r, Array(9).fill(undefined) ],
    [ (a, b) => 1, [ , , , , , , , , 2 ] ],
    [ { 1: 'one', '-1': 'minus' }, [ , 'one', , 'minus' ] ]
  ];
  const keys = [ '0', '1', '2', '-1', '01', '1.5', '4294967295', 'Infinity', 'length' ];
  const verify = (what, inherited = {}) => {
    for (let i = 0; i < 2; i++) for (const [ x, wants ] of cases) keys.forEach((k, j) => {
      // names of numbers never reach the prototypes of typed arrays
      const seen = x === bytes && k !== 'length' && k !== '01' ? undefined : inherited[k];
      const want = wants[j] ?? seen;
      check(get(x, k), want, `${k} ${what}`);
      check(get(x, fresh(k)), want, `made ${k} ${what}`);
      if (String(+k) === k) check(get(x, +k), want, `number ${k} ${what}`);
      if (isObject(x)) check(has(x, fresh(k)), want !== undefined, `${k} in ${what}`);
      if (k === 'length') check(len(x), want, 'length');
    });
  };
  verify('before');
  const inherited = { 1: 'p1', 2: 'p2', '-1': 'pm', '01': 'p01', '1.5': 'pf', 4294967295: 'big', Infinity: 'inf' };
  Object.assign(Object.prototype, inherited);
  verify('of all', inherited);
  for (const k in inherited) delete Object.prototype[k];
  verify('after');
  check([ get(r, 'lastIndex'), get(r, fresh('lastIndex')), has(r, 'lastIndex') ].join(), '0,0,true', 'lastIndex');
  r.test('ba');
  check([ get(r, 'lastIndex'), get(r, fresh('lastIndex')), r.lastIndex ].join(), '2,2,2', 'lastIndex after');
  r.own = 1;
  r.test('aaaa');
  check([ get(r, 'lastIndex'), get(r, fresh('lastIndex')), r.lastIndex ].join(), '3,3,3', 'lastIndex with an own property');
  list['01'] = 'own';
  list[-1] = 'before';
  check([ get(list, '01'), get(list, fresh('01')), get(list, '-1'), get(list, -1), get(list, '1'), list.length ].join(), 'own,own,before,before,,3', 'other keys of an array');
}

// symbols
{
  const get = (x, k) => x[k], has = (x, k) => k in x, known = Symbol('known');
  for (let i = 0; i < 2; i++) for (const { name, x } of values) check(get(x, known), undefined, `${name}[symbol]`);
  Object.prototype[known] = 'every';
  for (let i = 0; i < 2; i++) for (const { name, x } of values) {
    check(get(x, known), 'every', `${name}[inherited symbol]`);
    check(get(x, Symbol('known')), undefined, `${name}[other symbol]`);
    if (isObject(x)) check(has(x, known), true, `symbol in ${name}`);
  }
  for (const { name, make, x } of values) {
    if (!isObject(x)) continue;
    const one = make(), mine = Symbol();
    check(get(one, mine), undefined, `${name}[new symbol]`);
    one[mine] = name;
    one[known] = 1;
    for (let i = 0; i < 2; i++) check(`${get(one, mine)} ${get(one, known)} ${has(one, mine)}`, `${name} 1 true`, `own symbols of ${name}`);
    delete one[known];
    check(get(one, known), 'every', `${name}[deleted symbol]`);
  }
  delete Object.prototype[known];
  for (const { name, x } of values) check(get(x, known), undefined, `${name}[symbol] again`);
  check(typeof get([], Symbol.iterator) + typeof get({ a: 1, b: 2 }, Symbol.iterator) + typeof get('a', Symbol.iterator) + typeof get(5, Symbol.iterator), 'functionundefinedfunctionundefined', 'iterators');
}

// methods of classes that extend builtin ones, functions in functions
{
  const get = (x, k) => x[k], size = x => x.size2, m = new Keyed([ [ 1, 2 ] ]), plain = new Map();
  for (let i = 0; i < 2; i++) {
    check(size(m), Keyed.prototype.size2, 'method of a class');
    check(size(plain), undefined, 'not of its parent');
    check(get(m, 'get'), Map.prototype.get, 'inherited of a class');
  }
  check(m.size2(), 1, 'called');
  Object.setPrototypeOf(Keyed.prototype, Date.prototype);
  check([ get(m, 'get'), typeof get(m, 'getTime') ].join(), ',function', 'its parent replaced');
  Object.setPrototypeOf(Keyed.prototype, Map.prototype);
  check(get(m, 'get'), Map.prototype.get, 'put back');
  function f() {}
  f.sub = f;
  f.call2 = 1;
  for (let i = 0; i < 2; i++) check([ get(f, 'sub') === f, get(f, 'call') === Function.prototype.call, get(f, 'name'), get(f, 'length'), get(f, 'nothing'), get(f, 'prototype') === f.prototype ].join(), 'true,true,f,0,,true', 'function');
}

// places that see functions remember where these have a key, next to plain objects with the same keys
{
  const read = x => x.deep, call = (x, v) => x.run(v), write = (x, v) => { x.deep = v; return x.deep; };
  const make = n => { const f = () => n; f.deep = n; f.run = v => v + n; return f; };
  const like = n => {
    const o = { deep: n, run: v => v - n };
    return Object.defineProperties({}, { length: { value: 0, configurable: true }, name: { value: 'f', configurable: true }, ...Object.getOwnPropertyDescriptors(o) });
  };
  const all = [ make(1), like(2), make(3), () => 0, class { static deep = 5; static run(v) { return v * 5; } }, { deep: 6, run: v => v * 6 }, [], { run: v => v, deep: 8 }, function () {} ];
  const calls = [ 0, 1, 2, 4, 5, 7 ];
  const verify = (deep, run, what) => {
    for (let i = 0; i < 3; i++) {
      check(all.map(read).map(String).join(), deep, `${what}, read`);
      check(calls.map(i => call(all[i], 10)).join(), run, `${what}, called`);
    }
  };
  verify('1,2,3,undefined,5,6,undefined,8,undefined', '11,8,13,50,60,10', 'functions');
  const text = x => x.toString, bound = x => x.bind, twins = [ all[1], all[0], all[1], all[2] ];
  for (let i = 0; i < 3; i++) for (const x of twins) {
    check(text(x), x === all[1] ? Object.prototype.toString : Function.prototype.toString, 'inherited, plain first');
    check(bound(all[0]), Function.prototype.bind, 'inherited by functions');
    check(bound(all[1]), undefined, 'only by functions');
  }
  for (const x of all) check(write(x, 'new'), 'new', 'written');
  verify('new,new,new,new,new,new,new,new,new', '11,8,13,50,60,10', 'written');
  Object.defineProperty(all[0], 'deep', { get() { return this === all[0] ? 'got' : 'wrong'; }, configurable: true });
  delete all[2].deep;
  Object.defineProperty(all[3], 'deep', { value: 'fixed', writable: false });
  Object.freeze(all[4]);
  all[0].run = v => v / 2;
  verify('got,new,undefined,fixed,new,new,new,new,new', '5,8,13,50,60,10', 'changed');
  check(write(all[3], 'other') + write(all[4], 'other') + write(all[0], 'other') + write(all[2], 'back'), 'fixednewgotback', 'not written');
  for (let i = 0; i < 40; i++) all[2]['more' + i] = i;
  verify('got,new,back,fixed,new,new,new,new,new', '5,8,13,50,60,10', 'with more');
  for (let i = 0; i < 70; i++) all[8]['more' + i] = all[2]['many' + i] = i;
  all[8].deep = 9;
  verify('got,new,back,fixed,new,new,new,new,9', '5,8,13,50,60,10', 'with many');
}
console.log('ok');
