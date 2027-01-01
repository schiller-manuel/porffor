// Object.keys, values and entries, Object.getOwnPropertyNames and Symbols, Reflect.ownKeys. covers objects with a shape and
// as dictionaries, index keys, keys that are hidden, deleted, changed or symbols, getters that change the object, all kinds
// of values, and that every result is an array of its own

const check = (name, actual, expected) => {
  if (actual.length !== expected.length) throw new Error(`${name}: ${actual.length} entries instead of ${expected.length}`);
  for (let i = 0; i < expected.length; i++) {
    if (!Object.is(actual[i], expected[i])) throw new Error(`${name}: entry ${i} is ${String(actual[i])} instead of ${String(expected[i])}`);
  }
};

// everything about one object, from its keys in the order they were added: [ key, value, enumerable ]
const isIndex = key => typeof key === 'string' && /^(0|[1-9][0-9]{0,8})$/.test(key);
const checkObject = (name, obj, props) => {
  const indexes = props.filter(x => isIndex(x[0])).sort((a, b) => a[0] - b[0]);
  const strings = props.filter(x => typeof x[0] === 'string' && !isIndex(x[0]));
  const symbols = props.filter(x => typeof x[0] === 'symbol');
  const named = indexes.concat(strings);
  const seen = named.filter(x => x[2]);
  const first = x => x[0];

  check(`${name}, keys`, Object.keys(obj), seen.map(first));
  check(`${name}, values`, Object.values(obj), seen.map(x => x[1]));
  const entries = Object.entries(obj);
  check(`${name}, keys of entries`, entries.map(first), seen.map(first));
  check(`${name}, values of entries`, entries.map(x => x[1]), seen.map(x => x[1]));
  for (const entry of entries) if (!Array.isArray(entry) || entry.length !== 2) throw new Error(`${name}: not a pair`);
  check(`${name}, names`, Object.getOwnPropertyNames(obj), named.map(first));
  check(`${name}, symbols`, Object.getOwnPropertySymbols(obj), symbols.map(first));
  check(`${name}, all`, Reflect.ownKeys(obj), named.concat(symbols).map(first));
  const looped = [];
  for (const key in obj) looped.push(key);
  check(`${name}, for in`, looped, seen.map(first));
};

const joined = (a, b) => a + b;
const big = 2n ** 80n;
const fn = () => 1;
const values = [ 0, -0, 1.5, NaN, Infinity, -7, '', 'text', '\u2713 two', true, false, null, undefined, 5n, -5n, big, -big, fn, [ 1 ], { a: 1 }, Symbol('s'), new Date(0), /x/, new Map() ];

// known shapes
checkObject('empty', {}, []);
checkObject('one', { a: 1 }, [ [ 'a', 1, true ] ]);
checkObject('null prototype', Object.assign(Object.create(null), { b: 1, a: 2 }), [ [ 'b', 1, true ], [ 'a', 2, true ] ]);
checkObject('index keys', { b: 1, 10: 2, a: 3, 9: 4, 0: 5, '01': 6, '-1': 7, 1.5: 8, '': 9, 999999999: 10 }, [
  [ 'b', 1, true ], [ '10', 2, true ], [ 'a', 3, true ], [ '9', 4, true ], [ '0', 5, true ], [ '01', 6, true ],
  [ '-1', 7, true ], [ '1.5', 8, true ], [ '', 9, true ], [ '999999999', 10, true ]
]);
for (const n of [ 1, 3, 4, 5, 7, 8, 9, 15, 16, 17, 63, 64, 65, 100 ]) {
  const obj = {}, props = [];
  for (let i = 0; i < n; i++) {
    const value = values[i % values.length], key = i % 5 === 4 ? '\u2713' + i : 'k' + i;
    obj[key] = value;
    props.push([ key, value, true ]);
  }
  checkObject(`${n} keys`, obj, props);
}

