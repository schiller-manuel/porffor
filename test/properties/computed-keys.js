const check = (got, want, what) => { if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want)); };
const get = (o, k) => o[k];
const set = (o, k, v) => { o[k] = v; };
const setStrict = (o, k, v) => { 'use strict'; o[k] = v; };
const has = (o, k) => k in o;
const own = (o, k) => o.hasOwnProperty(k);
const hasOwn = (o, k) => Object.hasOwn(o, k);
const throws = (f, type) => { try { f(); } catch (e) { return e instanceof type; } return false; };
// each twice, so caches answer the second time
const reads = (o, k, want, what) => { for (let i = 0; i < 2; i++) check(get(o, k), want, what); };
const finds = (o, k, isIn, isOwn, what) => {
  for (let i = 0; i < 2; i++) {
    check(has(o, k), isIn, what + ' in');
    check(own(o, k), isOwn, what + ' own');
    check(hasOwn(o, k), isOwn, what + ' hasOwn');
  }
};

{
  // own keys of several layouts, shared and missing ones
  const objects = [ { a: 1 }, { b: 2, a: 3 }, { c: 4, b: 5, a: 6 }, {} ];
  const wants = { a: [ 1, 3, 6, undefined ], b: [ undefined, 2, 5, undefined ], c: [ undefined, undefined, 4, undefined ] };
  for (let i = 0; i < 3; i++) for (const k of [ 'a', 'b', 'c' ]) objects.forEach((o, j) => {
    const want = wants[k][j];
    check(get(o, k), want, k + j);
    finds(o, k, want !== undefined, want !== undefined, k + j);
  });
  for (const o of objects) for (const k of [ 'a', 'b', 'c' ]) for (const f of [ set, setStrict ]) {
    f(o, k, k + 1);
    reads(o, k, k + 1, 'written ' + k);
  }
}

{
  // inherited keys: changed, hidden by an own one, shown again, removed
  const base = { x: 1 }, mid = Object.create(base), o = Object.create(mid);
  reads(o, 'x', 1, 'inherited');
  finds(o, 'x', true, false, 'inherited');
  base.x = 2;
  reads(o, 'x', 2, 'changed');
  set(mid, 'x', 3);
  reads(o, 'x', 3, 'nearer');
  set(o, 'x', 4);
  reads(o, 'x', 4, 'hidden');
  finds(o, 'x', true, true, 'hidden');
  delete o.x;
  reads(o, 'x', 3, 'shown again');
  finds(o, 'x', true, false, 'shown again');
  delete mid.x;
  reads(o, 'x', 2, 'from the first');
  delete base.x;
  reads(o, 'x', undefined, 'removed');
  finds(o, 'x', false, false, 'removed');
}

{
  // missing keys that appear on a prototype, objects without one
  const o = { a: 1 }, bare = Object.create(null);
  bare.a = 1;
  for (const k of [ 'later', 'later2' ]) for (const x of [ o, bare ]) for (let i = 0; i < 2; i++) {
    check(has(x, k), false, 'missing');
    check(get(x, k), undefined, 'missing');
  }
  Object.prototype.later = Object.prototype.later2 = 5;
  reads(o, 'later', 5, 'appeared');
  finds(o, 'later2', true, false, 'appeared');
  for (const k of [ 'later', 'later2' ]) {
    reads(bare, k, undefined, 'no prototype');
    check(has(bare, k), false, 'no prototype');
    delete Object.prototype[k];
  }
  reads(o, 'later', undefined, 'gone');
  finds(o, 'later2', false, false, 'gone');
  Object.setPrototypeOf(bare, { later: 6 });
  reads(bare, 'later', 6, 'new prototype');
  reads(o, 'toString', Object.prototype.toString, 'builtin');
  finds(o, 'toString', true, false, 'builtin');
}

