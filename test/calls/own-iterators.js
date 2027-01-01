// iterators written by the program: results of all shapes, methods under symbols, iterators of others handed on
const check = (name, got, want) => {
  if (got !== want) throw new Error(name + ': ' + got + ', not ' + want);
};
const log = [];
const logged = () => log.splice(0).join(' ');
const attempt = f => {
  try {
    return f();
  } catch (e) {
    return e instanceof Error ? e.constructor.name : 'thrown ' + String(e);
  }
};
const walk = (list, each) => {
  for (const x of list) each(x);
};
const all = list => {
  const out = [];
  for (const x of list) out.push(x);
  return out.join();
};
// gives what next(i) gives
const own = (next, more) => ({
  [Symbol.iterator]() {
    let i = 0;
    return { next: () => next(i++), ...more };
  }
});

class Result {
  constructor(value, done) {
    this.value = value;
    this.done = done;
  }
}
class Watched {
  #value;
  constructor(value, done) {
    this.#value = value;
    this.end = done;
  }
  get done() { log.push('done'); return this.end; }
  get value() { log.push('value'); return this.#value; }
}
class Mixed extends Watched {
  constructor(value) {
    super(value, false);
    Object.defineProperty(this, 'value', { value, enumerable: true });
  }
}
const dictionary = (value, done) => {
  const out = {};
  for (let i = 0; i < 100; i++) out['key' + i] = i;
  for (let i = 0; i < 100; i++) delete out['key' + i];
  out.value = value;
  out.done = done;
  return out;
};
const shapes = [
  i => ({ value: i, done: false }),
  i => ({ done: false, value: i }),
  i => ({ value: i }),
  i => ({ done: 0, value: i, more: 1 }),
  i => ({ a: 1, value: i, done: '' }),
  i => ({ a: 1, b: 2, done: NaN, value: i }),
  i => ({ c: 1, value: i, done: null }),
  i => ({ d: 1, done: undefined, value: i }),
  i => ({ e: 1, f: 2, g: 3, value: i, done: -0 }),
  i => ({ g: 1, f: 2, e: 3, done: false, value: i }),
  i => ({ g: 1, f: 2, e: 3, done: false, h: 4, value: i }),
  i => new Result(i, false),
  i => Object.create({ value: i, done: false }),
  i => Object.create({ done: false }, { value: { value: i } }),
  i => Object.create({ value: i }, { done: { get: () => false } }),
  i => ({ __proto__: null, value: i, done: false }),
  i => ({ get value() { return i; }, done: false }),
  i => new Watched(i, false),
  i => new Mixed(i),
  i => Object.assign([ 1, 2 ], { value: i, done: false }),
  i => Object.assign(() => 0, { value: i, done: false }),
  i => Object.assign(new Map(), { value: i }),
  i => new Proxy({ value: i, done: false }, {}),
  i => dictionary(i, false),
  i => Object.freeze({ value: i, done: false })
];

// results of all kinds in one loop
for (const step of [ 1, 7, 11, 24 ]) {
  let sum = 0;
  const many = own(i => i < 200 ? shapes[i * step % shapes.length](i) : { value: 1000, done: true });
  for (const x of many) sum += x;
  check('all kinds', sum, 19900);
  log.length = 0;
  check('all kinds spread', [ ...many ].length, 200);
  log.length = 0;
}
for (const [ i, shape ] of shapes.entries()) {
  check('kind ' + i, all(own(n => n < 5 ? shape(n) : { done: true })), '0,1,2,3,4');
  log.length = 0;
}
{
  check('no value', all(own(i => ({ done: i > 2 }))), ',,');
  let n = 0;
  walk(own(i => ({ done: i > 2 })), x => { if (x === undefined) n++; });
  check('no value is undefined', n, 3);
  // read by the first one's shape
  check('same keys, others inherited', all(own(i => i < 2 ? { value: i, done: false } : i < 4 ? Object.create({ done: false }, { value: { value: i, enumerable: true } }) : { value: i, done: true })), '0,1,2,3');
}

// what ends a loop
{
  const ends = [ true, 1, -1, 0.5, Infinity, 'x', '0', {}, [], () => 0, Symbol.iterator, 1n, -5n, 10n ** 30n ];
  const goes = [ false, 0, -0, NaN, '', null, undefined, 0n ];
  for (const make of [ (value, done) => ({ value, done }), (value, done) => new Result(value, done), dictionary, (value, done) => ({ value, get done() { return done; } }) ]) {
    for (const end of ends) check('ends with ' + String(end), all(own(i => make(i, i > 1 && end))), '0,1');
    for (const go of goes) check('goes on with ' + String(go), all(own(i => make(i, i > 1 ? true : go))), '0,1');
  }
}

// order of the reads, value is not read at the end
{
  walk(own(i => new Watched(i, i > 1)), x => log.push(x));
  check('order', logged(), 'done value 0 done value 1 done');
  const [ a, b ] = own(i => new Watched(i, false), { return() { log.push('return'); return {}; } });
  check('order of a pattern', a + ' ' + b + ' ' + logged(), '0 1 done value done value return');
  const [ c, ...d ] = own(i => new Watched(i, i > 2));
  check('order of a rest', c + ' ' + d + ' ' + logged(), '0 1,2 done value done value done value done');
  check('order of a spread', [ ...own(i => new Watched(i, i > 1)) ] + ' ' + logged(), '0,1 done value done value done');
}

// no objects
for (const wrong of [ undefined, null, 1, NaN, 'text', true, false, Symbol.iterator, 5n ]) {
  const back = { return() { log.push('return'); return {}; } };
  const bad = own(i => i < 2 ? { value: i, done: false } : wrong, back);
  check('no object', attempt(() => walk(bad, x => log.push(x))) + ' ' + logged(), 'TypeError 0 1');
  check('no object to spread', attempt(() => [ ...bad ]) + logged(), 'TypeError');
  check('no object for a pattern', attempt(() => { const [ , , x ] = bad; }) + logged(), 'TypeError');
  function* passes() { yield* bad; }
  check('no object to pass on', attempt(() => [ ...passes() ]) + logged(), 'TypeError');
}

// next: read once, called with the iterator and without arguments
{
  const it = {
    i: 0,
    [Symbol.iterator]() { log.push('iterator'); return this; },
    get next() {
      log.push('next');
      return function () {
        'use strict';
        log.push(arguments.length + (this === it ? '' : ' wrong this'));
        return { value: this.i++, done: this.i > 3 };
      };
    }
  };
  walk(it, () => {});
  check('next is read once', logged(), 'iterator next 0 0 0 0');
  it.i = 0;
  function* passes() { yield* it; }
  walk(passes(), () => {});
  check('next of yield*', logged(), 'iterator next 1 1 1 1');

  class Steps {
    constructor(to) { this.i = 0; this.to = to; }
    [Symbol.iterator]() { return this; }
    next() { return this.i < this.to ? { value: this.i++, done: false } : { value: undefined, done: true }; }
  }
  const steps = new Steps(4), seen = [];
  for (const x of steps) {
    seen.push(x);
    if (x === 1) steps.next = () => ({ value: 'other', done: true });
  }
  check('a next replaced in the loop', seen.join(), '0,1,2,3');
  check('and used by the next loop', all(steps), '');
  delete steps.next;
  steps.i = 2;
  check('and gone again', all(steps), '2,3');
  const before = Steps.prototype.next;
  Steps.prototype.next = function () { return { value: 'new', done: this.i++ > 1 }; };
  check('replaced for all', all(new Steps(5)), 'new,new');
  Steps.prototype.next = before;
  check('and back', all(new Steps(3)), '0,1,2');

  // all that can be called
  let n = 0;
  const step = function () { return { value: n++, done: n > 3 }; };
  const array = [ 'a', 'b' ];
  const kinds = {
    arrow: () => ({ value: n++, done: n > 3 }),
    bound: step.bind(null),
    proxy: new Proxy(step, {}),
    async: async () => 1,
    builtin: array.values().next.bind(array.values()),
    none: undefined,
    nothing: null,
    number: 5,
    text: 'next',
    object: {},
    constructed: class {}
  };
  const wants = { arrow: '0,1,2', bound: '0,1,2', proxy: '0,1,2', builtin: 'a,b' };
  for (const kind in kinds) {
    n = 0;
    if (kind === 'async') {
      let i = 0;
      check('a promise is a result', attempt(() => walk({ [Symbol.iterator]: () => ({ next: kinds.async }) }, x => { if (x !== undefined || i++ > 3) throw 'enough'; })), 'thrown enough');
      continue;
    }
    check('next: ' + kind, attempt(() => all({ [Symbol.iterator]: () => ({ next: kinds[kind], return() { log.push('return'); } }) })) + logged(), wants[kind] ?? 'TypeError');
  }
}

// who closes an iterator
{
  const closed = (next, back = () => ({})) => own(next, { return() { log.push('return' + arguments.length); return back(); } });
  const thrown = kind => own => attempt(() => walk(own, x => { log.push(x); if (x === 1 && kind) throw 'body'; })) + ' ' + logged();
  check('done', thrown(false)(closed(i => ({ value: i, done: i > 1 }))), 'undefined 0 1');
  check('body throws', thrown(true)(closed(i => ({ value: i, done: false }))), 'thrown body 0 1 return0');
  check('body and return throw', thrown(true)(closed(i => ({ value: i, done: false }), () => { throw 'return'; })), 'thrown body 0 1 return0');
  check('body throws, no object', thrown(true)(closed(i => ({ value: i, done: false }), () => 1)), 'thrown body 0 1 return0');
  check('next throws', thrown(false)(closed(i => { if (i === 2) throw 'next'; return { value: i, done: false }; })), 'thrown next 0 1');
  check('done throws', thrown(false)(closed(i => ({ value: i, get done() { if (i === 2) throw 'done'; return false; } }))), 'thrown done 0 1');
  check('value throws', thrown(false)(closed(i => ({ done: false, get value() { if (i === 2) throw 'value'; return i; } }))), 'thrown value 0 1');
  const leaves = own => attempt(() => { for (const x of own) { log.push(x); if (x === 1) break; } return 'left'; }) + ' ' + logged();
  check('break', leaves(closed(i => ({ value: i, done: false }))), 'left 0 1 return0');
  check('break, no object', leaves(closed(i => ({ value: i, done: false }), () => 1)), 'TypeError 0 1 return0');
  check('break, return throws', leaves(closed(i => ({ value: i, done: false }), () => { throw 'return'; })), 'thrown return 0 1 return0');
  check('break, no return', leaves(own(i => ({ value: i, done: false }))), 'left 0 1');
  const nested = own => { for (const a of own) for (const b of own) { log.push(a + '' + b); if (b === 1) return 'out'; } };
  check('leaves two loops', nested(closed(i => ({ value: i, done: false }))) + ' ' + logged(), 'out 00 01 return0 return0');
  check('goes on', attempt(() => { outer: for (const a of closed(i => ({ value: i, done: i > 1 }))) for (const b of closed(i => ({ value: i, done: false }))) { log.push(a + '' + b); if (b === a) continue outer; } }) + ' ' + logged(), 'undefined 00 return0 10 11 return0');
}

// loops in next and in what reads its results
{
  const inner = own(i => ({ value: i, done: i > 2 }));
  const outer = own(i => {
    let sum = i;
    for (const x of inner) sum += x;
    return { get done() { for (const x of inner) log.push(x); return sum > 5; }, get value() { return [ ...inner ].length + sum; } };
  });
  check('loops in results', all(outer) + ' ' + logged(), '6,7,8 0 1 2 0 1 2 0 1 2 0 1 2');
  // the same iterator in both loops
  const shared = own(i => ({ value: i, done: i > 6 }))[Symbol.iterator]();
  shared[Symbol.iterator] = () => shared;
  const seen = [];
  for (const x of shared) {
    seen.push(x);
    for (const y of shared) {
      seen.push('i' + y);
      if (y % 3 === 0) break;
    }
  }
  check('one iterator in two loops', seen.join(), '0,i1,i2,i3,4,i5,i6');
  // results that change
  const one = { value: 0, done: false };
  check('one object for all results', all(own(i => { one.value = i; one.done = i > 2; one['extra' + i] = i; return one; })), '0,1,2');
  const garbage = own(i => { let last; for (let k = 0; k < 2000; k++) last = { value: [ i, k ], done: i > 20 }; return last; });
  let n = 0;
  for (const [ i, k ] of garbage) n += i + k;
  check('garbage in next', n, 210 + 1999 * 21);
}

// a prototype of results that changes in the loop
{
  const proto = { done: false }, seen = [];
  const make = i => { const out = Object.create(proto); out.value = i; return out; };
  for (const x of own(make)) {
    seen.push(x);
    if (x === 2) Object.defineProperty(proto, 'done', { get() { return this.value > 4; }, configurable: true });
    if (x > 9) break;
  }
  check('done becomes a getter', seen.join(), '0,1,2,3,4');
  delete proto.done;
  let n = 0;
  for (const x of own(make)) {
    if (++n === 3) proto.done = 'yes';
    if (n > 9) break;
  }
  check('done appears', n, 3);
  const base = {}, other = { done: 1 };
  const deep = i => { const out = Object.create(base); out.value = i; return out; };
  n = 0;
  for (const x of own(deep)) {
    if (++n === 4) Object.setPrototypeOf(base, other);
    if (n > 9) break;
  }
  check('done comes with another prototype', n, 4);
}

// [Symbol.iterator] and what it gives
{
  const items = [ 1, 2, 3 ], map = new Map([ [ 'a', 1 ], [ 'b', 2 ], [ 'c', 3 ] ]), set = new Set([ 'x', 'y' ]);
  const gives = f => all({ [Symbol.iterator]: f });
  check('array', gives(() => items[Symbol.iterator]()), '1,2,3');
  check('values', gives(() => items.values()), '1,2,3');
  check('keys', gives(() => items.keys()), '0,1,2');
  check('entries', gives(() => items.entries()), '0,1,1,2,2,3');
  check('map', gives(() => map[Symbol.iterator]()), 'a,1,b,2,c,3');
  check('map values', gives(() => map.values()), '1,2,3');
  check('map keys', gives(() => map.keys()), 'a,b,c');
  check('map entries', gives(() => map.entries()), 'a,1,b,2,c,3');
  check('set', gives(() => set[Symbol.iterator]()), 'x,y');
  check('set values', gives(() => set.values()), 'x,y');
  check('set entries', gives(() => set.entries()), 'x,x,y,y');
  check('text', gives(() => 'aé€😀'[Symbol.iterator]()), 'a,é,€,😀');
  check('bytes', gives(() => new Uint8Array([ 5, 6 ]).values()), '5,6');
  check('generator', gives(function* () { yield* items; }), '1,2,3');
  check('helper', gives(() => items.values().map(x => x * 2)), '2,4,6');
  check('no iterator', [ undefined, null, 1, 'text', Symbol.iterator ].map(x => attempt(() => gives(() => x))).join(), 'TypeError,TypeError,TypeError,TypeError,TypeError');
  check('no next', attempt(() => gives(() => items)), 'TypeError');
  check('not a function', [ undefined, null, 1, 'text', {} ].map(x => attempt(() => all({ [Symbol.iterator]: x }))).join(), 'TypeError,TypeError,TypeError,TypeError,TypeError');

  // one that has begun
  const begun = items.values();
  begun.next();
  check('one that has begun', gives(() => begun), '2,3');
  check('and is over', gives(() => begun), '');
}

// lists that change behind their iterator
{
  const list = { items: [ 1, 2, 3 ], [Symbol.iterator]() { return this.items[Symbol.iterator](); } };
  const during = change => {
    list.items = [ 1, 2, 3 ];
    const seen = [];
    for (const x of list) {
      seen.push(String(x));
      if (seen.length === 1) change(list.items);
      if (seen.length > 9) break;
    }
    return seen.join();
  };
  check('grows', during(a => a.push(4, 5)), '1,2,3,4,5');
  check('shrinks', during(a => { a.length = 1; }), '1');
  check('gets holes', during(a => { delete a[1]; }), '1,undefined,3');
  check('gets longer', during(a => { a.length = 5; }), '1,2,3,undefined,undefined');
  check('becomes another', during(() => { list.items = []; }), '1,2,3');
  check('loses the first', during(a => { a.shift(); }), '1,3');
  Array.prototype[1] = 'inherited';
  check('holes look at the prototype', during(a => { delete a[1]; }), '1,inherited,3');
  delete Array.prototype[1];

  const registry = { map: null, [Symbol.iterator]() { return this.map[this.kind](); } };
  const changed = (kind, change) => {
    registry.kind = kind;
    registry.map = new Map([ [ 'a', 1 ], [ 'b', 2 ], [ 'c', 3 ], [ 'd', 4 ] ]);
    const seen = [];
    for (const x of registry) {
      seen.push(String(x));
      if (seen.length === 2) change(registry.map);
      if (seen.length > 9) break;
    }
    return seen.join(' ');
  };
  check('map grows', changed('values', m => m.set('e', 5)), '1 2 3 4 5');
  check('map loses the next', changed('values', m => m.delete('c')), '1 2 4');
  check('map loses all others', changed('keys', m => { m.delete('c'); m.delete('d'); }), 'a b');
  check('map loses the first', changed('keys', m => m.delete('a')), 'a b c d');
  check('map is cleared', changed('entries', m => m.clear()), 'a,1 b,2');
  check('map is filled again', changed('entries', m => { m.clear(); m.set('x', 9); }), 'a,1 b,2 x,9');
  check('map drops many', changed('values', m => { for (let i = 0; i < 100; i++) m.set(i, 'n' + i); for (let i = 0; i < 99; i++) m.delete(i); }), '1 2 3 4 n99');
  check('a value changes', changed('values', m => m.set('d', 'new')), '1 2 3 new');

  const bag = { set: null, [Symbol.iterator]() { return this.set.values(); } };
  bag.set = new Set([ 1, 2, 3 ]);
  const seen = [];
  for (const x of bag) {
    seen.push(x);
    if (x < 6) bag.set.add(x + 3);
    bag.set.delete(x);
  }
  check('set changes', seen.join(), '1,2,3,4,5,6,7,8');
  const pairs = { [Symbol.iterator]() { return new Set([ 'p', 'q' ]).entries(); } };
  walk(pairs, pair => { log.push(pair.length + pair[0] + pair[1]); pair.length = 0; });
  check('pairs are new', logged(), '2pp 2qq');
}

// methods under symbols: found in prototypes, until something changes there
{
  class Base {
    constructor(n) { this.n = n; }
    *[Symbol.iterator]() { yield 'base' + this.n; }
  }
  class Middle extends Base {}
  class Top extends Middle {}
  const o = new Top(1), plain = new Base(2);
  const same = want => { for (let i = 0; i < 3; i++) check('finds the right one', all(o), want); };
  same('base1');
  Middle.prototype[Symbol.iterator] = function* () { yield 'middle' + this.n; };
  same('middle1');
  Object.defineProperty(Top.prototype, Symbol.iterator, { get() { log.push('get'); return function* () { yield 'got' + this.n; }; }, configurable: true });
  same('got1');
  check('getter', logged(), 'get get get');
  o[Symbol.iterator] = undefined;
  Object.defineProperty(o, Symbol.iterator, { value: function* () { yield 'own' + this.n; }, configurable: true, writable: true });
  same('own1');
  check('others keep theirs', all(plain), 'base2');
  delete o[Symbol.iterator];
  same('got1');
  delete Top.prototype[Symbol.iterator];
  same('middle1');
  delete Middle.prototype[Symbol.iterator];
  same('base1');
  Object.setPrototypeOf(Middle.prototype, { [Symbol.iterator]: () => [ 'moved' ].values() });
  same('moved');
  Object.setPrototypeOf(Top.prototype, null);
  check('none left', attempt(() => all(o)), 'TypeError');
  Object.setPrototypeOf(o, Base.prototype);
  same('base1');
  Base.prototype[Symbol.iterator] = 5;
  check('no function any more', attempt(() => all(o)), 'TypeError');
  Base.prototype[Symbol.iterator] = function* () { yield 'last' + this.n; };
  same('last1');
  logged();

  // in the loop
  let round = 0;
  const seen = [];
  for (const x of { *[Symbol.iterator]() { while (round < 4) yield round++; } }) {
    if (x === 1) Base.prototype[Symbol.iterator] = function* () { yield 'late'; };
    if (x === 2) delete Base.prototype[Symbol.iterator];
    seen.push(attempt(() => all(plain)));
  }
  check('changes in a loop', seen.join(' '), 'last2 late TypeError TypeError');
}

// other symbols
{
  const kind = Symbol('kind'), size = Symbol('size'), hidden = Symbol(), none = Symbol('none');
  class Shape {
    [kind]() { return 'shape'; }
    get [size]() { return this.w * 2; }
    constructor(w) { this.w = w; }
  }
  Shape.prototype[hidden] = 1;
  class Box extends Shape {
    [kind]() { return 'box of ' + super[kind](); }
  }
  const read = (o, key) => o[key];
  const list = [ new Shape(1), new Box(2), new Shape(3), new Box(4) ];
  const text = () => list.map(o => o[kind]() + o[size] + read(o, hidden) + read(o, none)).join();
  check('symbols', text(), 'shape21undefined,box of shape41undefined,shape61undefined,box of shape81undefined');
  check('again', text(), 'shape21undefined,box of shape41undefined,shape61undefined,box of shape81undefined');
  Shape.prototype[hidden] = 'x';
  Box.prototype[none] = 'n';
  list[2][hidden] = 'own';
  check('changed', text(), 'shape2xundefined,box of shape4xn,shape6ownundefined,box of shape8xn');
  list[0][none] = undefined;
  list[1][none] = 0;
  delete Box.prototype[none];
  delete list[2][hidden];
  check('changed back', text(), 'shape2xundefined,box of shape4x0,shape6xundefined,box of shape8xundefined');

  // symbols that come and go
  let sum = 0;
  for (let i = 0; i < 3000; i++) {
    const key = Symbol('s' + i % 3), proto = { [key]: i }, o = Object.create(proto);
    sum += o[key];
    proto[key] = 1;
    sum += read(o, key);
    if (read(o, kind) !== undefined || read(proto, none) !== undefined) throw new Error('wrong symbol');
  }
  check('many symbols', sum, 3000 * 2999 / 2 + 3000);

  // of what isn't an object
  Object.prototype[none] = 'all';
  Number.prototype[kind] = 'number';
  String.prototype[kind] = 'string';
  const values = [ 1, 'a', [ 1 ], () => 0, new Map(), new Uint8Array(1), true, {}, Object.create(null) ];
  for (let i = 0; i < 2; i++) check('kinds of values', values.map(x => read(x, none) + '/' + read(x, kind)).join(),
    'all/number,all/string,all/undefined,all/undefined,all/undefined,all/undefined,all/undefined,all/undefined,undefined/undefined');
  delete Object.prototype[none];
  delete Number.prototype[kind];
  delete String.prototype[kind];
  check('and none', values.map(x => read(x, none) + '/' + read(x, kind)).every(x => x === 'undefined/undefined'), true);

  class Money {
    constructor(n) { this.n = n; }
    [Symbol.toPrimitive](hint) { return hint === 'string' ? '$' + this.n : this.n; }
    get [Symbol.toStringTag]() { return 'Money'; }
    static [Symbol.hasInstance](x) { return x === 5; }
  }
  const five = new Money(5);
  check('known symbols', [ five + 1, `${five}`, five * 2, Object.prototype.toString.call(five), 5 instanceof Money, five instanceof Money ].join(), '6,$5,10,[object Money],true,false');
  Money.prototype[Symbol.toPrimitive] = () => 7;
  check('and replaced', [ five + 1, `${five}`, five * 2 ].join(), '8,7,14');
}

// generators whose next isn't the usual one
{
  class Bag {
    constructor(...items) { this.items = items; }
    *[Symbol.iterator]() { for (const x of this.items) yield x; }
  }
  const bag = new Bag(1, 2, 3), method = Bag.prototype[Symbol.iterator], generators = Object.getPrototypeOf(method).prototype;
  const twice = function () { const r = generators.next.call(this); return { value: r.value * 2, done: r.done }; };
  check('usual', all(bag) + ' ' + all(bag), '1,2,3 1,2,3');
  method.prototype.next = twice;
  check('next in its prototype', all(bag) + ' ' + [ ...bag ], '2,4,6 2,4,6');
  delete method.prototype.next;
  check('usual again', all(bag) + ' ' + [ ...bag ], '1,2,3 1,2,3');
  const usual = method.prototype;
  method.prototype = Object.create(usual, { next: { value: twice } });
  check('another prototype', all(bag), '2,4,6');
  method.prototype = usual;
  check('the first prototype', all(bag), '1,2,3');
  method.prototype = null;
  check('no prototype', all(bag), '1,2,3');
  method.prototype = 5;
  check('a number', all(bag) + ' ' + all(bag), '1,2,3 1,2,3');
  method.prototype = { next: twice };
  check('a plain object', all(bag), '2,4,6');
  method.prototype = usual;
  check('back', all(bag) + ' ' + all(bag), '1,2,3 1,2,3');
  Object.setPrototypeOf(usual, { next: twice });
  check('another chain', all(bag), '2,4,6');
  Object.setPrototypeOf(usual, generators);
  check('the usual chain', all(bag), '1,2,3');

  const own = { [Symbol.iterator]() { const g = bag[Symbol.iterator](); g.next = twice; return g; } };
  check('next of its own', all(own) + ' ' + all(bag), '2,4,6 1,2,3');
  let made = 0;
  const makers = [ 1, 2, 3 ].map(n => ({ *[Symbol.iterator]() { made++; yield n; yield n * 10; } }));
  check('many functions', makers.map(all).join() + makers.map(all).join(';') + made, '1,10,2,20,3,301,10;2,20;3,306');
  makers[1][Symbol.iterator].prototype.next = () => ({ done: true });
  check('one of them', makers.map(all).join(';'), '1,10;;3,30');

  const next = generators.next;
  generators.next = function () { log.push('n'); return next.call(this); };
  check('for all', all(bag) + ' ' + logged(), '1,2,3 n n n n');
  generators.next = next;
  check('and back', all(bag) + logged(), '1,2,3');
}

// all that takes them
const taken = async () => {
  class Pairs {
    constructor(n) { this.n = n; }
    [Symbol.iterator]() { let i = 0; return { next: () => i < this.n ? { value: [ 'k' + i, i++ ], done: false } : { value: 'end', done: true } }; }
  }
  const pairs = new Pairs(3);
  const [ first, , ...rest ] = pairs;
  check('pattern', first + ' ' + rest.length + rest[0], 'k0,0 1k2,2');
  const [ a, b, c, d = 'none' ] = pairs;
  check('pattern with a default', d + c, 'nonek2,2');
  check('spread', [ 0, ...pairs, 4 ].join(), '0,k0,0,k1,1,k2,2,4');
  check('arguments', ((...list) => list.length)(1, ...pairs, ...pairs), 7);
  check('from', Array.from(pairs, x => x[1] * 2).join(), '0,2,4');
  check('map', new Map(pairs).get('k2'), 2);
  check('set', new Set(pairs).size, 3);
  check('object', JSON.stringify(Object.fromEntries(pairs)), '{"k0":0,"k1":1,"k2":2}');
  function* passes() { return yield* pairs; }
  const g = passes();
  let last;
  while (!(last = g.next()).done);
  check('passed on', [ ...passes() ].length + last.value, '3end');
  check('promises', (await Promise.all(pairs)).join(), 'k0,0,k1,1,k2,2');
  const seen = [];
  for await (const [ k ] of pairs) seen.push(k);
  check('for await', seen.join(), 'k0,k1,k2');
  const weak = new WeakSet(pairs);
  check('weak set', weak.has(first), false);
  check('sum', [ ...pairs ].reduce((n, x) => n + x[1], 0), 3);

  class Evens extends Iterator {
    constructor(to) { super(); this.i = 0; this.to = to; }
    next() { this.i += 2; return { value: this.i, done: this.i > this.to }; }
  }
  check('a class of iterators', all(new Evens(8)), '2,4,6,8');
  check('its helpers', all(new Evens(8).filter(x => x > 4)) + new Evens(6).toArray(), '6,82,4,6');
};
taken().then(() => console.log('ok'), e => {
  console.log(e.message ?? e);
  throw e;
});
