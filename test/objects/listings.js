// what Object.keys, values and entries, getOwnPropertyNames, Reflect.ownKeys and for...in list, with many keys of all kinds
const same = (got, want, what) => {
  if (got.length !== want.length) throw new Error(`${what}: ${got.length} instead of ${want.length}`);
  for (let i = 0; i < want.length; i++) if (!Object.is(got[i], want[i])) throw new Error(`${what}: ${String(got[i])} at ${i} instead of ${String(want[i])}`);
};
let seed = 7;
const random = n => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 3266489917 | 0; return (seed >>> 1) % n; };
const isIndex = k => typeof k === 'string' && /^(0|[1-9]\d*)$/.test(k) && +k < 4294967295;

// o against a Map of its keys, as texts or symbols, to [ value, enumerable ] in the order they were added
const compare = (o, model, what) => {
  const all = [ ...model.keys() ];
  const names = [ ...all.filter(isIndex).sort((a, b) => a - b), ...all.filter(k => typeof k === 'string' && !isIndex(k)) ];
  const shown = names.filter(k => model.get(k)[1]), values = shown.map(k => model.get(k)[0]);
  const keys = Object.keys(o), entries = Object.entries(o), looped = [], read = [];
  same(keys, shown, what + ', keys');
  same(Object.values(o), values, what + ', values');
  same(entries.map(x => x[0]), shown, what + ', keys of entries');
  same(entries.map(x => x[1]), values, what + ', values of entries');
  same(Object.getOwnPropertyNames(o), names, what + ', names');
  same(Reflect.ownKeys(o), [ ...names, ...all.filter(k => typeof k === 'symbol') ], what + ', ownKeys');
  for (const k in o) { looped.push(k); read.push(o[k]); }
  same(looped, shown, what + ', for in');
  same(read, values, what + ', read in for in');
  // the lists are new arrays each time, also the pairs
  keys.push('more'); keys[0] = 'changed';
  for (const x of entries) { x[0] = x[1] = 'changed'; x.push(1, 2, 3); }
  same(Object.keys(o), shown, what + ', keys again');
  same(Object.entries(o).flat(1), shown.flatMap((k, i) => [ k, values[i] ]), what + ', entries again');
};

const object = { a: 1 }, symbol = Symbol('value'), fn = () => 1;
const values = [ i => i, i => i + .5, () => -0, () => NaN, i => 'text ' + i, i => 'a text put together of ' + i + ' and ' + 'more'.repeat(i % 9), i => BigInt(i), i => 2n ** 70n + BigInt(i),
  i => i % 2 === 0, () => null, () => undefined, () => object, () => symbol, () => fn, () => '', i => '€' + i ];
const makes = [ () => ({}), () => Object.create(null), () => { const o = {}; o.gone = 1; o.last = 1; delete o.gone; delete o.last; return o; }, () => new (class { })() ];
const orders = [ i => i, (i, n) => n - i, i => i * 7919 % 100003, () => random(2147483647), i => i * 65536, i => (i * 256 + (i >> 4)) % 1000003, i => 2147483646 - i * 3 ];

// indexes in all orders, up to where they are sorted in another way, alone and between other keys
for (const n of [ 1, 2, 3, 17, 47, 48, 49, 64, 65, 66, 300 ]) orders.forEach((order, at) => {
  for (const between of [ 0, 1, 3 ]) {
    const o = makes[(at + n + between) % makes.length](), model = new Map();
    const put = (k, value, shown = true) => {
      if (shown) o[k] = value; else Object.defineProperty(o, k, { value, enumerable: false, configurable: true, writable: true });
      model.set(typeof k === 'symbol' ? k : String(k), [ value, model.has(String(k)) ? model.get(String(k))[1] : shown ]);
    };
    for (let i = 0; i < n; i++) {
      put(order(i, n), values[i % values.length](i));
      if (between && i % 4 < between) put([ 'key' + i, Symbol('s' + i), '-' + i ][i % 3], values[(i + 5) % values.length](i));
      if (between === 3 && i % 5 === 0) put('hidden' + i, i, false);
      if (between === 3 && i % 11 === 10) { const k = [ ...model.keys() ][random(model.size)]; delete o[k]; model.delete(k); }
    }
    compare(o, model, `${n} indexes, order ${at}, ${between} between`);
  }
});

// other keys, from few to more than an object keeps in order without a table
for (const n of [ 0, 1, 2, 7, 8, 9, 16, 17, 63, 64, 65, 66, 1000 ]) for (const make of makes) {
  const o = make(), model = new Map();
  for (let i = 0; i < n; i++) {
    const k = i % 9 === 8 ? Symbol(i) : i % 9 === 7 ? '€' + i : 'name' + i;
    model.set(k, [ o[k] = values[i % values.length](i), true ]);
  }
  compare(o, model, n + ' keys');
  if (n > 5) {
    for (const k of [ ...model.keys() ].filter((k, i) => i % 3 === 1)) { delete o[k]; model.delete(k); }
    compare(o, model, n + ' keys, a third deleted');
    model.set('back', [ o.back = 1n, true ]);
    compare(o, model, n + ' keys, one more');
    compare(Object.freeze(o), model, n + ' keys, frozen');
  }
}

// lists that stay while others are made, with keys and values that are made for them
{
  const rows = [];
  for (let i = 0; i < 60; i++) {
    const o = {};
    for (let j = 0; j < 100; j++) o[(j * 37 + i) % 5000] = j % 3 ? 'cell ' + i + ' ' + j : BigInt(i) << 70n | BigInt(j);
    for (let j = 0; j < 30; j++) o['column ' + j] = 'value ' + i + ' ' + j;
    rows.push(o);
  }
  const kept = [];
  for (let round = 0; round < 5; round++) for (const o of rows) kept.push([ Object.keys(o), Object.values(o), Object.entries(o), Object.getOwnPropertyNames(o) ]);
  kept.forEach(([ keys, list, entries, names ], n) => {
    const i = n % 60;
    if (keys.length !== 130 || list.length !== 130 || entries.length !== 130 || names.length !== 130) throw new Error('lengths of ' + n);
    for (let at = 0; at < 130; at++) {
      const j = at < 100 ? keys.indexOf(String((at * 37 + i) % 5000)) : at;
      const want = at >= 100 ? 'value ' + i + ' ' + (at - 100) : at % 3 ? 'cell ' + i + ' ' + at : BigInt(i) << 70n | BigInt(at);
      const key = at < 100 ? String((at * 37 + i) % 5000) : 'column ' + (at - 100);
      if (keys[j] !== key || names[j] !== key || list[j] !== want || entries[j][0] !== key || entries[j][1] !== want || entries[j].length !== 2) throw new Error(`list ${n} at ${j}: ${keys[j]} ${String(list[j])} instead of ${key} ${String(want)}`);
    }
  });
}
