// arrays, typed arrays, maps and sets with an iterator of their own or of a class
import assert from 'node:assert';

const one = Number(JSON.parse('1')), yes = JSON.parse('[ true, false ]');
function* mine() { yield [ 'mine', one ]; }
const general = JSON.parse('[1]').map(() => ({
  loop(x) { const all = []; for (const v of x) all.push(String(v)); return all.join(';'); },
  pairs(x) { const all = []; for (const [ k, v ] of x) all.push(k + '=' + v); return all.join(';'); },
  spread: x => [ ...x ].map(String).join(';'),
  call(x) { return ((...all) => all.map(String).join(';'))(...x); },
  first(x) { const [ a ] = x; return String(a); },
  rest(x) { const [ , ...a ] = x; return a.map(String).join(';'); },
  from: x => Array.from(x).map(String).join(';'),
  mapped: x => Array.from(x, v => String(v)).join(';'),
  *over(x) { yield* x; },
  delegated(x) { const all = []; for (const v of this.over(x)) all.push(String(v)); return all.join(';'); },
  set: x => [ ...new Set(x) ].map(String).join(';'),
  map: x => [ ...new Map(x) ].map(String).join(';'),
  entries: x => JSON.stringify(Object.fromEntries(x)),
  group: x => [ ...Map.groupBy(x, v => String(v)).keys() ].join(';')
}))[0];
const ways = [ 'loop', 'pairs', 'spread', 'call', 'first', 'rest', 'from', 'mapped', 'delegated', 'set', 'map', 'entries', 'group' ];
const asked = { loop: 'mine,1', pairs: 'mine=1', spread: 'mine,1', call: 'mine,1', first: 'mine,1', rest: '', from: 'mine,1', mapped: 'mine,1', delegated: 'mine,1', set: 'mine,1', map: 'mine,1', entries: '{"mine":1}', group: 'mine,1' };
const untouched = { loop: 'a,1;b,2', pairs: 'a=1;b=2', spread: 'a,1;b,2', call: 'a,1;b,2', first: 'a,1', rest: 'b,2', from: 'a,1;b,2', mapped: 'a,1;b,2', delegated: 'a,1;b,2', set: 'a,1;b,2', map: 'a,1;b,2', entries: '{"a":1,"b":2}', group: 'a,1;b,2' };
const list = () => [ [ 'a', one ], [ 'b', one + 1 ] ];
const all = (x, want) => { for (const k of ways) assert.strictEqual(general[k](x), want[k], k); };

// unknown ones, the same place sees both kinds in turn
{
  class List extends Array { *[Symbol.iterator]() { yield [ 'mine', one ]; } }
  class Plain extends Array {}
  class Table extends Map { *[Symbol.iterator]() { yield [ 'mine', one ]; } }
  class Group extends Set { *[Symbol.iterator]() { yield [ 'mine', one ]; } }
  class Below extends List {}
  const own = list(), named = list(), map = new Map(list()), set = new Set(list());
  own[Symbol.iterator] = mine;
  named.name = 'named';
  map[Symbol.iterator] = mine;
  set[Symbol.iterator] = mine;
  for (let i = 0; i < 2; i++) {
    for (const x of [ own, List.of(...list()), Below.of(...list()), map, set, new Table(list()), new Group(list()) ]) all(x, asked);
    for (const x of [ list(), named, Plain.of(...list()), new Map(list()), new Set(list()) ]) all(x, untouched);
  }
  // given and taken away again, by a class put in between later
  delete own[Symbol.iterator];
  all(own, untouched);
  const late = Plain.of(...list());
  all(late, untouched);
  Plain.prototype[Symbol.iterator] = mine;
  all(late, asked);
  delete Plain.prototype[Symbol.iterator];
  all(late, untouched);
  Object.setPrototypeOf(named, List.prototype);
  all(named, asked);
  const bare = list();
  Object.setPrototypeOf(bare, null);
  assert.throws(() => general.loop(bare), TypeError);
  // further up
  class Middle extends Array {}
  class Top extends Middle {}
  const top = Top.of(...list()), lost = list(), many = list(), short = [ ...list(), one ];
  all(top, untouched);
  Middle.prototype[Symbol.iterator] = mine;
  all(top, asked);
  delete Middle.prototype[Symbol.iterator];
  all(top, untouched);
  Object.setPrototypeOf(Middle.prototype, null);
  assert.throws(() => general.loop(top), TypeError);
  Top.prototype[Symbol.iterator] = mine;
  all(top, asked);
  // with many properties, with one less, and with another length
  lost.a = lost.b = one;
  delete lost.a;
  for (let i = 0; i < 100; i++) many['key' + i] = i;
  short.name = 'short';
  short.length = 2;
  for (const x of [ lost, many, short ]) {
    all(x, untouched);
    x[Symbol.iterator] = mine;
    all(x, asked);
    delete x[Symbol.iterator];
    all(x, untouched);
    Object.setPrototypeOf(x, List.prototype);
    all(x, asked);
    Object.setPrototypeOf(x, Plain.prototype);
    all(Object.freeze(x), untouched);
    Plain.prototype[Symbol.iterator] = mine;
    all(x, asked);
    delete Plain.prototype[Symbol.iterator];
  }
}

