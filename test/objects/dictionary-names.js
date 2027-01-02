// Names and symbols of objects that are dictionaries, read and written at places that remember where they found them.
const check = (got, expected, what) => {
  if (got !== expected) throw new Error(`${what}: ${String(got)} instead of ${String(expected)}`);
};
const throws = (f, type, what) => {
  let error;
  try { f(); } catch (e) { error = e; }
  if (!(error instanceof type)) throw new Error(`${what}: ${error} instead of ${type.name}`);
};
const some = n => {
  const o = JSON.parse('{}');
  for (let i = 0; i < n; i++) o['key' + i] = i;
  return o;
};
const small = () => {
  const o = JSON.parse('{ "x": 0, "a": 1, "b": 2 }');
  delete o.x;
  return o;
};
const both = [ small, () => some(300) ];
const mark = Symbol('mark'), other = Symbol('other'), third = Symbol('third');

// symbols, among many keys
const readMark = o => o[mark], readOther = o => o[other], hasMark = o => mark in o, writeMark = (o, v) => { o[mark] = v; };
for (const make of both) {
  const o = make();
  for (let i = 0; i < 3; i++) {
    check(readMark(o), undefined, 'no symbol');
    check(hasMark(o), false, 'no symbol in');
  }
  o[third] = 'third';
  for (let i = 0; i < 3; i++) {
    writeMark(o, i);
    check(readMark(o), i, 'symbol');
    check(readOther(o), undefined, 'other symbol');
    check(hasMark(o), true, 'symbol in');
  }
  delete o[mark];
  check(readMark(o), undefined, 'deleted symbol');
  check(hasMark(o), false, 'deleted symbol in');
  check(o[third], 'third', 'symbol that stays');
  writeMark(o, { again: true });
  check(readMark(o).again, true, 'symbol added again');
  for (let i = 0; i < 700; i++) o['more' + i] = i;
  check(readMark(o).again, true, 'symbol after growing');
  check(o[third], 'third', 'symbol after growing');
  check(Object.getOwnPropertySymbols(o).length, 2, 'symbols');
  Object.prototype[other] = 'everywhere';
  check(readOther(o), 'everywhere', 'inherited symbol');
  delete Object.prototype[other];
  check(readOther(o), undefined, 'inherited symbol, deleted');
}

// many symbols, some with others' slots
{
  const o = some(20), symbols = [];
  for (let i = 0; i < 500; i++) symbols.push(Symbol(i));
  for (let i = 0; i < 500; i++) o[symbols[i]] = i;
  for (let i = 0; i < 500; i += 2) delete o[symbols[i]];
  for (let i = 0; i < 500; i++) check(o[symbols[i]], i % 2 ? i : undefined, 'symbol ' + i);
  for (let i = 0; i < 500; i++) check(symbols[i] in o, i % 2 === 1, 'symbol in ' + i);
  check(o.key7, 7, 'key among symbols');
}

// one key added and deleted many times, others around it
for (const make of both) {
  const o = make(), last = make === small ? 'b' : 'key299';
  for (let i = 0; i < 2000; i++) {
    o.fresh = i;
    if (i % 3 === 0) o['other' + i % 7] = i;
    check(o.fresh, i, 'added again');
    delete o.fresh;
    if (i % 5 === 0) delete o['other' + i % 7];
    check(o.fresh, undefined, 'deleted again');
    check('fresh' in o, false, 'deleted again, in');
  }
  check(last in o, true, 'others stay');
  o.fresh = 1;
  check(Object.keys(o).at(-1), 'fresh', 'order');
  check(Object.keys(o).length, new Set(Object.keys(o)).size, 'every key once');
}

// the empty text next to deleted entries
for (const make of both) {
  const o = make(), empty = o => o[''], name = o => o.fresh;
  o.gone = 1;
  o.after = 2;
  delete o.gone;
  check(empty(o), undefined, 'no empty text');
  check('' in o, false, 'no empty text in');
  o.fresh = 3;
  o[''] = 4;
  check(empty(o), 4, 'empty text');
  delete o[''];
  check(empty(o), undefined, 'empty text deleted');
  check(name(o), 3, 'name next to it');
  check(o[mark], undefined, 'symbol next to deleted entries');
}

