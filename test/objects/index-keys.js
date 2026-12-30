// objects with indexes as keys, given as numbers and as texts
const check = (got, want, what) => { if (!Object.is(got, want)) throw new Error(`${what}: got ${String(got)}, want ${String(want)}`); };
const all = (got, want, what) => check(got.map(String).join(), want.map(String).join(), what);
const throws = (f, what) => { let e; try { f(); } catch (x) { e = x; } check(e instanceof TypeError, true, what + ' throws'); };
const some = process.argv.length > 0;

// the same for keys of any type, for integers and for other numbers
const get = (o, k) => o[k], set = (o, k, v) => { o[k] = v; }, setStrict = (o, k, v) => { 'use strict'; return o[k] = v; };
const has = (o, k) => k in o, own = (o, k) => Object.hasOwn(o, k), remove = (o, k) => delete o[k];
const getInt = (o, k) => o[k | 0], setInt = (o, k, v) => { o[k | 0] = v; }, setIntStrict = (o, k, v) => { 'use strict'; o[k | 0] = v; };
const hasInt = (o, k) => (k | 0) in o, removeInt = (o, k) => delete o[k | 0];
const getNum = (o, k) => o[+k], setNum = (o, k, v) => { o[+k] = v; }, setNumStrict = (o, k, v) => { 'use strict'; o[+k] = v; };
const hasNum = (o, k) => +k in o, removeNum = (o, k) => delete o[+k];
// a new text each time, some of 2 bytes a character
const text = k => (k + '!').slice(0, -1), wide = k => (k + '€').slice(0, -1);
const forms = [
  [ 'number', x => x, get, set, setStrict, has, remove ], [ 'integer', x => x, getInt, setInt, setIntStrict, hasInt, removeInt ], [ 'double', x => x, getNum, setNum, setNumStrict, hasNum, removeNum ],
  [ 'text', text, get, set, setStrict, has, remove ], [ 'wide text', wide, get, set, setStrict, has, remove ], [ 'object', x => ({ toString: () => String(x) }), get, set, setStrict, has, remove ]
];
const lists = o => {
  const keys = Object.keys(o), looped = [];
  for (const k in o) if (Object.hasOwn(o, k)) looped.push(k);
  all(looped, keys, 'for in');
  for (const k of keys) check(typeof k, 'string', 'type of a key');
  all(Object.values(o), keys.map(k => o[k]), 'values');
  all(Object.entries(o).map(([ k, v ]) => k + String(v)), keys.map(k => k + String(o[k])), 'entries');
  all(Reflect.ownKeys(o), keys, 'ownKeys');
  all(Object.getOwnPropertyNames(o), keys, 'names');
  return keys;
};
const dictionary = () => {
  const d = {};
  for (let i = 0; i < 70; i++) d['name' + i] = i;
  for (let i = 0; i < 70; i++) delete d['name' + i];
  return d;
};
const makes = [ () => ({}), dictionary, () => Object.create(null), () => Object.create({ inherited: 1 }), () => new (class { })(), () => JSON.parse('{}'), () => ({ named: 'n' }), () => ({ 3000: 'literal' }) ];

// each way to write, read, ask and delete sees what the others did
makes.forEach((make, m) => {
  for (const [ how, key, , put, putStrict ] of forms) for (const put1 of [ put, putStrict ]) {
    const o = make(), before = Object.keys(o), numbers = [ 7, 0, 12, 3, 2147483646, 100, 65536, 131072 ];
    for (let round = 0; round < 3; round++) {
      numbers.forEach((n, i) => put1(o, key(n), round * 100 + i));
      for (const [ other, key, get, , , has, remove ] of forms) {
        const what = `${m}, written by ${how}, read by ${other}`;
        numbers.forEach((n, i) => {
          check(get(o, key(n)), round * 100 + i, what);
          check(has(o, key(n)), true, what + ', in');
          check(own(o, key(n)), true, what + ', own');
          check(get(o, key(n + 1)), undefined, what + ', absent');
          check(has(o, key(n + 1)), false, what + ', absent in');
          check(own(o, key(n + 1)), false, what + ', absent own');
        });
        check(remove(o, key(12)), true, what + ', delete');
        check(remove(o, key(12)), true, what + ', delete again');
        check(get(o, key(12)), undefined, what + ', deleted');
        check(own(o, key(12)), false, what + ', deleted own');
        put1(o, key(12), round * 100 + 2);
      }
      const want = [ ...numbers, ...before.map(Number).filter(x => x >= 0) ].sort((a, b) => a - b).map(String).concat(before.filter(x => !(+x >= 0)));
      all(lists(o), want, `${m}, keys written by ${how}`);
    }
  }
});