{
  // accessors get the receiver, data may become one
  const log = [];
  const base = { n: 1, get self() { return this; }, set self(v) { log.push(this, v); } };
  const o = Object.create(base);
  for (let i = 0; i < 2; i++) {
    check(get(o, 'self'), o, 'getter');
    check(get(base, 'self'), base, 'own getter');
    set(o, 'self', i);
    setStrict(base, 'self', i);
  }
  check(log.length === 8 && log[0] === o && log[2] === base && log[4] === o && log[7] === 1, true, 'setters');
  finds(o, 'self', true, false, 'accessor');
  finds(base, 'self', true, true, 'own accessor');

  const data = { v: 1 }, same = { v: 2 };
  reads(data, 'v', 1, 'data');
  set(data, 'v', 3);
  Object.defineProperty(data, 'v', { get: () => 7, configurable: true });
  reads(data, 'v', 7, 'became a getter');
  set(data, 'v', 8);
  check(throws(() => setStrict(data, 'v', 8), TypeError), true, 'no setter');
  reads(data, 'v', 7, 'still a getter');
  reads(same, 'v', 2, 'the other object');
}

{
  // read-only and frozen, on the object and inherited
  const o = { a: 1, b: 2 };
  set(o, 'a', 3);
  setStrict(o, 'a', 4);
  Object.defineProperty(o, 'a', { writable: false });
  set(o, 'a', 5);
  check(throws(() => setStrict(o, 'a', 5), TypeError), true, 'read-only');
  reads(o, 'a', 4, 'read-only');
  const child = Object.create(o);
  set(child, 'a', 6);
  check(throws(() => setStrict(child, 'a', 6), TypeError), true, 'inherited read-only');
  finds(child, 'a', true, false, 'inherited read-only');
  const frozen = { a: 1, b: 2 };
  set(frozen, 'b', 3);
  Object.freeze(frozen);
  set(frozen, 'b', 4);
  set(frozen, 'c', 4);
  reads(frozen, 'b', 3, 'frozen');
  finds(frozen, 'c', false, false, 'frozen');
  check(throws(() => setStrict(frozen, 'c', 1), TypeError), true, 'frozen');
}

{
  // __proto__ as a key
  const base = { z: 1 }, o = { a: 1 };
  reads(o, '__proto__', Object.prototype, '__proto__');
  finds(o, '__proto__', true, false, '__proto__');
  set(o, '__proto__', base);
  reads(o, '__proto__', base, 'set __proto__');
  reads(o, 'z', 1, 'through __proto__');
  const parsed = JSON.parse('{"__proto__": 5, "a": 1}');
  reads(parsed, '__proto__', 5, 'own __proto__');
  finds(parsed, '__proto__', true, true, 'own __proto__');
  reads(parsed, 'z', undefined, 'own __proto__');
}

{
  // numbers, strings that look like them, other types
  const o = { 1: 'one', 10: 'ten', '01': 'other', true: 'yes', null: 'no', undefined: 'none', '': 'empty' };
  for (const [ k, want ] of [ [ 1, 'one' ], [ '1', 'one' ], [ 10, 'ten' ], [ '10', 'ten' ], [ '01', 'other' ], [ true, 'yes' ], [ null, 'no' ], [ undefined, 'none' ], [ '', 'empty' ], [ 2, undefined ], [ '2', undefined ] ]) {
    reads(o, k, want, 'key ' + String(k));
    finds(o, k, want !== undefined, want !== undefined, 'key ' + String(k));
  }
  const s = Symbol('s'), t = Symbol('t');
  set(o, s, 1);
  set(o, t, 2);
  reads(o, s, 1, 'symbol');
  reads(o, t, 2, 'symbol');
  finds(o, s, true, true, 'symbol');
  finds(o, Symbol('s'), false, false, 'other symbol');
}

{
  // the same text at several addresses, keys that grow after use, two-byte ones
  const o = { ab: 1, abc: 2, 'é€': 3 };
  let s = 'a';
  s += 'b';
  reads(o, s, 1, 'built');
  finds(o, s, true, true, 'built');
  s += 'c';
  reads(o, s, 2, 'extended');
  s += 'd';
  reads(o, s, undefined, 'extended again');
  finds(o, s, false, false, 'extended again');
  set(o, s, 4);
  reads(o, 'abcd', 4, 'written by a built key');
  reads(o, 'é€', 3, 'two-byte');
  reads(o, 'é' + '€'.slice(0), 3, 'built two-byte');
  finds(o, '€é', false, false, 'two-byte');
}