// one place, dictionaries that have the key at other places or not at all
{
  const read = o => o.a, write = (o, v) => o.a = v, has = o => 'a' in o;
  const list = [];
  for (let i = 0; i < 12; i++) {
    const o = some(i * 5);
    if (i % 3) o.a = i;
    for (let k = 0; k < i; k++) o['late' + k] = k;
    o.gone = 1;
    delete o.gone;
    list.push(o);
  }
  for (let round = 0; round < 3; round++) for (let i = 0; i < 12; i++) {
    check(read(list[i]), i % 3 ? i : undefined, 'place ' + i);
    check(has(list[i]), i % 3 !== 0, 'place in ' + i);
  }
  for (let round = 0; round < 3; round++) for (let i = 0; i < 12; i++) {
    check(write(list[i], round + i), round + i, 'written ' + i);
    check(read(list[i]), round + i, 'place written ' + i);
    check(Object.keys(list[i]).filter(k => k === 'a').length, 1, 'written once ' + i);
  }
}

// long names, and names that came as a text
for (const make of both) {
  const read = o => o.aNameOfMoreThanTwelveBytes, write = (o, v) => { o.aNameOfMoreThanTwelveBytes = v; }, near = o => o.aNameOfMoreThanTwelveByteS;
  const o = make();
  check(read(o), undefined, 'no long name');
  o['aNameOf' + (process.argv.length > 50 ? 'Less' : 'More') + 'ThanTwelveBytes'] = 1;
  for (let i = 0; i < 4; i++) {
    check(read(o), 1 + i, 'long name');
    check(near(o), undefined, 'nearly the long name');
    write(o, 2 + i);
  }
  const parsed = JSON.parse('{ "0": 1, "aNameOfMoreThanTwelveBytes": "p", "é": 5, "a": "q", "日本": 6 }');
  if (make === small) check(read(parsed), 'p', 'long name, parsed');
  write(parsed, 'w');
  check(read(parsed), 'w', 'long name, written');
  check(near(parsed), undefined, 'nearly, parsed');
  check(parsed.a, 'q', 'short name, parsed');
  check(parsed['日本'], 6, 'wide name');
  check(parsed.é, 5, 'name of one byte a character');
}

// joined texts as values
for (const make of both) {
  const o = make(), read = o => o.text;
  let text = '';
  for (let i = 0; i < 40; i++) text += 'abcdefghij';
  o.text = text;
  o.text += '!';
  for (let i = 0; i < 3; i++) check(read(o).length, 401, 'joined text');
  check(read(o).endsWith('j!'), true, 'joined text');
}

