// getters and setters that classes and prototypes have, read and written at sites that know them already: replaced, deleted, hidden and
// inherited in between, in many shapes, and what else can be read there
let failed = 0;
const check = (what, got, expected) => {
  if (Object.is(got, expected)) return;
  failed++;
  console.log(`${what}: ${String(got)} instead of ${String(expected)}`);
};
const name = f => {
  try {
    f();
  } catch (e) {
    return e.name;
  }
  return 'nothing';
};
// each site runs often enough to know what it finds
const times = 12;

class Shape {
  constructor(n) { this.n = n; }
  get size() { return this.n; }
  get area() { return this.size * this.n; }
  get empty() { return this.n === 0; }
  get self() { return this; }
  get both() { return `get ${this.n}`; }
  set both(v) { this.n = v * 2; }
  set only(v) { this.n = v; }
}
class Box extends Shape {
  constructor(n) {
    super(n);
    this.m = n + 1;
  }
  get size() { return super.size + this.m; }
  get volume() { return this.n * this.m; }
}
const many = [ 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l' ].map((key, i) => {
  const out = new Shape(i);
  out[key] = i;
  return out;
});

const size = o => o.size, area = o => o.area, both = o => o.both, only = o => o.only, self = o => o.self;
const isEmpty = o => o.empty ? 'yes' : 'no', isFull = o => !o.empty && o.n > 1, setBoth = (o, v) => o.both = v, setOnly = (o, v) => o.only = v;

const shape = new Shape(3), box = new Box(4);
for (let i = 0; i < times; i++) {
  check('own class', size(shape), 3);
  check('a getter that uses another', area(shape), 9);
  check('overridden, with super', size(box), 9);
  check('inherited, the one it uses is overridden', area(box), 36);
  check('only in the subclass', box.volume, 20);
  check('missing in the base class', shape.volume, undefined);
  check('this', self(box), box);
  check('truth', `${isEmpty(shape)} ${isEmpty(new Shape(0))} ${isFull(shape)} ${isFull(new Shape(1))} ${isFull(new Shape(0))}`, 'no yes true false false');
  check('a setter without a getter', only(shape), undefined);
  for (let j = 0; j < many.length; j++) check('many shapes', size(many[j]) + area(many[j]), j + j * j);
}
for (let i = 0; i < times; i++) {
  const o = new Shape(1);
  check('the value of an assignment', setBoth(o, i), i);
  check('through the setter', both(o), `get ${i * 2}`);
  setOnly(o, 7);
  check('through a setter alone', o.n, 7);
  o.both++;
  check('read and written', o.n, NaN);
  check('no setter', name(() => {
    'use strict';
    o.size = 5;
  }), 'TypeError');
  o.n = 1;
  check('after a failed write', size(o), 1);
}

// the same sites with anything else
const functions = class { static get size() { return 'static'; } };
class Below extends functions {}
class Listed extends Array { get size() { return this.length * 2; } }
class Bytes extends Uint8Array { get size() { return this.length * 3; } }
class Table extends Map { get area() { return this.size; } }
const listed = new Listed(), bytes = new Bytes(2), table = new Table([ [ 1, 2 ] ]), plain = { size: 'data' }, bare = Object.create(null), under = Object.create(shape);
listed.push(1, 2, 3);
bare.size = 'bare';
under.n = 8;
const dictionary = new Shape(5), literal = { n: 6, get size() { return this.n + 1; } };
for (let i = 0; i < 40; i++) dictionary[`key ${i}`] = i;
for (let i = 0; i < 40; i += 2) delete dictionary[`key ${i}`];
const proxy = new Proxy(shape, { get: (o, key) => key === 'size' ? 'proxy' : o[key] });
for (let i = 0; i < times; i++) {
  for (const [ o, expected ] of [ [ functions, 'static' ], [ Below, 'static' ], [ listed, 6 ], [ bytes, 6 ], [ table, 1 ], [ plain, 'data' ], [ bare, 'bare' ], [ under, 8 ], [ dictionary, 5 ],
    [ literal, 7 ], [ proxy, 'proxy' ], [ 'text', undefined ], [ 5, undefined ], [ true, undefined ], [ 5n, undefined ], [ Symbol.iterator, undefined ], [ [ 1 ], undefined ], [ shape, 3 ], [ {}, undefined ] ])
    check('other values', size(o), expected);
  check('undefined', name(() => size(undefined)), 'TypeError');
  check('null', name(() => size(null)), 'TypeError');
  check('an optional read', [ null, undefined, shape ].map(o => o?.size).join(), ',,3');
}
Object.defineProperty(Number.prototype, 'size', { configurable: true, get() { 'use strict'; return typeof this; } });
Object.defineProperty(String.prototype, 'size', { configurable: true, get() { 'use strict'; return this.length; } });
for (let i = 0; i < times; i++) check('of primitives', `${size(5)} ${size('text')} ${size(shape)}`, 'number 4 3');
delete Number.prototype.size;
delete String.prototype.size;
check('of primitives, deleted', `${size(5)} ${size('text')} ${size(shape)}`, 'undefined undefined 3');

