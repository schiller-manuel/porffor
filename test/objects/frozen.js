// frozen and sealed objects behave the same at every kind of access, next to open ones with the same keys
const check = (got, want, what) => { if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };
const throws = f => { try { f(); } catch (e) { return e instanceof TypeError ? 'throws' : 'other error ' + e; } return 'fine'; };
const show = o => Reflect.ownKeys(o).map(k => {
  const d = Object.getOwnPropertyDescriptor(o, k);
  return String(k) + '=' + ('value' in d ? typeof d.value + (d.writable ? ' w' : ' ') : 'accessor ') + (d.enumerable ? 'e' : '') + (d.configurable ? 'c' : '');
}).join();

// sites that all objects pass through
const strict = {
  a(o, v) { 'use strict'; o.a = v; },
  b(o, v) { 'use strict'; o.b = v; },
  added(o, v) { 'use strict'; o.added = v; },
  key(o, k, v) { 'use strict'; o[k] = v; },
  more(o) { 'use strict'; o.a += 1; },
  count(o, k) { 'use strict'; o[k]++; },
  drop(o, k) { 'use strict'; return delete o[k]; }
};
const sloppy = {
  a(o, v) { o.a = v; },
  b(o, v) { o.b = v; },
  added(o, v) { o.added = v; },
  key(o, k, v) { o[k] = v; },
  more(o) { o.a += 1; },
  count(o, k) { o[k]++; },
  drop(o, k) { return delete o[k]; }
};
const readA = o => o.a, readB = o => o.b, readAdded = o => o.added, read = (o, k) => o[k], has = (o, k) => k in o;

