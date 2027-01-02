// one array with an iterator of its own next to others: all that goes over arrays asks it
import assert from 'node:assert';

const one = Number(JSON.parse('1')), yes = JSON.parse('[ true ]')[0];
const numbers = [ one, 2, 3 ], plain = [ one, 2, 3, 4 ], pairs = [ [ 'a', one ], [ 'b', 2 ] ], objects = [ { n: one }, { n: 2 } ];
const sum = l => { let n = 0; for (let i = 0; i < l.length; i++) n += l[i]; return n; };
const count = (...all) => all.length;
function* over() { yield* numbers; }
const uses = {
  loop() { let n = 0; for (const v of numbers) n += v; return n; },
  other() { let n = 0; for (const v of plain) n += v; return n; },
  spread: () => sum([ ...numbers ]),
  both: () => sum([ 0, ...plain, ...numbers, ...plain ]),
  first() { const [ a, b ] = numbers; return a + b; },
  rest() { const [ , ...rest ] = numbers; return rest.length; },
  inner() { const [ [ k, v ] ] = pairs; return k + v; },
  max: () => Math.max(...numbers),
  text: () => String.fromCharCode(...numbers).length,
  count: () => count(...numbers),
  push() { const to = [ 0 ]; to.push(...numbers); to.splice(1, 0, ...numbers); return to.join(); },
  array: () => new Array(...numbers, 5, 6).length,
  from: () => Array.from(numbers).join(),
  mapped: () => Array.from(numbers, x => x * 2).join(),
  delegated() { let n = 0; for (const v of over()) n += v; return n; },
  set: () => new Set(numbers).size,
  map: () => [ ...new Map(pairs).keys() ].join(),
  weak: () => new WeakSet(objects).has(objects[1]),
  object: () => JSON.stringify(Object.fromEntries(pairs)),
  group: () => Object.keys(Object.groupBy(numbers, x => 'k' + x)).join(),
  iterator: () => Iterator.from(numbers).map(x => x + 1).toArray().join(),
  bytes: () => sum(new Uint8Array(numbers)),
  halves: () => sum(new Float64Array(numbers)),
  bytesFrom: () => sum(Uint8Array.from(numbers)),
  plainBytes: () => sum(new Uint8Array(plain)),
  // these don't
  concat: () => numbers.concat(numbers).length,
  apply: () => Math.max.apply(null, numbers),
  copy: () => Object.keys({ ...numbers }).length,
  flat: () => [ numbers ].flat().length,
  json: () => JSON.stringify(numbers)
};
const all = () => Object.keys(uses).map(k => `${k} ${uses[k]()}`).join('\n');
const before = `loop 6
other 10
spread 6
both 26
first 3
rest 2
inner a1
max 3
text 3
count 3
push 0,1,2,3,1,2,3
array 5
from 1,2,3
mapped 2,4,6
delegated 6
set 3
map a,b
weak true
object {"a":1,"b":2}
group k1,k2,k3
iterator 2,3,4
bytes 6
halves 6
bytesFrom 6
plainBytes 10
concat 6
apply 3
copy 3
flat 3
json [1,2,3]`;
assert.strictEqual(all(), before);
numbers[Symbol.iterator] = function* () { yield 10; yield 20; };
pairs[Symbol.iterator] = function* () { yield [ 'z', 26 ]; };
objects[Symbol.iterator] = function* () { yield this[0]; };
assert.strictEqual(all(), `loop 30
other 10
spread 30
both 50
first 30
rest 1
inner z26
max 20
text 2
count 2
push 0,10,20,10,20
array 4
from 10,20
mapped 20,40
delegated 30
set 2
map z
weak false
object {"z":26}
group k10,k20
iterator 11,21
bytes 30
halves 30
bytesFrom 30
plainBytes 10
concat 6
apply 3
copy 3
flat 3
json [1,2,3]`);
for (const x of [ numbers, pairs, objects ]) delete x[Symbol.iterator];
assert.strictEqual(all(), before);

// a set made from another one
{
  const made = new Set([ one, 2 ]), copied = () => { const x = new Set(made); let n = 0; for (const v of x) n += v; return n; };
  assert.strictEqual(copied(), 3);
  made[Symbol.iterator] = function* () { yield 7; };
  assert.strictEqual(copied(), 7);
}

// typed arrays made from typed arrays: from asks, new doesn't
{
  const bytes = new Uint8Array([ one, 2, 3 ]), others = new Uint8Array([ one, 2, 3, 4 ]);
  const made = () => [ Uint8Array.from(bytes), Float64Array.from(bytes), Uint8Array.from(others), new Uint8Array(bytes), new Float64Array(bytes), Uint16Array.from(bytes, x => x * 2) ].map(x => x.join()).join(' ');
  assert.strictEqual(made(), '1,2,3 1,2,3 1,2,3,4 1,2,3 1,2,3 2,4,6');
  bytes[Symbol.iterator] = function* () { yield 5; yield 6; };
  assert.strictEqual(made(), '5,6 5,6 1,2,3,4 1,2,3 1,2,3 10,12');
}

// arrays and instances of classes that extend them at the same place
{
  class List extends Array { *[Symbol.iterator]() { yield 10; yield this.length; } }
  class Bytes extends Uint8Array { *[Symbol.iterator]() { yield 100; yield this.length; } }
  const lists = x => { let n = 0; for (const v of x) n += v; return n; }, bytes = x => { let n = 0; for (const v of x) n += v; return n; };
  for (let i = 0; i < 2; i++) {
    assert.strictEqual(lists([ one, 2, 3 ]), 6);
    assert.strictEqual(lists(List.of(one, 2, 3)), 13);
    assert.strictEqual(bytes(new Uint8Array([ one, 2, 3 ])), 6);
    assert.strictEqual(bytes(new Bytes([ one, 2, 3 ])), 103);
  }
}

// generators that go over one and are left early
{
  let left = '';
  const list = [ one, 2, 3 ];
  if (yes) list[Symbol.iterator] = function* () { try { yield 4; yield 5; yield 6; } finally { left += 'list '; } };
  function* doubled(x) { for (const v of x) { yield v; yield v * 2; } }
  function* noticed(x) { try { for (const v of x) { yield v; yield v * 2; } } finally { left += 'noticed '; } }
  let n = 0;
  for (const v of doubled(list)) { n += v; if (v === 5) break; }
  for (const v of doubled(plain)) { n += v; if (v === 2) break; }
  for (const v of noticed(list)) { n += v; if (v === 5) break; }
  for (const v of noticed(plain)) { n += v; if (v === 2) break; }
  assert.strictEqual(n + ' ' + left, '40 list list noticed noticed ');
}

// what an iterator changes
{
  const seen = { times: one - 1 }, list = [ one, 2, 3 ];
  if (yes) list[Symbol.iterator] = function* () { seen.times++; yield 5; };
  const bytes = () => { const a = seen.times, made = new Uint8Array(list); return seen.times - a + made.length; };
  const halves = () => { const a = seen.times, made = new Float64Array(list); return seen.times - a + made[0]; };
  assert.strictEqual(bytes() + halves(), 8);
}
console.log('ok');