{
  // dictionaries: growing, deleting, adding again, two with the same keys
  const a = {}, b = {}, keys = [];
  for (let i = 0; i < 300; i++) keys.push('key' + i);
  for (let round = 0; round < 3; round++) {
    keys.forEach((k, i) => { set(a, k, i + round); setStrict(b, k, -i); });
    keys.forEach((k, i) => {
      reads(a, k, i + round, 'a ' + k);
      reads(b, k, -i, 'b ' + k);
    });
  }
  keys.forEach((k, i) => { if (i % 3 === 0) delete a[k]; });
  keys.forEach((k, i) => {
    reads(a, k, i % 3 === 0 ? undefined : i + 2, 'kept ' + k);
    finds(a, k, i % 3 !== 0, i % 3 !== 0, 'kept ' + k);
    finds(b, k, true, true, 'b ' + k);
  });
  for (const k of [ '', 'x'.slice(1), [].join() ]) {
    reads(a, k, undefined, 'empty key');
    finds(a, k, false, false, 'empty key');
  }
  for (let i = 0; i < 300; i++) set(a, 'new' + i, i);
  keys.forEach((k, i) => { if (i % 3 === 0) set(a, k, 'again'); });
  keys.forEach((k, i) => reads(a, k, i % 3 === 0 ? 'again' : i + 2, 'again ' + k));
  for (let i = 0; i < 300; i++) reads(a, 'new' + i, i, 'new' + i);
  check(Object.keys(a).length, 600, 'count');
}

{
  // dictionaries with accessors, read-only keys, strings that grow and a prototype
  const base = { shared: 1 }, d = Object.create(base);
  for (const k of [ 'text', 'fixed', 'gone', 'n' ]) set(d, k, k);
  delete d.gone;
  reads(d, 'gone', undefined, 'gone');
  finds(d, 'gone', false, false, 'gone');
  reads(d, 'shared', 1, 'dictionary inherits');
  base.shared = 2;
  reads(d, 'shared', 2, 'dictionary inherits');
  let want = 'text';
  for (let i = 0; i < 40; i++) {
    const k = 'text';
    d[k] += 'ab' + i;
    want += 'ab' + i;
    if (i % 7 === 0) reads(d, k, want, 'grown');
  }
  for (let i = 0; i < 300; i++) {
    d.text += 'some more text ' + i;
    want += 'some more text ' + i;
    if (i % 7 === 0) reads(d, 'text', want, 'grown');
  }
  reads(d, 'text', want, 'grown');
  set(d, 'text', 'short');
  reads(d, 'text', 'short', 'replaced');
  Object.defineProperty(d, 'fixed', { writable: false });
  set(d, 'fixed', 1);
  check(throws(() => setStrict(d, 'fixed', 1), TypeError), true, 'read-only entry');
  reads(d, 'fixed', 'fixed', 'read-only entry');
  reads(d, 'n', 'n', 'data');
  Object.defineProperty(d, 'n', { get() { return this === d; }, set(v) { this.text = v; }, configurable: true });
  reads(d, 'n', true, 'getter');
  set(d, 'n', 'through the setter');
  reads(d, 'text', 'through the setter', 'setter');
}

{
  // keys that die, whose memory other keys get
  const o = { k1: 1, k2: 2, k3: 3 }, d = {};
  for (let i = 0; i < 100; i++) d['k' + i] = i;
  delete d.k99;
  let sum = 0;
  for (let i = 0; i < 200000; i++) {
    const n = i % 128, k = 'k' + n;
    const x = get(o, k), y = get(d, k);
    if (x !== (n > 0 && n < 4 ? n : undefined) || y !== (n < 99 ? n : undefined)) check(k, 'the right value', 'reused memory');
    if (own(o, k) !== (n > 0 && n < 4) || has(d, k) !== n < 99) check(k, 'the right answer', 'reused memory');
    sum += y ?? 0;
  }
  check(sum > 0, true, 'sum');
}

