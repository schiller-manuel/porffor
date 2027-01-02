// keys read, tested and set in one module on values that another one makes and changes
import * as keys from './modules/keys.js';
import { get, has, set, label, kind, Table, base, names, change } from './modules/keys.js';

const check = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, want ${String(want)}`);
};
const here = { get: (o, k) => o[k], has: (o, k) => k in o, label: o => o.label, kind: x => x.constructor };
const fresh = k => [ k.slice(0, 1), k.slice(1) ].join('');

const values = [ 5, 'text', true, new Date(0), /x/g, new Map(), new Table(), [ 1 ], () => 1, new Error('e'), new Uint8Array(2), { a: 1 }, Object.create(base) ];
const all = (want, what) => values.forEach((x, i) => {
  // a table has its own
  const wanted = i === 6 ? 'table' : want;
  for (const m of [ keys, here ]) for (const k of [ 'label', fresh('label') ]) {
    check(m.get(x, k), wanted, `${what}, ${i}`);
    check(m.label(x), wanted, `${what}, static, ${i}`);
    if (i > 2) check(m.has(x, k), wanted !== undefined, `${what}, in, ${i}`);
  }
});
for (let round = 0; round < 3; round++) {
  all(undefined, 'without');
  change(Object.prototype, 'label', round);
  all(round, 'of all');
  Object.defineProperty(Object.prototype, 'label', { get: () => 'got', configurable: true });
  all('got', 'with a getter');
  delete Object.prototype.label;
  all(undefined, 'without again');
  change(Date.prototype, 'label', 'date');
  check(`${label(values[3])} ${get(values[3], fresh('label'))} ${label(values[4])} ${here.get(values[5], 'label')}`, 'date date undefined undefined', 'of dates');
  change(Date.prototype, 'label');
  check(`${label(values[3])} ${here.label(values[3])}`, 'undefined undefined', 'of dates, gone');
  const kinds = [ Number, String, Boolean, Date, RegExp, Map, Table, Array, Function, Error, Uint8Array, Object, Object ];
  values.forEach((x, i) => check(kind(x) === kinds[i] && here.kind(x) === kinds[i] && get(x, fresh('constructor')) === kinds[i], true, `constructor of ${i}`));
  check(values[6].first(), undefined, 'method');
}

// keys that somewhere have a setter are added in both
const add = (o, k, v) => { o[k] = v; };
for (let i = 0; i < 20; i++) for (const f of [ add, set ]) {
  const plain = {}, below = Object.create(base), late = names.map(fresh);
  for (const k of i & 1 ? names : late) {
    f(plain, k, i);
    try {
      f(below, k, i);
      check(k === 'source', false, 'only a getter');
    } catch (e) {
      check(k === 'source' && e instanceof TypeError, true, `error for ${k}`);
    }
  }
  check(Object.keys(plain).join(), names.join(), 'keys');
  check(Object.keys(below).join(), 'name,length,constructor,label', 'keys below');
  check(`${get(below, 'source')} ${get(plain, fresh('source'))} ${here.get(below, late[0])}`, `from the base ${i} ${i}`, 'values');
}
change(base, 'source', 'plain');
for (let i = 0; i < 3; i++) {
  const o = Object.create(base);
  set(o, 'source', i);
  check(o.source, i, 'without the getter');
}
console.log('ok');
