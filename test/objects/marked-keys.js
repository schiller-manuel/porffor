// keys that somewhere have a setter or are read-only (name, length, constructor, … have both from the start) are added to objects
// by a key that varies: that has to notice each prototype that comes to have an opinion on them, even after thousands of objects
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
const all = o => Reflect.ownKeys(o).map(String).join();

// this file is a script, so only these functions are strict
const strict = (o, key, value) => {
  'use strict';
  o[key] = value;
};
const sloppy = (o, key, value) => {
  o[key] = value;
};
const sets = [ [ 'strict', strict ], [ 'sloppy', sloppy ] ];

// texts of the program, made at run time, two-byte and symbols
const symbol = Symbol('name');
const constants = [ 'name', 'length', 'constructor', 'source', 'flags', 'toString', 'plain', 'other' ];
const made = constants.map(x => (x + '!').slice(0, -1));
const lists = [ constants, made, [ 'namé', 'name', 'ключ', 'source' ], [ symbol, 'name', Symbol.iterator, 'length' ], [ '1', 'name', '7', 'source' ] ];
const makes = [
  () => ({}), () => ({ first: 0 }), () => Object.create(null), () => Object.create({ inherited: 1 }), () => new (class A { own = 1; })(),
  () => new (class B extends (class { base = 1; }) { own = 2; })(), () => new (function F() { this.x = 1; })(), () => JSON.parse('{"json":1}'),
  () => { const o = {}; for (let i = 0; i < 70; i++) o['many' + i] = i; return o; }
];

const fill = (set, o, keys) => {
  for (let i = 0; i < keys.length; i++) set(o, keys[i], i);
  return o;
};
const filled = (name, o, start, keys) => {
  const sorted = keys.filter(x => /^\d+$/.test(String(x))).concat(start, keys.filter(x => typeof x === 'string' && !/^\d+$/.test(x)), keys.filter(x => typeof x === 'symbol'));
  check(name, all(o), sorted.map(String).join());
  keys.forEach((key, i) => {
    check(`${name}, ${String(key)}`, o[key], i);
    const d = Object.getOwnPropertyDescriptor(o, key);
    check(`${name}, ${String(key)} is plain`, d.writable && d.enumerable && d.configurable && d.value === i, true);
  });
};
for (const [ mode, set ] of sets) {
  for (let round = 0; round < 4; round++) {
    makes.forEach((make, which) => lists.forEach((keys, list) => {
      const o = make(), start = Object.keys(o);
      filled(`${mode}, object ${which}, list ${list}`, fill(set, o, keys), start, keys);
    }));
  }
}

// what a prototype can have for the key, each once it was added a few times. the key it is about comes last
const log = [];
const opinions = [
  [ 'setter', p => Object.defineProperty(p, 'name', { set(v) { log.push(v); }, get() { return 'got'; }, configurable: true }), 'set', 'got' ],
  [ 'getter alone', p => Object.defineProperty(p, 'name', { get() { return 'got'; }, configurable: true }), 'refused', 'got' ],
  [ 'read-only', p => Object.defineProperty(p, 'name', { value: 'fixed', writable: false, configurable: true }), 'refused', 'fixed' ],
  [ 'writable', p => Object.defineProperty(p, 'name', { value: 'below', writable: true, configurable: true }), 'added' ],
  [ 'assigned', p => { p.name = 'below'; }, 'added' ]
];
const probe = (name, set, make, outcome, inherited) => {
  const o = make(), keys = Reflect.ownKeys(o).length;
  log.length = 0;
  set(o, 'plain', 1);
  check(`${name}: plain`, o.plain, 1);
  if (outcome === 'refused' && set === strict) throws(name, () => set(o, 'name', 2));
    else set(o, 'name', 2);
  check(`${name}: own`, Object.prototype.hasOwnProperty.call(o, 'name'), outcome === 'added');
  check(`${name}: value`, o.name, outcome === 'added' ? 2 : inherited);
  check(`${name}: setter`, log.join(), outcome === 'set' ? '2' : '');
  check(`${name}: keys`, Reflect.ownKeys(o).length, keys + (outcome === 'added' ? 2 : 1));
};
// where it is: the prototype itself, one above it, two above it, Object.prototype
const chains = {
  near: () => { const top = {}; return [ top, () => Object.create(top) ]; },
  middle: () => { const top = {}, mid = Object.create(top); return [ top, () => Object.create(mid) ]; },
  far: () => {
    class A {}
    class B extends A {}
    class C extends B { x = 1; }
    return [ A.prototype, () => new C() ];
  },
  object: () => [ Object.prototype, () => ({}) ],
  dictionary: () => {
    const top = {};
    for (let i = 0; i < 80; i++) top['many' + i] = i;
    return [ top, () => Object.create(top) ];
  }
};
for (const [ mode, set ] of sets) {
  for (const where in chains) {
    for (const [ what, give, outcome, inherited ] of opinions) {
      const [ holder, make ] = chains[where]();
      for (let round = 0; round < 3; round++) {
        const name = `${mode}, ${what}, ${where}, round ${round}`;
        for (let i = 0; i < 5; i++) probe(`${name}, before`, set, make, 'added');
        give(holder);
        for (let i = 0; i < 5; i++) probe(name, set, make, outcome, inherited);
        delete holder.name;
      }
      for (let i = 0; i < 3; i++) probe(`${mode}, ${what}, ${where}, after`, set, make, 'added');
    }
  }
}