// numbers and texts that are no index, or only nearly
const odd = [ [ -0, '0' ], [ 0, '0' ], [ -1, '-1' ], [ .5, '0.5' ], [ 5.7, '5.7' ], [ NaN, 'NaN' ], [ Infinity, 'Infinity' ], [ -Infinity, '-Infinity' ], [ 2147483646, '2147483646' ], [ 2147483647, '2147483647' ],
  [ 2147483648, '2147483648' ], [ 4294967294, '4294967294' ], [ 4294967295, '4294967295' ], [ 4294967296, '4294967296' ], [ 1e10, '10000000000' ], [ 1e21, '1e+21' ], [ 1e-7, '1e-7' ], [ 2 ** 53, '9007199254740992' ] ];
for (const make of makes) for (const [ n, t ] of odd) {
  for (const [ write, k ] of [ [ set, n ], [ setNum, n ], [ set, text(t) ], [ setStrict, t ] ]) {
    const o = make(), size = Object.keys(o).length;
    write(o, k, 'value');
    for (let i = 0; i < 2; i++) {
      check(get(o, n), 'value', t);
      check(getNum(o, n), 'value', t);
      check(get(o, text(t)), 'value', t);
      check(has(o, n) && hasNum(o, n) && has(o, t) && own(o, n) && own(o, t), true, t + ' in');
    }
    check(Object.keys(o).length, size + 1, t);
    check(Object.keys(o).includes(t), true, t + ' listed');
    check(removeNum(o, n), true, t);
    check(own(o, t), false, t + ' deleted');
  }
}
for (const t of [ '01', '00', '-0', '+1', '1.0', ' 1', '1 ', '1e3', '0x10', '', '1_0', '१' ]) for (const make of makes) {
  const o = make();
  set(o, 1, 'one'); set(o, 0, 'zero'); set(o, 10, 'ten'); set(o, 1000, 'thousand'); set(o, 16, 'sixteen');
  check(get(o, t), undefined, `'${t}'`);
  set(o, t, 'text');
  check(get(o, t), 'text', `'${t}'`);
  check(get(o, 1) + get(o, 0) + get(o, 10) + get(o, 1000) + get(o, 16), 'onezerotenthousandsixteen', `beside '${t}'`);
  check(Object.keys(o).at(-1), t, `'${t}' comes last`);
}

// values of all types, also in what a loop wrote and read as numbers
{
  const values = [ 1, -0, 1.5, 'text', true, null, undefined, 10n, 2n ** 80n, Symbol('s'), [ 1 ], { a: 1 }, () => 1 ];
  const o = {};
  for (let i = 0; i < values.length; i++) o[i * 5] = values[i];
  for (let i = 0; i < values.length; i++) check(o[i * 5], values[i], 'value ' + i);
  Object.values(o).forEach((x, i) => check(x, values[i], 'listed value ' + i));
  Object.entries(o).forEach(([ k, x ], i) => { check(k, String(i * 5), 'listed key ' + i); check(x, values[i], 'value of pair ' + i); });
  let joined = {};
  for (let i = 0; i < 300; i++) joined[i % 7] = (joined[i % 7] ?? '') + i + ' and more ';
  check(joined[3].length, 544, 'text put together');
  check(JSON.stringify(joined[6]).slice(0, 25), '"6 and more 13 and more 2', 'text put together');
  let counts = {};
  for (let i = 0; i < 1000; i++) { counts[i * i % 97] ??= 0; counts[i * i % 97]++; }
  check(Object.values(counts).reduce((a, b) => a + b), 1000, 'counted');
}

// against a Map, with keys that follow each other, that have gaps, that share their lower bits
let seed = 12345;
const random = n => { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 3266489917 | 0; return (seed >>> 1) % n; };
for (const [ range, factor ] of [ [ 20, 1 ], [ 300, 1 ], [ 3000, 1 ], [ 3000, 977 ], [ 500, 65536 ], [ 40, 4096 ], [ 200000, 1 ] ]) for (const make of [ makes[0], makes[1], makes[6] ]) {
  const o = make(), model = new Map(), steps = range > 1000 ? 6000 : 2000;
  for (let i = 0; i < steps; i++) {
    const n = random(range) * factor, form = forms[random(5)], k = form[1](n);
    switch (random(9)) {
      case 0: case 1: form[3](o, k, i); model.set(n, i); break;
      case 2: form[4](o, k, 'v' + i); model.set(n, 'v' + i); break;
      case 3: check(form[6](o, k), true, 'delete'); model.delete(n); break;
      case 4: check(form[5](o, k), model.has(n), 'in ' + n); break;
      case 5: check(own(o, k), model.has(n), 'own ' + n); break;
      default: check(form[2](o, k), model.get(n), `${form[0]} ${n}`);
    }
  }
  delete o.named;
  const keys = [ ...model.keys() ].sort((a, b) => a - b);
  all(lists(o), keys, 'keys of ' + range);
  for (const k of keys) check(o[k], model.get(k), 'at the end ' + k);
  const copies = [ { ...o }, Object.assign({}, o), Object.fromEntries(Object.entries(o)), JSON.parse(JSON.stringify(o)), structuredClone(o) ];
  for (const copy of copies) { all(Object.keys(copy), keys, 'keys of a copy'); for (const k of keys) check(copy[k], model.get(k), 'copied'); }
  const { [keys[0]]: first, ...rest } = o;
  check(first, model.get(keys[0]), 'taken out');
  all(Object.keys(rest), keys.slice(1), 'the rest');
}