// what prototypes have, while they change
class Base {
  base() { return 'base'; }
  get double() { return this.a * 2; }
  set double(v) { this.a = v / 2; }
}
class Item extends Base {
  constructor(o) { super(); Object.assign(this, o); }
  name() { return 'item ' + this.a; }
  get half() { return this.a / 2; }
}
const item = make => { const o = new Item(make()); o.gone = 1; delete o.gone; o.a = 8; return o; };
for (const make of both) {
  const name = o => o.name(), base = o => o.base(), half = o => o.half, double = o => o.double, late = o => o.late, isLate = o => 'late' in o;
  const one = item(make), two = item(make);
  for (let i = 0; i < 3; i++) for (const o of [ one, two ]) {
    check(name(o), 'item 8', 'method');
    check(base(o), 'base', 'method of the class above');
    check(half(o), 4, 'getter');
    check(double(o), 16, 'getter of the class above');
    check(late(o), undefined, 'nothing yet');
    check(isLate(o), false, 'nothing yet, in');
  }
  one.double = 20;
  check(one.a, 10, 'setter');
  check(Object.hasOwn(one, 'double'), false, 'setter');
  throws(() => { 'use strict'; one.half = 1; }, TypeError, 'getter without a setter');
  Base.prototype.late = 'base';
  for (const o of [ one, two ]) check(late(o), 'base', 'added to the class above');
  Item.prototype.late = 'item';
  for (const o of [ one, two ]) {
    check(late(o), 'item', 'added to the class');
    check(isLate(o), true, 'added to the class, in');
  }
  two.late = 'own';
  check(late(two), 'own', 'its own');
  check(late(one), 'item', 'the other still has none');
  Object.defineProperty(two, 'late', { get() { return 'own getter ' + this.a; }, configurable: true });
  for (let i = 0; i < 2; i++) {
    check(late(one), 'item', 'next to an own getter');
    check(late(two), 'own getter 8', 'own getter');
  }
  delete two.late;
  check(late(two), 'item', 'own one deleted');
  delete Item.prototype.late;
  for (const o of [ one, two ]) check(late(o), 'base', 'deleted from the class');
  delete Base.prototype.late;
  for (const o of [ one, two ]) {
    check(late(o), undefined, 'deleted from both');
    check(isLate(o), false, 'deleted from both, in');
  }
  Item.prototype.name = function () { return 'new ' + this.a; };
  check(name(two), 'new 8', 'replaced method');
  Object.setPrototypeOf(two, Base.prototype);
  check(two.name, undefined, 'another prototype');
  check(base(two), 'base', 'another prototype');
  check(half(two), undefined, 'another prototype');
  check(half(one), 5, 'the other keeps its own');
  Object.setPrototypeOf(two, null);
  check(two.base, undefined, 'no prototype');
  check(two.toString, undefined, 'no prototype');
  Object.setPrototypeOf(two, Item.prototype);
  check(name(two), 'new 8', 'and back');
  Item.prototype.name = function () { return 'item ' + this.a; };
}

// prototypes that are dictionaries themselves
for (const make of both) {
  const proto = make(), o = Object.create(proto), read = o => o.shared;
  o.x = 1; o.y = 2;
  delete o.x;
  for (let i = 0; i < 3; i++) check(read(o), undefined, 'not there');
  proto.shared = 1;
  for (let i = 0; i < 3; i++) check(read(o), 1, 'there');
  proto.shared = 2;
  check(read(o), 2, 'changed');
  delete proto.shared;
  check(read(o), undefined, 'gone');
  proto.first = 1; delete proto.first;
  Object.defineProperty(proto, 'shared', { get() { return this.y; }, configurable: true });
  for (let i = 0; i < 3; i++) check(read(o), 2, 'getter');
}

// dictionaries of short life: their prototypes' places get used again
{
  const read = o => o.from, seen = [];
  for (let i = 0; i < 3000; i++) {
    const o = Object.create(i % 3 ? { from: i } : i % 2 ? { other: i } : { a: 1, from: -i });
    o.x = 1; o.y = 2;
    delete o.x;
    const expected = i % 3 ? i : i % 2 ? undefined : -i;
    check(read(o), expected, 'short life ' + i);
    check(read(o), expected, 'short life again ' + i);
    if (i % 50 === 0) seen.push(o);
  }
  check(seen.length, 60, 'kept');
}