// prototypes that are replaced, frozen or a proxy
for (const [ mode, set ] of sets) {
  const top = {}, mid = Object.create(top), make = () => Object.create(mid);
  for (let i = 0; i < 5; i++) probe(`${mode}, chain`, set, make, 'added');
  Object.setPrototypeOf(mid, { set name(v) { log.push(v); }, get name() { return 'new'; } });
  for (let i = 0; i < 5; i++) probe(`${mode}, new prototype above`, set, make, 'set', 'new');
  Object.setPrototypeOf(mid, top);
  for (let i = 0; i < 5; i++) probe(`${mode}, old prototype again`, set, make, 'added');
  top.name = 'top';
  for (let i = 0; i < 5; i++) probe(`${mode}, value above`, set, make, 'added');
  Object.freeze(top);
  for (let i = 0; i < 5; i++) probe(`${mode}, frozen above`, set, make, 'refused', 'top');

  const seen = [];
  Object.setPrototypeOf(mid, new Proxy({}, { set(target, key, value, receiver) {
    seen.push(key);
    return Reflect.defineProperty(receiver, key, { value: value * 2, writable: true, enumerable: true, configurable: true });
  } }));
  for (let i = 0; i < 3; i++) {
    const o = make();
    set(o, 'name', 4);
    check(`${mode}, proxy above`, o.name, 8);
  }
  check(`${mode}, proxy saw`, seen.join(), 'name,name,name');

  // one object among others of its shape
  const make2 = () => ({ a: 1 });
  for (let i = 0; i < 5; i++) probe(`${mode}, literal`, set, make2, 'added');
  probe(`${mode}, own prototype`, set, () => Object.setPrototypeOf(make2(), { get name() { return 'one'; } }), 'refused', 'one');
  for (let i = 0; i < 3; i++) probe(`${mode}, literal again`, set, make2, 'added');
  for (const close of [ Object.preventExtensions, Object.seal, Object.freeze ]) {
    const o = close(make2());
    if (set === strict) throws(`${mode}, closed`, () => set(o, 'name', 1));
      else set(o, 'name', 1);
    check(`${mode}, closed`, all(o), 'a');
  }
}

// __proto__ is a setter, unless something defines it
for (const [ mode, set ] of sets) {
  const parent = { p: 1 };
  for (let i = 0; i < 4; i++) {
    const o = {};
    for (const key of [ 'name', '__proto__', 'source' ]) set(o, key, parent);
    check(`${mode}, __proto__`, all(o), 'name,source');
    check(`${mode}, __proto__`, Object.getPrototypeOf(o), parent);
    const bare = Object.create(null);
    for (const key of [ 'name', '__proto__' ]) set(bare, key, parent);
    check(`${mode}, bare __proto__`, all(bare), 'name,__proto__');
  }
}

// functions and arrays have their own rules for these keys
for (const [ mode, set ] of sets) {
  for (let i = 0; i < 4; i++) {
    const fn = function called(a, b) {}, list = [ 1, 2, 3 ];
    if (set === strict) throws(`${mode}, name of a function`, () => set(fn, 'name', 'x'));
      else set(fn, 'name', 'x');
    check(`${mode}, name of a function`, fn.name, 'called');
    set(fn, 'source', i);
    check(`${mode}, key of a function`, fn.source, i);
    set(list, 'name', 'x');
    set(list, 'length', 1);
    check(`${mode}, array`, list.join() + list.name, '1x');
  }
}

// a table gets keys by constants and by varying ones
for (const [ mode, set ] of sets) {
  const table = Object.create({ get flags() { return 'inherited'; } });
  for (let i = 0; i < 100; i++) set(table, 'k' + i, i);
  table.name = 'n';
  table.source = 's';
  set(table, 'length', 5);
  check(`${mode}, table`, `${table.name}${table.source}${table.length}${table.k99}`, 'ns599');
  if (set === strict) throws(`${mode}, table`, () => set(table, 'flags', 1));
    else set(table, 'flags', 1);
  table.flags = 1;
  check(`${mode}, table`, table.flags, 'inherited');
  check(`${mode}, table`, Object.keys(table).length, 103);
}

// more changes of prototypes than fit in what the short path remembers of them: what it learned before the setter came must not
// count again when the numbers start over. nothing else in this program has a setter for the second key
for (const key of [ 'name', 'later' ]) {
  const proto = {};
  const add = () => {
    const o = Object.create(proto);
    strict(o, 'plain', 1);
    strict(o, key, 1);
    return o;
  };
  for (let i = 0; i < 5; i++) check(`${key} before the setter`, all(add()), `plain,${key}`);
  let calls = 0;
  Object.defineProperty(proto, key, { set(v) { calls += v; }, configurable: true });
  for (let i = 1; i <= 70000; i++) {
    if (i % 2 === 0) delete proto.flip;
      else proto.flip = i;
    add();
    if (calls !== i) check(`${key}, setter after changes`, calls, i);
  }
  delete proto[key];
  check(`${key} without the setter`, all(add()), `plain,${key}`);
}
console.log('ok');