const sym = Symbol('s');
class Point { constructor(a, b) { this.a = a; this.b = b; } get sum() { return this.a + this.b; } }
class Fields { a = 1; b = 2; #hidden = 3; bump() { return ++this.#hidden; } static make() { return new Fields(); } }
const many = n => { const o = { a: 1, b: 2 }; for (let i = 0; i < n; i++) o['k' + i] = i; return o; };
const makers = {
  literal: () => ({ a: 1, b: 2 }),
  otherOrder: () => ({ b: 2, a: 1 }),
  longer: () => ({ x: 0, a: 1, y: 'y', b: 2, z: null }),
  grown: () => { const o = {}; o.a = 1; o.b = 2; o.c = 3; o.d = 4; o.e = 5; o.f = 6; return o; },
  instance: () => new Point(1, 2),
  fields: () => Fields.make(),
  nullProto: () => Object.assign(Object.create(null), { a: 1, b: 2 }),
  child: () => Object.assign(Object.create({ added: 'inherited', other: 1 }), { a: 1, b: 2 }),
  symbols: () => ({ a: 1, [sym]: 's', b: 2 }),
  indexes: () => ({ a: 1, 7: 'seven', 3: 'three', b: 2 }),
  hidden: () => Object.defineProperty({ a: 1, h: 0, b: 2 }, 'h', { enumerable: false }),
  readOnly: () => Object.defineProperty({ a: 1, r: 0, b: 2 }, 'r', { writable: false }),
  accessor: () => { let v = 0; return { a: 1, get g() { return v; }, set g(x) { v = x; }, b: 2 }; },
  fifty: () => many(50),
  dictionary: () => many(90),
  deleted: () => { const o = { a: 1, q: 0, b: 2 }; delete o.q; return o; },
  func: () => Object.assign(function () {}, { a: 1, b: 2 })
};
const closers = {
  open: o => o,
  inextensible: Object.preventExtensions,
  sealed: Object.seal,
  frozen: Object.freeze,
  frozenLater: o => Object.freeze(Object.preventExtensions(o)),
  sealedFrozen: o => Object.freeze(Object.seal(o)),
  frozenTwice: o => Object.freeze(Object.freeze(o))
};

for (let round = 0; round < 3; round++) for (const name in makers) for (const closer in closers) {
  const what = name + ' ' + closer + ' ' + round;
  const make = makers[name], close = closers[closer];
  const frozen = closer.toLowerCase().includes('frozen'), fixed = frozen || closer === 'sealed', closed = closer !== 'open';
  const plain = make(), o = make();
  check(close(o), o, what);
  check(Object.isFrozen(o), frozen, what + ' isFrozen');
  check(Object.isSealed(o), fixed, what + ' isSealed');
  check(Object.isExtensible(o), !closed, what + ' isExtensible');

  // descriptors
  const expected = Reflect.ownKeys(plain).map(k => {
    const d = Object.getOwnPropertyDescriptor(plain, k), data = 'value' in d;
    return String(k) + '=' + (data ? typeof d.value + (d.writable && !frozen ? ' w' : ' ') : 'accessor ') + (d.enumerable ? 'e' : '') + (d.configurable && !fixed ? 'c' : '');
  }).join();
  check(show(o), expected, what + ' descriptors');

  // reading
  check(readA(o), 1, what + ' a');
  check(readB(o), 2, what + ' b');
  check(readAdded(o), name === 'child' ? 'inherited' : undefined, what + ' added');
  for (const k of Reflect.ownKeys(plain)) check(typeof read(o, k), typeof plain[k], what + ' read');
  check(has(o, 'b') + ',' + has(o, 'nothing') + ',' + Object.hasOwn(o, 'a'), 'true,false,true', what + ' in');
  let keys = '', plainKeys = '';
  for (const k in o) keys += k + o[k] + ' ';
  for (const k in plain) plainKeys += k + plain[k] + ' ';
  check(keys, plainKeys, what + ' for in');
  check(Object.keys(o).join(), Object.keys(plain).join(), what + ' keys');
  check(JSON.stringify(o), JSON.stringify(plain), what + ' json');

  // copies are open
  for (const copy of [ { ...o }, Object.assign({}, o), { ...o, last: 1 } ]) {
    if (!('last' in copy)) check(show(copy), show({ ...plain }), what + ' copy');
    check(Object.isExtensible(copy), true, what + ' copy');
    copy.a = 10;
    copy.added = 11;
    check(copy.a + copy.b + copy.added, 23, what + ' copy');
  }

  // writing
  const refused = frozen ? 'throws' : 'fine';
  let a = 1;
  const wrote = (value, step) => { if (!frozen) a = value; check(readA(o), a, what + ' ' + step); };
  check(throws(() => strict.a(o, 20)), refused, what + ' strict a'); wrote(20, 'strict a');
  sloppy.a(o, 21); wrote(21, 'sloppy a');
  check(throws(() => strict.key(o, 'a', 22)), refused, what + ' strict key'); wrote(22, 'strict key');
  sloppy.key(o, 'a', 23); wrote(23, 'sloppy key');
  check(throws(() => strict.more(o)), refused, what + ' strict +='); wrote(24, 'strict +=');
  sloppy.more(o); wrote(25, 'sloppy +=');
  check(throws(() => strict.count(o, 'a')), refused, what + ' strict ++'); wrote(26, 'strict ++');
  sloppy.count(o, 'a'); wrote(27, 'sloppy ++');
  check(Reflect.set(o, 'a', 28), !frozen, what + ' Reflect.set'); wrote(28, 'Reflect.set');
  check(throws(() => strict.b(o, 3)), refused, what + ' strict b');
  sloppy.b(o, 4);
  check(readB(o), frozen ? 2 : 4, what + ' b written');
  check(throws(() => Object.assign(o, { a: 29 })), refused, what + ' assign'); wrote(29, 'assign');

  // defining: what changes nothing is allowed
  check(throws(() => Object.defineProperty(o, 'a', { value: a })), 'fine', what + ' define the same');
  check(throws(() => Object.defineProperty(o, 'a', {})), 'fine', what + ' define nothing');
  check(throws(() => Object.defineProperty(o, 'a', { value: 'other' })), refused, what + ' define');
  if (!frozen) check(readA(o), 'other', what + ' defined');
  check(throws(() => Object.defineProperty(o, 'b', { enumerable: false })), fixed ? 'throws' : 'fine', what + ' define hidden');
  check(Object.getOwnPropertyDescriptor(o, 'b').enumerable, fixed, what + ' hidden');

  // through an object that inherits from it
  const child = Object.create(o);
  check(readA(child), readA(o), what + ' child a');
  check(throws(() => strict.a(child, 'own')), refused, what + ' child strict');
  sloppy.a(child, 'own');
  check(readA(child), frozen ? readA(o) : 'own', what + ' child sloppy');
  child.added = 5;
  check(readAdded(child), 5, what + ' child added');

  // adding and deleting
  check(throws(() => strict.added(o, 1)), closed ? 'throws' : 'fine', what + ' add');
  sloppy.added(o, 2);
  sloppy.key(o, 'added', 3);
  check(throws(() => strict.key(o, 'added2', 1)), closed ? 'throws' : 'fine', what + ' add by key');
  check(Object.hasOwn(o, 'added') + ',' + Object.hasOwn(o, 'added2'), !closed + ',' + !closed, what + ' added');
  check(throws(() => Object.defineProperty(o, 'added3', { value: 1 })), closed ? 'throws' : 'fine', what + ' add by define');
  check(throws(() => Object.setPrototypeOf(o, { })), closed ? 'throws' : 'fine', what + ' prototype');
  check(throws(() => strict.drop(o, 'a')), fixed ? 'throws' : 'fine', what + ' delete');
  check(sloppy.drop(o, 'b'), !fixed, what + ' delete');
  check(has(o, 'a') + ',' + has(o, 'b'), fixed + ',' + fixed, what + ' deleted');
  check(sloppy.drop(o, 'nothing'), true, what + ' delete nothing');

  // others with the same keys are as open as before
  const other = make();
  strict.a(other, 5);
  strict.added(other, 6);
  check(readA(other) + readAdded(other) + readB(other), 13, what + ' other');
}

{
  // setters still run, private fields still change
  const o = Object.freeze(makers.accessor());
  for (let i = 1; i < 5; i++) { o.g = i; check(o.g, i, 'setter'); }
  const f = Object.freeze(new Fields());
  for (let i = 4; i < 8; i++) check(f.bump(), i, 'private');
  check(throws(() => strict.a(f, 1)), 'throws', 'public');
}

{
  // a prototype frozen when objects had their own and its keys in use already
  class Shape { area() { return 1; } }
  Shape.prototype.sides = 4;
  const area = s => s.area(), sides = s => s.sides, setSides = (s, v) => { 'use strict'; s.sides = v; };
  for (let i = 0; i < 5; i++) {
    const s = new Shape();
    check(area(s) + sides(s), 5, 'before');
    setSides(s, 3);
    check(sides(s), 3, 'before');
  }
  Object.freeze(Shape.prototype);
  for (let i = 0; i < 5; i++) {
    const s = new Shape();
    check(area(s) + sides(s), 5, 'after');
    check(throws(() => setSides(s, 3)), 'throws', 'read-only prototype');
    check(sides(s), 4, 'after');
    check(throws(() => { 'use strict'; Shape.prototype.area = null; }), 'throws', 'frozen prototype');
    s.own = i;
    check(Object.keys(s).join(), 'own', 'own');
  }
}

{
  // values stay where they are, whatever else is allocated meanwhile
  const kept = [];
  for (let i = 0; i < 3000; i++) {
    const o = { id: i, list: [ i ], text: 'text ' + i, next: null };
    if (i % 3) o.extra = { i };
    if (i % 5 === 0) for (let j = 0; j < 12; j++) o['more' + j] = [ i + j ];
    kept.push(i % 2 ? Object.freeze(o) : Object.seal(o));
  }
  for (let i = 0; i < 3000; i++) {
    const o = kept[i];
    if (o.id !== i || o.list[0] !== i || o.text !== 'text ' + i || o.next !== null) throw new Error('kept ' + i);
    if (i % 3) check(o.extra.i, i, 'kept');
    if (i % 5 === 0) for (let j = 0; j < 12; j++) check(o['more' + j][0], i + j, 'kept');
  }
}

{
  // so many kinds of objects that most don't get a shape of their own
  let sum = 0;
  for (let round = 0; round < 2; round++) for (let i = 0; i < 6000; i++) {
    const o = Object.freeze({ ['p' + i]: i, a: 1, b: { i } });
    if (!Object.isFrozen(o) || o.b.i !== i || o['p' + i] !== i) throw new Error('kinds ' + i);
    if (i % 100 === 0) check(throws(() => strict.a(o, 2)), 'throws', 'kinds');
    sum += readA(o);
  }
  check(sum, 12000, 'kinds');
}

// what isn't an object stays as it is
check(Object.freeze(null), null, 'null');
check(Object.freeze(5), 5, 'number');
check(Object.freeze('text'), 'text', 'string');
check(Object.isFrozen(Object.freeze({})), true, 'empty');
check(Object.isFrozen(Object.preventExtensions({})), true, 'empty');
console.log('ok');
