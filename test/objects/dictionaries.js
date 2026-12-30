// objects used as dictionaries: names from outside, deleted and added keys, any kind of key
const check = (got, want, what) => { if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };
const get = (o, k) => o[k];
const set = (o, k, v) => { o[k] = v; };
const setStrict = (o, k, v) => { 'use strict'; o[k] = v; };
const has = (o, k) => k in o;
const own = (o, k) => Object.hasOwn(o, k);
const add = (o, k, v) => { o[k] += v; };
const remove = (o, k) => delete o[k];
const throws = (f, type) => { try { f(); } catch (e) { return e instanceof type; } return false; };
// each twice, the second time it may know where the key is
const holds = (o, k, want, what) => {
  for (let i = 0; i < 2; i++) {
    check(get(o, k), want, what);
    check(has(o, k), true, what + ' in');
    check(own(o, k), true, what + ' own');
  }
};
const lacks = (o, k, what) => {
  for (let i = 0; i < 2; i++) {
    check(get(o, k), undefined, what);
    check(has(o, k), false, what + ' in');
    check(own(o, k), false, what + ' own');
  }
};
// a new string each time, so nothing knows it by its address
const copy = s => JSON.parse(JSON.stringify([ s ]))[0];
// an object without a layout to share
const dictionary = (proto = Object.prototype) => {
  const d = Object.create(proto);
  d.first = d.second = 0;
  delete d.first;
  delete d.second;
  return d;
};
const both = [ () => ({}), dictionary ];

for (const make of both) {
  // keys of all lengths and kinds of text
  const keys = [ '', ' ', 'a', 'ab', 'abc', 'abcd', 'abcde', 'abcdefg', 'abcdefgh', 'abcdefgi', 'abcdefghi', 'abcdefghj', 'xbcdefghijklmnop', 'abcdefghijklmnop', 'abcdefghijklmnoq',
    'é', 'éa', 'aé', 'ÿ'.repeat(9), '€', 'a€', '€'.repeat(9), '€'.repeat(8) + 'a', '\0', '\0\0', 'a\0', 'null', 'undefined', '0', '-0', '01', '1.5', '1e21', '-1', '99999999', '100000000', '4294967296' ];
  const o = make();
  keys.forEach((k, i) => lacks(o, copy(k), 'before ' + k));
  keys.forEach((k, i) => set(o, copy(k), i));
  for (let round = 0; round < 3; round++) keys.forEach((k, i) => {
    holds(o, k, i, 'key ' + k);
    holds(o, copy(k), i, 'copy of key ' + k);
  });
  keys.forEach((k, i) => (i % 2 ? set : setStrict)(o, copy(k), -i - 1));
  keys.forEach((k, i) => holds(o, copy(k), -i - 1, 'written ' + k));
  check(Object.keys(o).length, keys.length, 'count');
  for (let i = 0; i < keys.length; i += 2) check(remove(o, copy(keys[i])), true, 'delete');
  keys.forEach((k, i) => i % 2 ? holds(o, copy(k), -i - 1, 'kept ' + k) : lacks(o, copy(k), 'deleted ' + k));
  for (let i = 0; i < keys.length; i += 2) set(o, copy(keys[i]), keys[i]);
  keys.forEach((k, i) => holds(o, copy(k), i % 2 ? -i - 1 : k, 'again ' + k));
}

for (const make of both) {
  // other values as keys
  const o = make();
  for (const [ k, text ] of [ [ null, 'null' ], [ undefined, 'undefined' ], [ true, 'true' ], [ false, 'false' ], [ 0, '0' ], [ -0, '0' ], [ 7, '7' ], [ 10, '10' ], [ 1234567, '1234567' ], [ 99999999, '99999999' ],
    [ 100000000, '100000000' ], [ 4294967295, '4294967295' ], [ -5, '-5' ], [ 1.5, '1.5' ], [ 1e21, '1e+21' ], [ NaN, 'NaN' ], [ Infinity, 'Infinity' ], [ -Infinity, '-Infinity' ], [ 12n, '12' ], [ { toString: () => 'text' }, 'text' ], [ [ 1, 2 ], '1,2' ] ]) {
    lacks(o, k, 'no ' + text);
    set(o, k, text);
    holds(o, k, text, text);
    holds(o, copy(text), text, text);
    set(o, copy(text), 1);
    add(o, k, 1);
    holds(o, k, 2, text);
    check(remove(o, k), true, text);
    lacks(o, k, 'no longer ' + text);
    lacks(o, copy(text), 'no longer ' + text);
    set(o, copy(text), text + '!');
    holds(o, k, text + '!', text);
    check(remove(o, copy(text)), true, text);
  }
  // nothing there, whatever the first bytes of memory look like
  for (const k of [ null, undefined, '', 0, false ]) lacks(o, k, 'empty');
}