// one in the place of a deleted name, whatever text is at the address of that number
for (let n = 8; n < 400000; n += 8) {
  const d = { first: 1, second: 2, third: 3 };
  delete d.third;
  for (const k in d) {
    if (k === 'second') throw new Error(`deleted before its turn, and ${n} added: ${d[k]}`);
    delete d.second;
    d[n] = 4;
  }
}

// what the prototypes have
{
  const proto = { 5: 'five' }, o = Object.create(proto), big = Object.create(proto);
  for (let i = 100; i < 200; i++) big[i] = i;
  for (const x of [ o, big ]) for (const form of forms) for (let i = 0; i < 2; i++) {
    check(form[2](x, form[1](5)), 'five', 'inherited by ' + form[0]);
    check(form[5](x, form[1](5)), true, 'inherited in');
    check(own(x, form[1](5)), false, 'not own');
    check(form[2](x, form[1](6)), undefined, 'not inherited');
  }
  for (const x of [ {}, big, [], () => 1, 'text', 5, true, Object.create(null) ]) check(get(x, 77) ?? getInt(x, 77) ?? getNum(x, 77), undefined, 'before');
  Object.prototype[77] = 'root';
  for (const x of [ {}, { a: 1 }, big, [], () => 1, 5, true ]) for (const form of forms) check(form[2](x, form[1](77)), 'root', 'of Object.prototype by ' + form[0]);
  check(get(Object.create(null), 77), undefined, 'without a prototype');
  const seen = [];
  for (const k in { 1: 1, a: 2 }) seen.push(k);
  all(seen, [ '1', 'a', '77' ], 'enumerated');
  delete Object.prototype[77];
  let calls = 0;
  Object.defineProperty(Object.prototype, 78, { get() { return this; }, set(v) { calls += v; }, configurable: true });
  Object.defineProperty(Object.prototype, 79, { value: 'fixed', configurable: true });
  for (const x of [ {}, big ]) for (const form of forms) {
    check(form[2](x, form[1](78)), x, 'getter');
    form[3](x, form[1](78), 1);
    form[4](x, form[1](78), 1);
    form[3](x, form[1](79), 1);
    throws(() => form[4](x, form[1](79), 1), 'over a read-only one');
    check(own(x, 78) || own(x, 79), false, 'not added');
  }
  check(calls, 24, 'setter');
  delete Object.prototype[78];
  delete Object.prototype[79];
  set(o, 78, 1);
  check(own(o, 78), true, 'added again');
  const chain = Object.create(big);
  check(get(chain, 150), 150, 'from a dictionary');
  big[150] = 'changed';
  check(get(chain, 150), 'changed', 'from a dictionary');
  delete big[150];
  check(get(chain, 150), undefined, 'from a dictionary');
}

// properties that aren't plain
for (const size of [ 3, 100 ]) {
  const make = () => { const o = {}; for (let i = 0; i < size; i++) o[i * 2] = i; return o; };
  for (const [ how, change, written ] of [ [ 'freeze', false, false ], [ 'seal', false, true ], [ 'preventExtensions', true, true ] ]) {
    const o = Object[how](make());
    for (const form of forms) {
      form[3](o, form[1](2), 'w');
      form[3](o, form[1](3), 'w');
      check(get(o, 2), written ? 'w' : 1, how);
      check(get(o, 3), undefined, how);
      throws(() => form[4](o, form[1](3), 1), how);
      if (!written) throws(() => form[4](o, form[1](2), 1), how);
    }
    check(delete o[4], change, how + ', delete');
    check(own(o, 4), !change, how + ', delete');
    all(lists(o), Object.keys(make()).filter(k => !change || k !== '4'), how);
  }
  const o = make(), log = [];
  Object.defineProperty(o, 2, { get() { log.push('get'); return 'got'; }, set(v) { log.push(v); }, enumerable: true, configurable: true });
  Object.defineProperty(o, 4, { value: 'hidden', enumerable: false });
  Object.defineProperty(o, 7, { value: 'last', enumerable: true });
  for (const form of forms) {
    log.length = 0;
    check(form[2](o, form[1](2)), 'got', 'getter');
    form[3](o, form[1](2), 'set');
    all(log, [ 'get', 'set' ], 'accessor');
    form[3](o, form[1](7), 1);
    check(form[2](o, form[1](7)), 'last', 'read-only');
    check(form[2](o, form[1](4)), 'hidden', 'not enumerable');
    check(form[5](o, form[1](4)), true, 'not enumerable');
  }
  check(Object.keys(o).includes('4'), false, 'not enumerable');
  check(Object.getOwnPropertyNames(o).includes('4'), true, 'not enumerable');
  check(Object.keys(o)[3 - 1], size === 3 ? '7' : '6', 'order');
  check(Object.values(o)[1], 'got', 'values');
  check(Object.entries(o)[1][1], 'got', 'entries');
  check(JSON.stringify(Object.getOwnPropertyDescriptor(o, 0)), '{"value":0,"writable":true,"enumerable":true,"configurable":true}', 'descriptor');
}