// changed while sites know them
class Changing {
  constructor() { this.v = 1; }
  get now() { return 'first'; }
}
class ChangingMore extends Changing {}
const now = o => o.now, changing = new Changing(), more = new ChangingMore();
const settle = () => {
  let out = '';
  for (let i = 0; i < times; i++) out = `${now(changing)} ${now(more)}`;
  return out;
};
const define = (o, desc) => Object.defineProperty(o, 'now', { configurable: true, ...desc });
check('before a change', settle(), 'first first');
define(Changing.prototype, { get: () => 'second' });
check('another getter', settle(), 'second second');
define(ChangingMore.prototype, { get() { return `more ${this.v}`; } });
check('one closer to the object', settle(), 'second more 1');
define(Changing.prototype, { value: 'data', writable: true });
check('a value instead', settle(), 'data more 1');
changing.now = 'own';
check('hidden by an own value', settle(), 'own more 1');
delete changing.now;
delete ChangingMore.prototype.now;
check('deleted', settle(), 'data data');
define(Changing.prototype, { get: undefined, set() {} });
check('without a getter', settle(), 'undefined undefined');
define(Changing.prototype, { get() { return 'third'; } });
check('and with one again', settle(), 'third third');
define(more, { get: () => 'own getter' });
check('an own getter', settle(), 'third own getter');
delete more.now;
Object.setPrototypeOf(ChangingMore.prototype, { get now() { return 'other prototype'; } });
check('another prototype of the prototype', settle(), 'third other prototype');
Object.setPrototypeOf(more, null);
check('no prototype', settle(), 'third undefined');
delete Changing.prototype.now;
check('nothing left', settle(), 'undefined undefined');
Object.defineProperty(Object.prototype, 'now', { configurable: true, get: () => 'of all' });
check('on Object.prototype', settle(), 'of all undefined');
check('of others too', `${now({})} ${now([])} ${now('')}`, 'of all of all of all');
delete Object.prototype.now;

// getters that do more than read
let runs = 0;
class Lazy {
  get value() {
    runs++;
    Object.defineProperty(this, 'value', { value: { runs }, configurable: true });
    return this.value;
  }
  get gone() {
    delete Lazy.prototype.gone;
    return 'once';
  }
  get next() {
    const n = ++runs;
    Object.defineProperty(Lazy.prototype, 'next', { configurable: true, get: () => `replaced ${n}` });
    return n;
  }
  get fails() {
    if (++runs % 3 === 0) throw new RangeError(`${runs}`);
    return runs;
  }
  get depth() { return this.left-- > 0 ? this.depth + 1 : 0; }
}
const value = o => o.value, lazy = Array.from({ length: times }, () => new Lazy());
for (let i = 0; i < times; i++) {
  check('computed once', value(lazy[i]), value(lazy[i]));
  check('how often', value(lazy[i]).runs, i + 1);
}
const gone = o => o.gone, next = o => o.next;
check('deletes itself', lazy.slice(0, 3).map(gone).join(), 'once,,');
check('replaces itself', lazy.slice(0, 3).map(next).join(), `${times + 1},replaced ${times + 1},replaced ${times + 1}`);
runs = 0;
let thrown = '';
for (let i = 0; i < times; i++) {
  try {
    thrown += `${lazy[0].fails} `;
  } catch (e) {
    thrown += `${e.name} ${e.message} `;
  }
}
check('throws', thrown, '1 2 RangeError 3 4 5 RangeError 6 7 8 RangeError 9 10 11 RangeError 12 ');
lazy[0].left = 50;
check('uses itself', lazy[0].depth, 50);

// prototypes made by hand, the way older programs and compiled classes do it
function Old(n) { this.n = n; }
Object.defineProperty(Old.prototype, 'twice', { get: function () { return this.n * 2; }, configurable: true });
Object.defineProperties(Old.prototype, { thrice: { get: function () { return this.n * 3; } } });
Old.prototype.__defineGetter__?.('fourfold', function () { return this.n * 4; });
const base = { get five() { return this.n * 5; } };
Object.setPrototypeOf(Old.prototype, base);
const old = new Old(2);
for (let i = 0; i < times; i++) check('made by hand', `${old.twice} ${old.thrice} ${old.fourfold} ${old.five}`, '4 6 8 10');

// private and static ones, and methods that a getter gives
class Hidden {
  #n = 1;
  static count = 0;
  static get total() { return ++Hidden.count; }
  get #twice() { return this.#n * 2; }
  get n() { return this.#n; }
  set n(v) { this.#n = v; }
  get twice() { return this.#twice; }
  get call() { return x => x + this.#n; }
}
const hidden = new Hidden();
for (let i = 0; i < times; i++) {
  hidden.n = i;
  check('private', `${hidden.n} ${hidden.twice} ${hidden.call(1)}`, `${i} ${i * 2} ${i + 1}`);
  check('static', Hidden.total, i + 1);
}

// more getters of one name than a site tests for
const all = Array.from({ length: 9 }, (_, i) => [
  class { get kind() { return 0; } }, class { get kind() { return 1; } }, class { get kind() { return 2; } }, class { get kind() { return 3; } }, class { get kind() { return 4; } },
  class { get kind() { return 5; } }, class { get kind() { return 6; } }, class { get kind() { return 7; } }, class { get kind() { return 8; } }
][i]).map(x => new x());
class Two { get which() { return 'two'; } }
class Three extends Two { get which() { return 'three'; } }
class Four extends Two { get which() { return `four ${super.which}`; } }
const which = [ new Two(), new Three(), new Four() ];
for (let i = 0; i < times; i++) {
  check('many getters', all.map(x => x.kind).join(''), '012345678');
  check('three getters', which.map(x => x.which).join(), 'two,three,four two');
}

// without a setter only strict code notices
class Doubled {
  constructor(v) { this.v = v; }
  get twice() { return this.v * 2; }
}
const write = (o, v) => { o.twice = v; return o.twice; }, writeStrict = (o, v) => { 'use strict'; o.twice = v; };
for (let i = 0; i < times; i++) {
  check('no setter', write(new Doubled(i), 5), i * 2);
  check('no setter, strict', name(() => writeStrict(new Doubled(i), 5)), 'TypeError');
  check('no setter, assign', name(() => Object.assign(new Doubled(i), { twice: 5 })), 'TypeError');
}

if (failed !== 0) throw new Error(`${failed} failed`);
console.log('ok');
