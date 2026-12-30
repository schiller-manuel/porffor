// properties looked up by texts that were cut out or put together just before
const check = (got, want, what) => { if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, want ${String(want)}`); };
const throws = (f, what) => { let e; try { f(); } catch (x) { e = x; } check(e instanceof TypeError, true, what); };
const cuts = [
  k => ('<' + k + '>').slice(1, -1),
  k => ('a|' + k + '|b').split('|')[1],
  k => k.split('').join(''),
  k => k.slice(0, k.length >> 1) + k.slice(k.length >> 1),
  k => `${k.charAt(0)}${k.substring(1)}`,
  k => k.length === 1 ? ('x' + k + 'x').charAt(1) : ('xx' + k).substring(2),
  k => JSON.parse(JSON.stringify(k)),
  k => (' ' + k + '  ').trim(),
  k => k.replace(k.charAt(0), '#').replace('#', k.charAt(0)),
  k => [ ...k ].reverse().reverse().join(''),
  k => k.toLowerCase() === k ? k.toUpperCase().toLowerCase() : k.concat('')
];
let turn = 0;
const cut = k => cuts[turn++ % cuts.length](k);

const get = (o, k) => o[k], set = (o, k, v) => { o[k] = v; }, setStrict = (o, k, v) => { 'use strict'; o[k] = v; };
// one key of o is as it should be, however it's asked for
const holds = (o, k, value, what) => {
  const asked = cut(k);
  check(get(o, asked), value, what);
  check(get(o, asked), value, what + ', again');
  check(get(o, asked), value, what + ', a third time');
  check(cut(k) in o, true, what + ', in');
  check(Object.hasOwn(o, cut(k)), true, what + ', hasOwn');
  check(Object.prototype.hasOwnProperty.call(o, cut(k)), true, what + ', hasOwnProperty');
  check(o[cut(k)] !== undefined, value !== undefined, what + ', tested');
};
const lacks = (o, k, what) => {
  const asked = cut(k);
  check(get(o, asked), undefined, what);
  check(get(o, asked), undefined, what + ', again');
  check(get(o, asked), undefined, what + ', a third time');
  check(cut(k) in o, false, what + ', in');
  check(Object.hasOwn(o, cut(k)), false, what + ', hasOwn');
  check(Object.prototype.hasOwnProperty.call(o, cut(k)), false, what + ', hasOwnProperty');
};

const letters = 'qwertzuiopasdfghjklyxcvbnm';
const names = [
  // of all lengths, of which many share the start or the end
  ...Array.from({ length: 21 }, (_, n) => letters.slice(0, n)), ...Array.from({ length: 20 }, (_, n) => letters.slice(19 - n, 19) + '1'),
  ...Array.from({ length: 12 }, (_, n) => 'column' + String.fromCharCode(97 + n)), ...Array.from({ length: 12 }, (_, n) => String.fromCharCode(97 + n) + 'column of a table'),
  'é', 'né', '€', 'n€', 'prix en €', '€ and more', 'a b', '-1', '1.5', '01', '7', '12', '4711', 'null', 'NaN', 'length', 'name', 'prototype'
].filter((k, i, all) => all.indexOf(k) === i);
const makes = [ () => ({}), () => { const o = { gone: 1, last: 2 }; delete o.gone; delete o.last; return o; }, () => new (class { })(), () => Object.create({}), () => () => 1 ];
// texts that are no key, but nearly
const near = k => [ k + 'x', 'x' + k, k.slice(1), k.slice(0, -1), k.slice(0, k.length >> 1) + '_' + k.slice((k.length >> 1) + 1), k + '\0', k + '€' ];

makes.forEach((make, kind) => {
  for (const n of [ 1, 2, 7, 8, 9, 11, 12, 13, 40, names.length ]) {
    const what = `${n} keys, kind ${kind}`, o = make(), model = new Map();
    // functions have length and name
    const mine = names.filter((k, i) => i * n % names.length < n && (kind < 4 || k !== 'length' && k !== 'name' && k !== 'prototype'));
    for (const k of mine) {
      if (kind < 4) lacks(o, k, what + ', before ' + k);
      (turn % 2 ? set : setStrict)(o, cut(k), turn);
      model.set(k, get(o, k));
      holds(o, k, model.get(k), `${what}, ${k}`);
    }
    for (const k of mine) {
      holds(o, k, model.get(k), `${what}, ${k} at last`);
      for (const other of near(k)) if (!model.has(other) && (kind < 4 || other !== 'length' && other !== 'name')) lacks(o, other, `${what}, ${other} next to ${k}`);
    }
    for (const k of mine) {
      const before = model.get(k);
      o[cut(k)]++; o[cut(k)] += 2; o[cut(k)] ??= 'not this'; o[cut(k)] ||= 'nor this';
      check(o[cut(k)] = o[cut(k)] * 2, before * 2 + 6, `${what}, ${k} doubled`);
      model.set(k, before * 2 + 6);
    }
    for (const k of mine) holds(o, k, model.get(k), `${what}, ${k} counted`);
    check(Object.keys(o).length, model.size, what + ', count');
    // the same text after each change
    const asked = mine.map(k => [ k, cut(k) ]);
    for (const [ k, text ] of asked) { check(get(o, text), model.get(k), what); check(get(o, text), model.get(k), what); }
    asked.forEach(([ k, text ], i) => { if (i % 3 === 0) { check(delete o[i % 2 ? text : cut(k)], true, what); model.delete(k); } });
    for (const [ k, text ] of asked) { check(get(o, text), model.get(k), `${what}, ${k} after deleting`); check(text in o, model.has(k), what); }
    asked.forEach(([ k, text ], i) => { if (i % 2 === 0) { set(o, i % 4 ? text : cut(k), 'new ' + i); model.set(k, 'new ' + i); } });
    for (const [ k, text ] of asked) { check(get(o, text), model.get(k), `${what}, ${k} added again`); if (model.has(k)) holds(o, k, model.get(k), what); else lacks(o, k, what); }
    // others appear up the prototype chain
    if (kind === 3) {
      const base = Object.getPrototypeOf(o);
      let reads = 0, written;
      for (const [ k, text ] of asked) if (!model.has(k)) {
        check(get(o, text), undefined, what);
        set(base, cut(k), 'inherited ' + k);
        check(get(o, text), 'inherited ' + k, `${what}, ${k} inherited`);
        check(get(o, cut(k)), 'inherited ' + k, `${what}, ${k} inherited`);
        check(Object.hasOwn(o, text), false, what);
        check(text in o, true, what);
        Object.defineProperty(base, k, { get() { reads++; return this === o; }, set(v) { written = v; }, configurable: true });
        check(get(o, cut(k)), true, `${what}, getter of ${k}`);
        set(o, cut(k), k);
        check(written, k, `${what}, setter of ${k}`);
        check(Object.hasOwn(o, cut(k)), false, what);
        Object.defineProperty(base, k, { value: 1, writable: false });
        set(o, cut(k), 2);
        check(get(o, cut(k)), 1, `${what}, ${k} read-only up the chain`);
        throws(() => setStrict(o, cut(k), 2), `${what}, ${k} read-only up the chain`);
      }
      check(n < 7 || reads > 0, true, what);
    }
    // own getters and read-only ones
    let last;
    const [ [ first ], [ second ] = [ 'another' ] ] = asked;
    Object.defineProperty(o, first, { get() { return this === o; }, set(v) { last = v; }, configurable: true, enumerable: true });
    Object.defineProperty(o, second, { value: 'fixed', writable: false, configurable: true, enumerable: true });
    for (let i = 0; i < 3; i++) {
      check(get(o, cut(first)), true, what + ', own getter');
      set(o, cut(first), i);
      check(last, i, what + ', own setter');
      set(o, cut(second), i);
      check(get(o, cut(second)), 'fixed', what + ', read-only');
      throws(() => setStrict(o, cut(second), i), what + ', read-only');
    }
    Object.preventExtensions(o);
    for (let i = 0; i < 2; i++) {
      set(o, cut('one more'), 1);
      lacks(o, 'one more', what + ', closed');
      throws(() => setStrict(o, cut('one more'), 1), what + ', closed');
      if (n > 7) { const k = [ ...model.keys() ].at(-1); set(o, cut(k), i); check(o[cut(k)], i, what + ', closed'); }
    }
  }
});

// what all objects have, and what none has
for (const make of [ makes[0], makes[1] ]) {
  const o = make(), bare = Object.setPrototypeOf(make(), null);
  for (let i = 0; i < 40; i++) {
    for (const k of [ 'toString', 'constructor', 'hasOwnProperty', 'valueOf', '__proto__', '__defineGetter__' ]) {
      check(get(o, cut(k)), Object.prototype[k] ?? Object.prototype, k);
      check(get(bare, cut(k)), undefined, k + ' without a prototype');
      check(cut(k) in o, true, k);
      check(cut(k) in bare, false, k);
      check(Object.hasOwn(o, cut(k)), false, k);
    }
    o['key' + i] = bare['key' + i] = i;
  }
  set(o, cut('toString'), 'own');
  check(get(o, cut('toString')), 'own', 'own toString');
  check(delete o[cut('toString')], true, 'own toString');
  check(get(o, cut('toString')), Object.prototype.toString, 'toString again');
}
for (const nothing of [ null, undefined ]) for (const k of [ 'a', 'a longer name', '1' ]) {
  throws(() => get(nothing, cut(k)), 'read of nothing');
  throws(() => set(nothing, cut(k), 1), 'written to nothing');
  throws(() => cut(k) in nothing, 'in nothing');
}

// new texts where others have been
{
  const few = {}, many = {}, seen = {};
  for (let i = 0; i < 9; i++) few['n' + i * 11] = i;
  for (let i = 0; i < 700; i++) many['name ' + i * 3] = i;
  let sum = 0;
  for (let i = 0; i < 120000; i++) {
    const at = i * 7919 % 2100, row = ('n' + at + ';name ' + at + ';' + 'x'.repeat(i % 40)).split(';');
    const a = few[row[0]], b = many[row[1]], c = row[1].slice(0, 6 + i % 3);
    if (a !== (at % 11 === 0 && at < 99 ? at / 11 : undefined)) throw new Error(`${row[0]}: ${a}`);
    if (b !== (at % 3 === 0 ? at / 3 : undefined)) throw new Error(`${row[1]}: ${b}`);
    seen[c] = (seen[c] || 0) + 1;
    sum++;
  }
  check(Object.values(seen).reduce((a, b) => a + b, 0), sum, 'counted');
  const plain = new Map();
  for (let i = 0; i < 120000; i++) { const k = ('name ' + i * 7919 % 2100).slice(0, 6 + i % 3); plain.set(k, (plain.get(k) || 0) + 1); }
  check(JSON.stringify(Object.entries(seen)), JSON.stringify([ ...plain ]), 'counted');
}