for (const make of both) {
  // texts with the same hash (see porf_key_hash), also as __proto__, as a builtin's name and 0
  for (const group of [ [ 'sameHash', 'biqsneba', 'dwpiupma', 'psoxejea', 'longerkeyofalqszudba' ], [ 'cfqdxzaa', 'hrkbdzna', 'longerkeyofaetqipeba' ], [ 'jfxrcmja', 'longerkeyofajigarola', 'longerkeyofaoqimwmla' ], [ 'qticplca', 'longerkeyofacvbbztea' ] ]) {
    const o = make();
    group.forEach((k, i) => {
      for (const later of group.slice(i)) lacks(o, copy(later), 'before ' + later);
      set(o, copy(k), k);
      group.forEach((other, j) => { if (j <= i) holds(o, copy(other), other, 'same hash'); });
    });
    for (const k of group) add(o, copy(k), '+');
    for (const k of group) holds(o, copy(k), k + '+', 'same hash');
    check(Object.keys(o).join(), group.join(), 'same hash');
    check(Object.keys({ ...o }).join(), group.join(), 'same hash');
    check(Object.keys(Object.assign({}, o)).join(), group.join(), 'same hash');
    check(JSON.stringify(JSON.parse(JSON.stringify(o))), JSON.stringify(o), 'same hash');
    remove(o, copy(group[0]));
    lacks(o, group[0], 'same hash');
    for (const k of group.slice(1)) holds(o, copy(k), k + '+', 'same hash');
    check(o.toString, Object.prototype.toString, 'toString');
    check(Object.getPrototypeOf(o), Object.prototype, 'prototype');
    check(get(o, '__proto__'), Object.prototype, 'prototype');
  }
}

for (const make of both) {
  // more keys than fit in two bytes, in several orders
  const o = make(), n = 70001;
  for (let i = 0; i < n; i++) set(o, 'k' + i * 7 % n, i);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += get(o, 'k' + i * 11 % n);
  check(sum, n * (n - 1) / 2, 'sum');
  check(Object.keys(o).length, n, 'count');
  for (let i = 0; i < n; i += 3) remove(o, 'k' + i);
  for (let i = 0; i < n; i++) if (has(o, 'k' + i) !== (i % 3 !== 0)) check('k' + i, 'the right answer', 'many');
  for (let i = 0; i < n; i += 3) set(o, 'k' + i, i);
  check(Object.keys(o).length, n, 'count');
  lacks(o, 'k' + n, 'many');
}

for (const make of both) {
  // a few keys that keep changing among others that stay
  const o = make();
  for (let i = 0; i < 40; i++) set(o, 'stay' + i, i);
  for (let i = 0; i < 20000; i++) {
    set(o, 'come' + i, i);
    if (i > 5) check(remove(o, 'come' + (i - 5)), true, 'go');
    if (get(o, 'come' + (i - 4)) !== (i >= 4 ? i - 4 : undefined) || get(o, 'come' + (i - 5)) !== (i === 5 ? 0 : undefined)) check('come' + i, 'the right value', 'changing');
    if (get(o, 'stay' + i % 40) !== i % 40) check('stay' + i % 40, 'the right value', 'changing');
  }
  check(Object.keys(o).length, 46, 'changing');
}

{
  // adding across the number of keys where layouts end, several objects at once
  const objects = [ {}, {}, Object.create({ base: 1 }), Object.create(null) ];
  for (let i = 0; i < 150; i++) for (const o of objects) {
    lacks(o, 'grow' + i, 'growing');
    (i % 2 ? set : setStrict)(o, 'grow' + i, { i });
    for (let j = i & ~15; j <= i; j++) check(get(o, 'grow' + j).i, j, 'growing');
  }
  for (const o of objects) check(Object.keys(o).join(), Array.from({ length: 150 }, (_, i) => 'grow' + i).join(), 'growing');
}