{
  // objects written to long after they were created keep the new values alive
  // enough of them that not every collection looks at all objects
  const live = [];
  for (let i = 0; i < 150000; i++) live.push({ n: i });
  const dictionaries = [], objects = [], keys = [];
  for (let i = 0; i < 33; i++) dictionaries.push({});
  for (let i = 0; i < 99; i++) {
    keys.push('k' + i);
    for (const d of dictionaries) d[keys[i]] = null;
    objects.push({ value: null });
  }
  for (let round = 0; round < 60; round++) {
    for (let i = 0; i < 99; i++) {
      set(dictionaries[i % 33], keys[i], { n: round + i });
      set(objects[i], 'value', { n: round - i });
    }
    const junk = [];
    for (let j = 0; j < 20000; j++) junk.push({ n: -1 });
    for (let i = 0; i < 99; i++) {
      check(get(dictionaries[i % 33], keys[i]).n, round + i, 'kept alive');
      check(get(objects[i], 'value').n, round - i, 'kept alive');
    }
  }
  check(live[149999].n, 149999, 'kept alive');
}

{
  // more keys and layouts than there is room for
  const keys = [];
  for (let i = 0; i < 6000; i++) keys.push('many' + i);
  let seed = 1;
  for (let i = keys.length - 1; i > 0; i--) {
    seed = seed * 48271 % 2147483647;
    const j = seed % (i + 1), k = keys[i];
    keys[i] = keys[j];
    keys[j] = k;
  }
  const wide = [], narrow = [];
  for (let i = 0; i < 100; i++) wide.push({ same: i });
  keys.forEach((k, i) => {
    set(wide[i % 100], k, i);
    const o = {};
    for (let j = 0; j <= i % 3; j++) o[k + '_' + j] = j;
    o.same = i;
    narrow.push(o);
  });
  for (let round = 0; round < 3; round++) {
    keys.forEach((k, i) => {
      const o = wide[i % 100], what = 'many ' + k;
      check(get(o, k), i + round, what);
      check(own(o, k), true, what);
      check(get(o, 'same'), i % 100, what);
      check(get(narrow[i], 'same'), i, what);
      check(has(narrow[i], k), false, what);
    });
    keys.forEach((k, i) => set(wide[i % 100], k, i + round + 1));
  }
}

{
  // no object, and other receivers
  for (const f of [ get, set, setStrict, own, hasOwn ]) for (const x of [ null, undefined ]) for (let i = 0; i < 2; i++) check(throws(() => f(x, 'a', 1), TypeError), true, 'nullish');
  const array = [ 1, 2 ], f = function (a, b) {};
  reads(array, 'length', 2, 'array length');
  reads(array, '1', 2, 'array element');
  finds(array, 'length', true, true, 'array length');
  finds(array, '1', true, true, 'array element');
  finds(array, '2', false, false, 'array element');
  finds(array, 'map', true, false, 'array method');
  set(array, 'extra', 3);
  reads(array, 'extra', 3, 'array property');
  reads(f, 'length', 2, 'function');
  set(f, 'extra', 4);
  reads(f, 'extra', 4, 'function property');
  finds(f, 'extra', true, true, 'function property');
  reads('text', 'length', 4, 'string');
  reads('text', '1', 'e', 'string');
  finds(new String('text'), '1', true, true, 'string object');
}

{
  // for...in and Object.keys give an object's own keys
  const src = JSON.parse('{"one": 1, "two": 2, "three": [3], "four": {"five": 5}}'), dst = {};
  for (let i = 0; i < 3; i++) for (const k in src) {
    if (own(src, k)) dst[k] = src[k];
    check(dst[k], src[k], 'copy ' + k);
  }
  for (const k of Object.keys(src)) check(get(dst, k), get(src, k), 'copy ' + k);
  check(Object.keys(dst).join(), 'one,two,three,four', 'order');
}