// writing: what may not be written, and what isn't there
for (const make of both) {
  const write = (o, v) => { 'use strict'; o.limit = v; }, add = (o, v) => { 'use strict'; o.added = v; }, symbol = (o, v) => { 'use strict'; o[mark] = v; };
  const o = make();
  Object.defineProperty(o, 'limit', { value: 1, writable: false, configurable: true });
  for (let i = 0; i < 3; i++) throws(() => write(o, 2), TypeError, 'fixed');
  check(o.limit, 1, 'fixed');
  let set = 0;
  Object.defineProperty(o, 'limit', { get: () => set, set: v => { set = v * 2; }, configurable: true });
  for (let i = 0; i < 3; i++) { write(o, i); check(set, i * 2, 'own setter'); }

  const free = make(), closed = make(), sealed = make(), frozen = make();
  sealed.limit = frozen.limit = 5;
  sealed[mark] = frozen[mark] = 5;
  Object.preventExtensions(closed);
  Object.seal(sealed);
  Object.freeze(frozen);
  for (let i = 0; i < 3; i++) {
    write(free, i); symbol(free, i); add(free, i); delete free.added;
    throws(() => add(closed, i), TypeError, 'not extensible');
    throws(() => symbol(closed, i), TypeError, 'not extensible, symbol');
    write(sealed, i); symbol(sealed, i);
    check(sealed.limit + sealed[mark], i * 2, 'sealed can be written');
    throws(() => add(sealed, i), TypeError, 'sealed');
    throws(() => write(frozen, i), TypeError, 'frozen');
    throws(() => symbol(frozen, i), TypeError, 'frozen, symbol');
  }
  check(frozen.limit + frozen[mark], 10, 'frozen');
  check('added' in closed || mark in closed, false, 'nothing added');

  // a prototype that gets something against it later
  const proto = {}, child = Object.create(proto), addLate = (o, v) => { 'use strict'; o.late = v; };
  child.x = 1; child.y = 2; delete child.x;
  for (let i = 0; i < 3; i++) { addLate(child, i); check(child.late, i, 'added'); delete child.late; }
  let caught;
  Object.defineProperty(proto, 'late', { set(v) { caught = v; }, configurable: true });
  addLate(child, 7);
  check(caught, 7, 'a setter now');
  check(Object.hasOwn(child, 'late'), false, 'a setter now');
  Object.defineProperty(proto, 'late', { value: 1, writable: false });
  throws(() => addLate(child, 8), TypeError, 'fixed above');
  delete proto.late;
  addLate(child, 9);
  check(Object.hasOwn(child, 'late') && child.late, 9, 'free again');
}

// Object.prototype gets a name later
for (const make of both) {
  const read = o => o.everywhere, has = o => 'everywhere' in o, write = (o, v) => { 'use strict'; o.everywhere = v; };
  const o = make(), p = make();
  for (let i = 0; i < 3; i++) { check(read(o), undefined, 'nowhere'); check(has(o), false, 'nowhere'); }
  Object.prototype.everywhere = 1;
  for (let i = 0; i < 3; i++) { check(read(o), 1, 'everywhere'); check(has(o), true, 'everywhere'); }
  write(o, 2);
  check(read(o), 2, 'own');
  check(read(p), 1, 'not own');
  Object.defineProperty(Object.prototype, 'everywhere', { get() { return this === p; }, configurable: true });
  check(read(p), true, 'getter everywhere');
  throws(() => write(p, 1), TypeError, 'getter everywhere, written');
  delete Object.prototype.everywhere;
  check(read(p), undefined, 'nowhere again');
  write(p, 3);
  check(read(p), 3, 'written again');
}

// __proto__ isn't a name like others
for (const make of both) {
  const o = make(), proto = { inherited: 1 }, set = (o, v) => { o.__proto__ = v; }, get = o => o.__proto__;
  for (let i = 0; i < 3; i++) {
    check(get(o), Object.prototype, 'the first prototype');
    set(o, proto);
    check(get(o), proto, 'the new prototype');
    check(o.inherited, 1, 'the new prototype');
    check(Object.keys(o).includes('__proto__'), false, 'no key');
    set(o, Object.prototype);
  }
}

// nothing to read from
for (const nothing of [ JSON.parse('null'), JSON.parse('[]')[0] ]) {
  throws(() => nothing.a, TypeError, 'read of nothing');
  throws(() => { nothing.a = 1; }, TypeError, 'write to nothing');
  throws(() => 'a' in nothing, TypeError, 'in nothing');
}

// a prototype that is a function or a list
for (const make of both) {
  const read = o => o.length, name = o => o.kind;
  const list = Object.setPrototypeOf(make(), [ 1, 2, 3 ]), f = Object.setPrototypeOf(make(), function (a, b) {}), plain = make();
  for (let i = 0; i < 3; i++) {
    check(read(list), 3, 'length of the list above');
    check(read(f), 2, 'length of the function above');
    check(read(plain), undefined, 'no length');
    check(name(list), undefined, 'nothing');
    check(name(f), undefined, 'nothing');
  }
  Array.prototype.kind = 'list';
  check(name(list), 'list', 'from Array.prototype');
  check(name(f), undefined, 'not from Array.prototype');
  delete Array.prototype.kind;
}