// getters are asked, what isn't a function throws
{
  let asks = 0;
  const own = list(), none = list(), nothing = new Set([ one ]);
  Object.defineProperty(own, Symbol.iterator, { get() { asks++; return mine; } });
  all(own, asked);
  assert.ok(asks >= ways.length);
  none[Symbol.iterator] = one;
  nothing[Symbol.iterator] = null;
  for (const x of [ none, nothing ]) for (const k of [ 'loop', 'spread', 'call', 'first', 'rest', 'delegated', 'set', 'map', 'entries' ]) assert.throws(() => general[k](x), TypeError, k);
}

// bytes and numbers
{
  class Bytes extends Uint8Array { *[Symbol.iterator]() { yield one; yield 'x'; } }
  class Plain extends Uint8Array {}
  const own = new Float64Array([ 1.5, 2.5 ]);
  own[Symbol.iterator] = function* () { yield 'own'; };
  for (let i = 0; i < 2; i++) for (const [ x, want ] of [ [ new Bytes(3), '1;x' ], [ new Plain([ 7, 8 ]), '7;8' ], [ own, 'own' ], [ new Float64Array([ 1.5, 2.5 ]), '1.5;2.5' ], [ new Uint8Array([ 3 ]), '3' ] ]) {
    for (const k of [ 'loop', 'spread', 'call', 'from', 'mapped', 'delegated', 'set', 'group' ]) assert.strictEqual(general[k](x), want, k);
    assert.strictEqual(general.first(x), want.split(';')[0]);
  }
}

// those the compiler knows
{
  const sum = x => { let n = 0; for (const v of x) n += v; return n; };
  const numbers = [ one, 2, 3 ], tripled = new Set([ one, 2, 3 ]), bytes = new Uint8Array([ one, 2, 3 ]);
  assert.strictEqual(sum(numbers), 6);
  numbers[Symbol.iterator] = function* () { yield 10; yield 20; };
  assert.strictEqual(sum(numbers), 30);
  assert.strictEqual(Math.max(...numbers), 20);
  assert.strictEqual([ 0, ...numbers ].length, 3);
  const count = x => { let n = 0; for (const v of x) n += v; return n; };
  assert.strictEqual(count(tripled), 6);
  tripled[Symbol.iterator] = function* () { yield 40; };
  assert.strictEqual(count(tripled), 40);
  const total = x => { let n = 0; for (const v of x) n += v; return n; };
  assert.strictEqual(total(bytes), 6);
  bytes[Symbol.iterator] = function* () { yield 50; yield 1; };
  assert.strictEqual(total(bytes), 51);
}
{
  const ages = new Map([ [ 'a', one ], [ 'b', 2 ] ]), sum = x => { let n = 0; for (const [ , v ] of x) n += v; return n; };
  assert.strictEqual(sum(ages), 3);
  for (const own of yes) {
    if (own) ages[Symbol.iterator] = function* () { yield [ 'c', 9 ]; };
      else delete ages[Symbol.iterator];
    assert.strictEqual(sum(ages), own ? 9 : 3);
  }
  // keys, values and entries don't ask for it
  ages[Symbol.iterator] = mine;
  let keys = '', n = 0;
  for (const k of ages.keys()) keys += k;
  for (const v of ages.values()) n += v;
  for (const [ k, v ] of ages.entries()) { keys += k; n += v; }
  assert.strictEqual(keys + n, 'abab6');
}

// results of regular expressions have properties of their own, lists of arguments an iterator
{
  const match = /(\d+)-(\d+)/.exec(JSON.parse('"on 12-31"'));
  for (let i = 0; i < 2; i++) {
    assert.strictEqual(general.loop(match), '12-31;12;31');
    assert.strictEqual(general.spread(match), '12-31;12;31');
  }
  match[Symbol.iterator] = mine;
  assert.strictEqual(general.loop(match), 'mine,1');
  function given() { return general.loop(arguments) + '|' + general.spread(arguments); }
  assert.strictEqual(given(one, 'b'), '1;b|1;b');
}

// promises
{
  const own = [ Promise.resolve(one) ];
  own[Symbol.iterator] = function* () { yield 5; yield Promise.resolve(6); };
  const all = await Promise.all(own), any = await Promise.any(own), race = await Promise.race(own), settled = await Promise.allSettled(own);
  assert.strictEqual(`${all} ${any} ${race} ${settled.length}`, '5,6 5 5 2');
}
console.log('ok');