for (const make of both) {
  // symbols, also many
  const o = make(), symbols = Array.from({ length: 100 }, (_, i) => Symbol('s' + i));
  symbols.forEach((s, i) => {
    lacks(o, s, 'symbol');
    set(o, s, i);
    if (i === 0) set(o, 'text', 't');
    holds(o, s, i, 'symbol');
  });
  for (let i = 0; i < 100; i += 3) check(remove(o, symbols[i]), true, 'symbol');
  symbols.forEach((s, i) => i % 3 ? holds(o, s, i, 'symbol') : lacks(o, s, 'symbol'));
  for (let i = 0; i < 100; i += 3) set(o, symbols[i], -i);
  symbols.forEach((s, i) => holds(o, s, i % 3 ? i : -i, 'symbol'));
  add(o, symbols[1], 5);
  holds(o, symbols[1], 6, 'symbol');
  check(Object.getOwnPropertySymbols(o).length, 100, 'symbols');
  check(Object.keys(o).join(), 'text', 'symbols');
  lacks(o, Symbol('s1'), 'other symbol');
  check(typeof get(o, Symbol.iterator), 'undefined', 'well-known symbol');
  set(o, Symbol.toStringTag, 'Tagged');
  check(String(o), '[object Tagged]', 'well-known symbol');
}

for (const make of both) {
  // what a prototype has to say about keys the object doesn't have
  const log = [];
  const base = {
    plain: 1,
    get only() { return this.n; },
    get both() { return this.n; },
    set both(v) { log.push(this, v); }
  };
  Object.defineProperty(base, 'fixed', { value: 2, writable: false, configurable: true });
  const o = Object.setPrototypeOf(make(), base);
  set(o, 'n', 5);
  for (let i = 0; i < 2; i++) {
    check(get(o, copy('plain')), 1, 'inherited');
    check(get(o, copy('only')), 5, 'inherited getter');
    check(get(o, copy('both')), 5, 'inherited getter');
    check(own(o, copy('plain')), false, 'inherited');
    check(has(o, copy('both')), true, 'inherited');
    set(o, copy('both'), i);
    setStrict(o, copy('both'), i);
    set(o, copy('fixed'), 9);
    set(o, copy('only'), 9);
    check(throws(() => setStrict(o, copy('fixed'), 9), TypeError), true, 'inherited read-only');
    check(throws(() => setStrict(o, copy('only'), 9), TypeError), true, 'inherited getter only');
    check(get(o, copy('fixed')), 2, 'inherited read-only');
  }
  check(log.length === 8 && log.every((x, i) => i % 2 ? x === (i >> 2) : x === o), true, 'inherited setter');
  check(Object.keys(o).join(), 'n', 'own keys');
  set(o, copy('plain'), 3);
  holds(o, copy('plain'), 3, 'hides');
  check(base.plain, 1, 'hides');
  remove(o, copy('plain'));
  check(get(o, copy('plain')), 1, 'shows again');
  // a setter that appears later
  set(o, copy('later'), 1);
  remove(o, copy('later'));
  Object.defineProperty(base, 'later', { set(v) { log.push(v); }, configurable: true });
  set(o, copy('later'), 'seen');
  check(log.pop(), 'seen', 'later setter');
  check(own(o, 'later'), false, 'later setter');
}

for (const make of both) {
  // objects that take no more keys
  for (const close of [ Object.preventExtensions, Object.seal, Object.freeze ]) {
    const o = make();
    set(o, 'a', 1);
    set(o, 'b', 2);
    close(o);
    set(o, copy('c'), 3);
    check(throws(() => setStrict(o, copy('c'), 3), TypeError), true, close.name);
    lacks(o, 'c', close.name);
    set(o, copy('a'), 4);
    holds(o, copy('a'), close === Object.freeze ? 1 : 4, close.name);
    check(remove(o, copy('b')), close === Object.preventExtensions, close.name);
    if (close === Object.preventExtensions) {
      lacks(o, 'b', close.name);
      set(o, copy('b'), 5);
      lacks(o, 'b', close.name);
    } else {
      holds(o, copy('b'), 2, close.name);
      check(throws(() => { 'use strict'; delete o[copy('b')]; }, TypeError), true, close.name);
    }
  }
}