class Point {
  #hidden = 1;
  x = 1;
  y = 2;
  sum() { return this.#hidden + this.x; }
}
class Point3 extends Point {
  z = joined('t', 'ext');
}
checkObject('class', new Point3(), [ [ 'x', 1, true ], [ 'y', 2, true ], [ 'z', 'text', true ] ]);

const inherits = Object.create({ inherited: 1 });
inherits.own = 2;
check('inherited', Object.keys(inherits), [ 'own' ]);
check('inherited values', Object.values(inherits), [ 2 ]);

// random changes, compared with a list of the properties
let seed = 1;
const random = n => {
  seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
  return (seed >> 8) % n;
};
const names = [ 'a', 'b', 'c', 'name', 'length', '\u2713', '\u00e9', '0', '1', '2', '11', '100', '007', '-3', '12345678901', Symbol('one'), Symbol('two') ];
for (let i = 0; i < 40; i++) names.push('key' + i, String(random(5000)));

for (let round = 0; round < 60; round++) {
  const obj = round % 3 === 2 ? Object.create(null) : {};
  const props = [];
  for (let step = 0; step < 8 + round * 2; step++) {
    const key = names[random(round < 20 ? 17 : names.length)];
    const at = props.findIndex(x => x[0] === key);
    const what = random(10);
    if (what === 0 && round % 4 === 1) {
      delete obj[key];
      if (at !== -1) props.splice(at, 1);
      continue;
    }

    let value = values[random(values.length)];
    if (typeof value === 'string') value = joined(value, 'x' + step);
    if (what === 1 && at === -1) {
      Object.defineProperty(obj, key, { value, enumerable: false, configurable: true, writable: true });
      props.push([ key, value, false ]);
    } else {
      obj[key] = value;
      if (at !== -1) props[at][1] = value;
        else props.push([ key, value, true ]);
    }
  }
  checkObject(`round ${round}`, obj, props);
}

// text that was put together in place
const counts = {};
for (let i = 0; i < 300; i++) counts['c' + i % 100] = (counts['c' + i % 100] ?? '') + i + ' and more';
checkObject('appended text', counts, Array.from({ length: 100 }, (_, i) => [ 'c' + i, `${i} and more${i + 100} and more${i + 200} and more`, true ]));

// getters run in the order of the keys and may change what follows
const log = [];
const live = () => ({
  first: 1,
  get second() {
    log.push('second');
    delete this.third;
    this.fourth = 'changed';
    this.added = 1;
    return 2;
  },
  third: 3,
  fourth: 4,
  get 5() {
    log.push('five');
    return 'five';
  }
});
check('keys with getters', Object.keys(live()), [ '5', 'first', 'second', 'third', 'fourth' ]);
check('keys run no getter', log, []);
check('values with getters', Object.values(live()), [ 'five', 1, 2, 'changed' ]);
check('order of getters', log, [ 'five', 'second' ]);
check('entries with getters', Object.entries(live()).map(x => x.join('=')), [ '5=five', 'first=1', 'second=2', 'fourth=changed' ]);
const boxed = {};
for (let i = 0; i < 90; i++) boxed['k' + i] = i;
Object.defineProperty(boxed, 'k50', { get() { return this === boxed; }, enumerable: true });
check('getter in a large object', Object.values(boxed), Array.from({ length: 90 }, (_, i) => i === 50 ? true : i));

// other things with properties
fn.extra = 1;
fn[3] = 2;
check('function', Object.keys(fn), [ '3', 'extra' ]);
check('function values', Object.values(fn), [ 2, 1 ]);
const list = [ 'a', , 'c' ];
list.name = 'list';
list['-1'] = 'minus';
check('array', Object.keys(list), [ '0', '2', 'name', '-1' ]);
check('array values', Object.values(list), [ 'a', 'c', 'list', 'minus' ]);
const holes = values.concat(new Array(20), values);
const filled = [ ...values.keys(), ...Array.from(values, (_, i) => values.length + 20 + i) ];
check('array with holes', Object.keys(holes), filled.map(String));
check('values of an array with holes', Object.values(holes), values.concat(values));
check('entries of an array with holes', Object.entries(holes).flat(), filled.flatMap((x, i) => [ String(x), values[i % values.length] ]));
const short = [ 1, 2 ];
short.length = 500;
check('long empty array', Object.entries(short).flat(), [ '0', 1, '1', 2 ]);
check('string', Object.keys('ab\u2713'), [ '0', '1', '2' ]);
check('string values', Object.values('ab\u2713'), [ 'a', 'b', '\u2713' ]);
check('typed array', Object.entries(new Uint8Array([ 7, 8 ])).map(x => x.join('=')), [ '0=7', '1=8' ]);
check('number', Object.keys(5), []);
for (const nothing of [ null, undefined ]) for (const f of [ Object.keys, Object.values, Object.entries ]) {
  let name = 'nothing';
  try { f(nothing); } catch (e) { name = e.name; }
  check('no object', [ name ], [ 'TypeError' ]);
}

const traps = [];
const proxy = new Proxy({ a: 1, b: 2, c: 3 }, {
  ownKeys(target) { traps.push('ownKeys'); return Reflect.ownKeys(target); },
  getOwnPropertyDescriptor(target, key) {
    traps.push('desc ' + key);
    return key === 'b' ? undefined : Reflect.getOwnPropertyDescriptor(target, key);
  },
  get(target, key) { traps.push('get ' + key); return target[key]; }
});
check('proxy', Object.values(proxy), [ 1, 3 ]);
check('traps', traps, [ 'ownKeys', 'desc a', 'get a', 'desc b', 'desc c', 'get c' ]);
check('proxy keys', Object.keys(proxy), [ 'a', 'c' ]);

// results are arrays of their own
const source = { x: 1, y: 2 };
for (const f of [ Object.keys, Object.values, Object.entries, Object.getOwnPropertyNames, Reflect.ownKeys ]) {
  const one = f(source), two = f(source);
  one.push('more');
  one[0] = 'other';
  if (one === two || two.length !== 2 || two[0] === 'other') throw new Error(`${f.name}: shared`);
  two.length = 6;
  if (two[2] !== undefined || 3 in two || two[5] !== undefined) throw new Error(`${f.name}: not empty behind the end`);
}
const pairs = Object.entries(source);
pairs[0][1] = 5;
pairs[0].push('third');
check('pairs', Object.values(source), [ 1, 2 ]);
check('longer pair', pairs[0], [ 'x', 5, 'third' ]);

console.log('ok');
