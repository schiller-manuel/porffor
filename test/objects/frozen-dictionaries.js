'use strict';
// objects with many keys remember that they are frozen, and copies of them start afresh
const is = (what, got, want) => { if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, want ${String(want)}`); };
const fails = (what, f) => {
  try { f(); } catch (e) { return is(what, e.constructor, TypeError); }
  throw new Error(`${what} went through`);
};
const one = process.argv.length > 1 ? 1 : 0;

const numbered = n => { const o = {}; for (let i = 0; i < n; i++) o[i * one] = { i }; return o; };
const named = n => { const o = {}; for (let i = 0; i < n; i++) o['key' + i] = 'v' + i; return o; };
const holes = n => { const o = named(n * 2); for (let i = 0; i < n * 2; i += 2) delete o['key' + i]; return o; };
const hidden = n => {
  const o = named(n);
  for (let i = 0; i < n; i += 3) Object.defineProperty(o, 'key' + i, { enumerable: false });
  return o;
};
const symbols = n => { const o = named(n); o[Symbol.for('a')] = 1; o[Symbol('b')] = 2; return o; };
const getter = n => { const o = named(n); Object.defineProperty(o, 'got', { get() { return this === o ? 'own' : 'other'; }, enumerable: true, configurable: true }); return o; };

const same = (what, copy, from) => {
  const keys = Reflect.ownKeys(from).filter(k => Object.prototype.propertyIsEnumerable.call(from, k));
  is(`keys of ${what}`, Reflect.ownKeys(copy).map(String).join(), keys.map(String).join());
  for (const k of keys) {
    const d = Object.getOwnPropertyDescriptor(copy, k);
    is(`${String(k)} of ${what}`, d.value, from[k]);
    is(`flags of ${String(k)} of ${what}`, d.writable && d.enumerable && d.configurable, true);
  }
};
const loose = (what, o) => {
  is(`${what} is frozen`, Object.isFrozen(o), false);
  is(`${what} is sealed`, Object.isSealed(o), false);
  is(`${what} is extensible`, Object.isExtensible(o), true);
  const k = Object.keys(o)[1], n = Object.keys(o).length;
  o[k] = 'changed';
  o.more = 'added';
  is(`a change of ${what}`, o[k] + o.more, 'changedadded');
  delete o[k];
  is(`keys of ${what} after changes`, Object.keys(o).length, n);
};
const firm = (what, o) => {
  is(`${what} is frozen`, Object.isFrozen(o), true);
  is(`${what} is frozen, asked again`, Object.isFrozen(o), true);
  is(`${what} is sealed`, Object.isSealed(o), true);
  const k = Object.keys(o)[1], v = o[k];
  fails(`a write to ${what}`, () => { o[k] = 0; });
  fails(`a new key of ${what}`, () => { o.more = 0; });
  fails(`a delete from ${what}`, () => { delete o[k]; });
  fails(`a definition on ${what}`, () => { Object.defineProperty(o, k, { value: 0 }); });
  Object.defineProperty(o, k, { value: v });
  is(`a value of ${what}`, o[k], v);
  is(`${what} is still frozen`, Object.isFrozen(o), true);
};

for (const make of [ numbered, named, holes, hidden, symbols, getter ]) for (const n of [ 5, 16, 17, 70, 200, 300, 1000 ]) {
  const what = `${make.name}(${n})`, o = make(n);
  is(`${what} before`, Object.isFrozen(o), false);
  same(`a copy of ${what}`, { ...o }, o);
  is(`${what} given back`, Object.freeze(o), o);
  firm(what, o);
  Object.freeze(o);
  for (let i = 0; i < 2; i++) {
    const copy = { ...o }, assigned = Object.assign({}, o), bare = Object.assign(Object.create(null), o);
    same(`a copy of ${what}`, copy, o);
    same(`Object.assign from ${what}`, assigned, o);
    same(`Object.assign to a bare object from ${what}`, bare, o);
    loose(`a copy of ${what}`, copy);
    loose(`Object.assign from ${what}`, assigned);
    loose(`Object.assign to a bare object from ${what}`, bare);
    firm(`a frozen copy of ${what}`, Object.freeze({ ...o }));
  }
  firm(what, o);
}

// frozen bit by bit
for (const n of [ 10, 100 ]) {
  const o = named(n);
  Object.seal(o);
  is('a sealed object', Object.isFrozen(o), false);
  for (let i = 0; i < n; i++) {
    is(`frozen before ${i}`, Object.isFrozen(o), false);
    Object.defineProperty(o, 'key' + i, { writable: false });
  }
  firm('an object made constant', o);
  const p = Object.preventExtensions(named(n));
  is('an object without room', Object.isFrozen(p), false);
  for (let i = 0; i < n; i++) delete p['key' + i];
  is('an empty object without room', Object.isFrozen(p), true);
}

// private names still come to a frozen object
class Given { constructor(o) { return o; } }
class Marked extends Given {
  #a = 1; #b = 2; #c = 3; #d = 4; #e = 5; #f = 6; #g = 7; #h = 8;
  static sum(o) { return o.#a + o.#b + o.#c + o.#d + o.#e + o.#f + o.#g + o.#h++; }
}
for (const n of [ 12, 60, 124, 252 ]) {
  const o = Object.freeze(numbered(n));
  let marked = true;
  // not every engine lets them
  try { new Marked(o); } catch { marked = false; }
  if (marked) is('private names', Marked.sum(o) + Marked.sum(o), 73);
  firm('an object with private names', o);
  same('a copy of an object with private names', { ...o }, o);
}

// what inherits from it
const base = Object.freeze(named(100)), heir = Object.create(base);
fails('a write past a constant above', () => { heir['key' + 7 * one] = 1; });
heir.key = 1;
is('a name of its own', heir.key + heir.key7, '1v7');
is('an heir', Object.isFrozen(heir), false);

// arrays
const list = n => { const a = []; for (let i = 0; i < n; i++) a.push(i * one); return a; };
for (const n of [ 0, 1, 40 ]) for (const own of [ 0, 1, 40 ]) {
  const make = () => Object.assign(list(n), named(own)), what = `an array of ${n} and ${own}`, a = make();
  is(what, Object.isFrozen(a), false);
  is(`${what}, the same`, Object.freeze(a), a);
  is(`${what}, frozen`, Object.isFrozen(a) && Object.isFrozen(a) && Object.isSealed(a), true);
  fails(`a push to ${what}`, () => a.push(1));
  fails(`the length of ${what}`, () => { a.length = 100; });
  fails(`an element of ${what}`, () => { a[0] = 5; });
  fails(`a name of ${what}`, () => { a.key0 = 5; });
  is(`what ${what} has`, a.length + Object.keys(a).length, n + n + own);
  const s = Object.seal(make());
  // node says otherwise of an empty one, though its length can be written
  if (n + own > 0) is(`${what}, sealed`, Object.isFrozen(s), false);
  is(`${what}, sealed as well`, Object.isSealed(s), true);
  Object.defineProperty(s, 'length', { writable: false });
  if (n === 0) is(`${what}, sealed with a fixed length`, Object.isFrozen(s), own === 0);
  const p = Object.preventExtensions(make());
  if (n + own > 0) is(`${what}, without room`, Object.isFrozen(p), false);
  Object.defineProperty(p, 'length', { writable: false });
  is(`${what}, without room and with a fixed length`, Object.isFrozen(p), n + own === 0);
  Object.freeze(p);
  is(`${what}, frozen in the end`, Object.isFrozen(p), true);
}

// they outlive collections
const kept = [];
for (let i = 0; i < 300; i++) {
  const o = numbered(200 + i % 60);
  kept.push(i % 2 ? Object.freeze(o) : Object.freeze({ ...o }));
  if (kept.length > 20) kept.shift();
  for (const k of kept) if (!Object.isFrozen(k) || k[i % 200].i !== i % 200) throw new Error(`lost at ${i}`);
}