// anything else in the same places
{
  const target = [], log = [];
  const proxy = new Proxy({ 4: 'four' }, { get(t, k) { log.push('get ' + typeof k + k); return t[k]; }, set(t, k, v) { log.push('set ' + typeof k + k); t[k] = v; return true; }, has(t, k) { log.push('has ' + typeof k + k); return k in t; }, deleteProperty(t, k) { log.push('delete ' + typeof k + k); return delete t[k]; } });
  const things = [ { 4: 'four' }, [ 0, 1, 2, 3, 'four' ], '0123f', new Uint8Array([ 0, 1, 2, 3, 44 ]), Object.assign(() => 1, { 4: 'four' }), new Map(), 7, Object.assign(Object.create(null), { 4: 'four' }), new String('0123f'), (function () { return arguments; })(0, 1, 2, 3, 'four') ];
  const want = [ 'four', 'four', 'f', 44, 'four', undefined, undefined, 'four', 'f', 'four' ];
  for (let i = 0; i < 3; i++) things.forEach((x, n) => forms.forEach(form => check(form[2](x, form[1](4)), want[n], `thing ${n} by ${form[0]}`)));
  forms.forEach(form => {
    log.length = 0;
    check(form[2](proxy, form[1](4)), 'four', 'proxy');
    form[3](proxy, form[1](5), 1);
    check(form[5](proxy, form[1](5)), true, 'proxy');
    form[6](proxy, form[1](5));
    all(log, [ 'get string4', 'set string5', 'has string5', 'delete string5' ], 'proxy by ' + form[0]);
  });
  for (const x of [ null, undefined ]) for (const form of forms) {
    throws(() => form[2](x, form[1](4)), 'read of ' + x);
    throws(() => form[3](x, form[1](4), 1), 'write to ' + x);
    throws(() => form[4](x, form[1](4), 1), 'write to ' + x);
  }
  // values nobody wants
  for (const x of things) for (const form of forms) { form[2](x, form[1](4)); x[4]; x[some ? 4 : 'a']; }
}

// new objects from a literal and in a class, and what becomes a prototype
{
  const k = some ? 8 : 9, o = { [k]: 'computed', 1: 'one', b: 'b', [text(k)]: 'again', 0: 'zero' };
  all(lists(o), [ '0', '1', '8', 'b' ], 'literal');
  check(o[8], 'again', 'literal');
  class A { 5 = 'field'; [k] = 'computed'; static 6 = 'static'; 7() { return 'method'; } get 9() { return 'getter'; } }
  const a = new A();
  check(get(a, 5) + get(a, k) + get(A, 6) + get(a, 7)() + get(a, 9), 'fieldcomputedstaticmethodgetter', 'class');
  const d = dictionary();
  for (let i = 0; i < 50; i++) d[i * 3] = i;
  const child = Object.create(d);
  check(getInt(child, 9), 3, 'from a prototype');
  Object.setPrototypeOf(child, null);
  check(getInt(child, 9), undefined, 'without it');
  Object.setPrototypeOf(child, [ 'a', 'b' ]);
  check(getInt(child, 1), 'b', 'from an array');
  check(getInt(child, 3), undefined, 'from an array');
}

// many of them, with collections in between
{
  const rows = [];
  for (let i = 0; i < 3000; i++) {
    const row = {};
    for (let j = 0; j < 12; j++) row[(i * 7 + j * 31) % 1000] = { i, j };
    rows.push(row);
    if (i % 100 === 0) for (const old of rows) Object.keys(old).length;
  }
  let sum = 0;
  rows.forEach((row, i) => { for (const k in row) sum += row[k].i === i ? row[k].j : NaN; });
  check(sum, 3000 * 66, 'rows');
}
console.log('ok');