for (const make of both) {
  // __proto__ through a computed key, inherited and own
  const base = { inherited: 1 }, o = make();
  set(o, copy('__proto__'), base);
  check(Object.getPrototypeOf(o), base, '__proto__');
  check(get(o, copy('__proto__')), base, '__proto__');
  check(own(o, copy('__proto__')), false, '__proto__');
  check(has(o, copy('__proto__')), true, '__proto__');
  check(get(o, copy('inherited')), 1, '__proto__');
  set(o, copy('__proto__'), 5);
  check(Object.getPrototypeOf(o), base, '__proto__');
  Object.defineProperty(o, '__proto__', { value: 6, writable: true, enumerable: true, configurable: true });
  holds(o, copy('__proto__'), 6, 'own __proto__');
  set(o, copy('__proto__'), 7);
  holds(o, copy('__proto__'), 7, 'own __proto__');
  check(Object.getPrototypeOf(o), base, 'own __proto__');
  check(remove(o, copy('__proto__')), true, 'own __proto__');
  check(get(o, copy('__proto__')), base, '__proto__ again');
  const bare = Object.setPrototypeOf(make(), null);
  check(get(bare, copy('__proto__')), undefined, 'no prototype');
  set(bare, copy('__proto__'), 8);
  holds(bare, copy('__proto__'), 8, 'no prototype');
}

for (const make of both) {
  // accessors and read-only keys among data
  const o = make();
  let stored = 0;
  Object.defineProperty(o, 'acc', { get() { return this === o ? stored : 'wrong this'; }, set(v) { stored = v; }, configurable: true, enumerable: true });
  Object.defineProperty(o, 'fixed', { value: 1, configurable: true });
  set(o, 'data', 1);
  for (let i = 1; i < 4; i++) {
    set(o, copy('acc'), i);
    holds(o, copy('acc'), i, 'accessor');
    add(o, copy('acc'), 10);
    holds(o, copy('acc'), i + 10, 'accessor');
    set(o, copy('fixed'), i);
    check(throws(() => setStrict(o, copy('fixed'), i), TypeError), true, 'read-only');
    holds(o, copy('fixed'), 1, 'read-only');
  }
  Object.defineProperty(o, 'data', { get: () => 'now a getter', configurable: true });
  holds(o, copy('data'), 'now a getter', 'became a getter');
  Object.defineProperty(o, 'data', { value: 'data again', writable: true, configurable: true });
  holds(o, copy('data'), 'data again', 'became data');
  set(o, copy('data'), 5);
  holds(o, copy('data'), 5, 'became data');
}

for (const make of both) {
  // texts that grow in place, as values
  const o = make();
  let want = '';
  set(o, 'log', '');
  for (let i = 0; i < 500; i++) {
    o.log += i;
    want += i;
    if (i % 50 === 0) {
      holds(o, copy('log'), want, 'grown');
      add(o, copy('log'), ';');
      want += ';';
    }
  }
  check(o.log, want, 'grown');
  check(Object.values(o)[0], want, 'grown');
  let all = '';
  for (const k in o) all += o[k];
  check(all, want, 'grown');
  remove(o, copy('log'));
  lacks(o, 'log', 'grown');
}

{
  // named reads and writes of an object that lost its layout
  const d = { a: 1, b: 2, c: 3 };
  delete d.a;
  const readB = o => o.b, readA = o => o.a, readBase = o => o.base, writeB = (o, v) => { o.b = v; }, writeA = (o, v) => { o.a = v; }, addB = (o, v) => { o.b += v; };
  for (let i = 0; i < 3; i++) {
    check(readB(d), i === 0 ? 2 : i * 10 + 1, 'named');
    check(readA(d), undefined, 'named missing');
    writeB(d, i * 10 + 10);
    addB(d, 1);
    check(readB(d), i * 10 + 11, 'named');
    check(readBase(d), undefined, 'named missing');
  }
  writeA(d, 'back');
  check(readA(d), 'back', 'named added');
  check(Object.keys(d).join(), 'b,c,a', 'order');
  Object.prototype.base = 'inherited';
  check(readBase(d), 'inherited', 'named inherited');
  delete Object.prototype.base;
  check(readBase(d), undefined, 'named inherited');
  delete d.b;
  check(readB(d), undefined, 'named deleted');
  writeB(d, 1);
  check(readB(d), 1, 'named again');
  Object.freeze(d);
  writeB(d, 2);
  check(readB(d), 1, 'named frozen');
  check(throws(() => { 'use strict'; d.b = 2; }, TypeError), true, 'named frozen');
  check(throws(() => { 'use strict'; d.other = 2; }, TypeError), true, 'named frozen');
}
