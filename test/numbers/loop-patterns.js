// Patterns in number loops: heads of for...of, declarations, parameters and callbacks. The expected lines are Node's.
const lines = [];
const print = (...values) => {
  lines.push(values.map(x => Object.is(x, -0) ? '-0' : typeof x === 'object' && x !== null && !Array.isArray(x) ? JSON.stringify(x) : String(x)).join(' '));
};

const people = [];
for (let i = 0; i < 50; i++) people.push({ name: 'n' + i, age: i * 7 % 60, pos: { x: i, y: i * 2.5 }, tags: [ i, i + 1 ] });
function ages(list) { let sum = 0; for (const { age } of list) sum += age; return sum; }
function nested(list) { let sum = 0; for (const { age, pos: { x, y } } of list) sum += age * x - y; return sum; }
function renamed(list) { let sum = 0; for (const { age: a, pos: p } of list) sum += a + p.x * p.y; return sum; }
function inBody(list) { let sum = 0; for (let i = 0; i < list.length; i++) { const { x, y } = list[i].pos; const { age } = list[i]; sum += x * age + y; } return sum; }
function pairs(list) { let a = 0, b = 0; for (const [ k, v ] of list) { a += k; b += v * k; } return a + ':' + b; }
function tags(list) { let a = 0; for (const { tags: [ t, u ] } of list) a += t * u; return a; }
function skip(list) { let a = 0; for (const [ , v ] of list) a += v; return a; }
function withVar(list) { var s = 0; for (var i = 0; i < list.length; i++) { var { age, pos } = list[i]; s += age + pos.x; } return s + ' ' + age + ' ' + JSON.stringify(pos); }
function sameVar(list) { var s = 0; for (var i = 0; i < list.length; i++) { var pos = list[i]; var { pos, age } = pos; s += pos.x + age; } return s; }
const area = ({ x, y }) => x * y, first = ([ a, b ]) => a - b;
function calls(list) { let s = 0; for (const p of list) s += area(p.pos) + first(p.tags); return s; }
function filtered(list) { return list.filter(({ age }) => age > 30).length + list.map(({ pos: { x } }) => x + 1).reduce((a, b) => a + b, 0); }
function oldest(list) { let best = null, most = -1; for (const { age, name } of list) if (age > most) { most = age; best = name; } return best + most; }
function writes(list) { let s = 0; for (let { age } of list) { age += 2; if (age > 20) age -= 20; s += age; } return s; }
class Grid { constructor() { this.w = 13; this.h = 11; this.data = []; for (let i = 0; i < 143; i++) this.data.push(i % 7); }
  sum() { let s = 0; for (let k = 0; k < 3; k++) { const { w, h, data } = this; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s += data[y * w + x]; } return s; } }
const list = people.map(p => [ p.age, p.pos.y ]);
for (let k = 0; k < 3; k++) print(ages(people), nested(people), renamed(people), inBody(people), pairs(list), tags(people), skip(list), withVar(people), sameVar(people), calls(people), filtered(people), oldest(people), writes(people), new Grid().sum());
// what isn't alike
const odd = [ { age: 1 }, { age: '2' }, { age: 3, b: 1 }, { get age() { return 4; } }, { }, Object.create({ age: 6 }) ];
print(ages(odd));
const oddPairs = [ [ 1, 2 ], [ 3 ], [ 4, 5, 6 ], 'xy', new Set([ 7, 8 ]), [ , 9 ], (function* () { yield 1; yield 2; })(), new Uint8Array([ 1, 2 ]), [ '😀', 1 ], '😀b' ];
print(pairs(oddPairs));
for (const bad of [ [ null ], [ undefined ], [ 1, null ], [ [ null ] ] ]) {
  try { print(ages(bad)); } catch (e) { print(e.name); }
  try { print(pairs(bad)); } catch (e) { print(e.name); }
  try { print(nested(bad)); } catch (e) { print(e.name); }
}
const many = []; for (let i = 0; i < 40; i++) many.push(i === 33 ? null : { age: i });
try { print(ages(many)); } catch (e) { print(e.name); }

{
  // parts nobody reads are still looked up, and still throw
  const rows = [];
  for (let i = 0; i < 30; i++) rows.push([ 'key' + i, i * 3, i % 2 === 0 ]);
  function values(list) { let s = 0; for (const [ k, v ] of list) s += v; return s; }
  function counted(list) { let s = 0; for (const [ k, v, on ] of list) if (on) s += v; return s; }
  function firsts(list) { let n = 0; for (const [ k ] of list) n++; return n; }
  function deep(list) { let s = 0; for (const { id, inner: { unread } } of list) s += id; return s; }
  function pick(list) { let s = 0; for (const { id, inner: { on, name } } of list) if (on) s += id; return s; }
  const items = [];
  for (let i = 0; i < 30; i++) items.push({ id: i, inner: { unread: 'u' + i, on: i % 3 === 0, name: 'x' } });
  for (let k = 0; k < 3; k++) print(values(rows), counted(rows), firsts(rows), deep(items), pick(items));
  const attempt = (f, list) => { try { return f(list); } catch (e) { return e.name; } };
  for (const bad of [ null, undefined, 5 ]) {
    const list = rows.slice(0, 9);
    list.push(bad);
    print(attempt(values, list), attempt(counted, list), attempt(firsts, list));
    const others = items.slice(0, 9);
    others.push({ id: 100, inner: bad });
    print(attempt(deep, others), attempt(pick, others));
  }

  // getters run once per part and in order, also those of parts nobody reads
  {
    const calls = [];
    const watched = i => ({ get id() { calls.push('id' + i); return i; }, get inner() { calls.push('inner' + i); return { get unread() { calls.push('unread' + i); return 0; } }; } });
    const mixed = items.slice(0, 6).concat([ watched(1), watched(2) ], items.slice(6, 8));
    print(deep(mixed), calls.join());
  }

  // patterns in callbacks
  function callbacks(list) {
    let sum = 0;
    list.forEach(({ id, inner: { on } }, i) => { if (on) sum += id * i; });
    const total = list.reduce((a, { id }) => a + id, 0);
    const found = list.findIndex(({ id, inner: { on } }) => on && id > 10);
    const some = list.some(({ id }) => id === 29), every = list.every(({ inner: { name } }) => name === 'x');
    return [ sum, total, found, some, every, list.map(({ id }) => id * 2).slice(-2), list.filter(({ inner: { on } }) => on).length ].join();
  }
  for (let k = 0; k < 2; k++) print(callbacks([ ...items ]));
  print(rows.map(([ k, v ]) => v).join(), [ ...rows ].reduce((a, [ , v, on ]) => on ? a + v : a - v, 0));

  // variables of patterns that change, and those that closures keep
  function changed(list) {
    let s = 0;
    for (let [ k, v ] of list) { while (v > 10) v -= 10; s += v; }
    for (let { id, inner } of list.map((x, i) => items[i])) { if (id % 2) inner = items[0].inner; if (inner.on) s += id; }
    return s;
  }
  print(changed(rows));
  function kept(list) { const all = []; for (const { id, inner: { on } } of list) if (on) all.push(() => id); return all.map(f => f()).join(); }
  print(kept(items));

  // what a pattern reads can change in the loop
  function moves(list) {
    let s = 0;
    for (let i = 0; i < list.length; i++) {
      const { id, inner } = list[i];
      list[i].id = id + 1;
      const { id: now } = list[i];
      s += now * id;
      if (inner.on) { const { on } = inner; inner.count = (inner.count ?? 0) + (on ? 1 : 0); }
    }
    return s;
  }
  print(moves(items), moves(items), items[3].inner.count, items[4].inner.count, items[5].id);

  // swapping, defaults, rest and computed keys
  function swaps(list) {
    const a = list.slice();
    for (let i = 0, j = a.length - 1; i < j; i++, j--) [ a[i], a[j] ] = [ a[j], a[i] ];
    let x = 0, y = 1;
    for (let i = 0; i < 20; i++) [ x, y ] = [ y, x + y ];
    return a.join() + ' ' + x + ' ' + y;
  }
  print(swaps([ 1, 2, 3, 4, 5, 6 ]));
  function others(list) {
    let s = 0;
    for (const { id = 7, missing = 2 } of list) s += id * missing;
    for (const [ a, ...rest ] of list.map(x => [ x.id, 1, 2 ])) s += a + rest.length;
    const key = 'id';
    for (const { [key]: v } of list) s += v;
    for (const { 'id': v } of list) s += v;
    for (const {} of list) s++;
    for (const [] of list.map(x => [])) s++;
    return s;
  }
  print(others(items));

  // rows that are no arrays, rows that are too short, holes
  const strange = [ [ 'a', 1, true ], 'xyz', [ 'b' ], [ , 4 ], new Map([ [ 1, 2 ], [ 3, 4 ] ]).keys(), new Set([ 'k', 8, 1 ]), Object.assign([ 'c', 5 ], { extra: 1 }) ];
  print(values(strange), counted(strange.filter(x => typeof x.next !== 'function')), firsts(strange));

  // straight code
  class Box {
    constructor(x, y, w, h) { this.at = { x, y }; this.size = { w, h }; }
    meets(other) {
      const { x, y } = this.at, { w, h } = this.size;
      const { at: { x: x2, y: y2 }, size: { w: w2, h: h2 } } = other;
      return x < x2 + w2 && x2 < x + w && y < y2 + h2 && y2 < y + h;
    }
    middle() { const { at: { x, y }, size } = this; const { w, h } = size; return (x + w / 2) * 1000 + y + h / 2; }
  }
  const boxes = [];
  for (let i = 0; i < 12; i++) boxes.push(new Box(i * 5 % 17, i * 3 % 11, 4 + i % 3, 5));
  let meets = 0, middles = 0;
  for (const a of boxes) for (const b of boxes) if (a.meets(b)) meets++;
  for (const b of boxes) middles += b.middle();
  print(meets, middles, attempt(b => boxes[0].meets(b), {}), attempt(b => boxes[0].meets(b), { at: { x: 1, y: 1 }, size: null }));
  const len = ([ x, y, z ]) => Math.sqrt(x * x + y * y + z * z), dot = ([ a, b, c ], [ x, y, z ]) => a * x + b * y + c * z;
  let lengths = 0;
  for (let i = 0; i < 20; i++) lengths += len([ i, i + 1, 2 ]) + dot([ i, 1, 2 ], [ 3, i, 5 ]);
  print(lengths.toFixed(6), len([ 1, 2 ]), len('345').toFixed(3), attempt(len, null));

  // patterns in the cases of a switch and in branches
  function cases(list) {
    let s = 0;
    for (const op of list) {
      switch (op.type) {
        case 'move': { const { x, y } = op.to; s += x - y; break; }
        case 'line': { const { from: [ a, b ], to: { x } } = op; s += a * b + x; break; }
        default: { const { type } = op; s += type.length; }
      }
    }
    return s;
  }
  const ops = [];
  for (let i = 0; i < 25; i++) ops.push(i % 3 === 0 ? { type: 'move', to: { x: i, y: 1 } } : i % 3 === 1 ? { type: 'line', from: [ i, 2 ], to: { x: 3 } } : { type: 'close' });
  print(cases(ops), cases(ops.concat({ type: 'stop' })), attempt(cases, ops.concat({ type: 'move', to: null })));
}

const expected = [
  '1435 33132.5 102497.5 39257.5 1435:90487.5 41650 3062.5 2660 43 {"x":49,"y":122.5} 2660 101012.5 1298 n1759 855 1269',
  '1435 33132.5 102497.5 39257.5 1435:90487.5 41650 3062.5 2660 43 {"x":49,"y":122.5} 2660 101012.5 1298 n1759 855 1269',
  '1435 33132.5 102497.5 39257.5 1435:90487.5 41650 3062.5 2660 43 {"x":49,"y":122.5} 2660 101012.5 1298 n1759 855 1269',
  '1234undefined6',
  '8x7undefined11😀😀:NaN',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'NaN',
  '0:NaN',
  'TypeError',
  'TypeError',
  '1305 630 30 435 135',
  '1305 630 30 435 135',
  '1305 630 30 435 135',
  'TypeError TypeError TypeError',
  'TypeError TypeError',
  'TypeError TypeError TypeError',
  'TypeError TypeError',
  'TypeError TypeError TypeError',
  '136 9',
  '31 id1,inner1,unread1,id2,inner2,unread2',
  '2565,435,12,true,true,56,58,10',
  '2565,435,12,true,true,56,58,10',
  '0,3,6,9,12,15,18,21,24,27,30,33,36,39,42,45,48,51,54,57,60,63,66,69,72,75,78,81,84,87 -45',
  '440',
  '0,3,6,9,12,15,18,21,24,27',
  '8990 9920 2 undefined 7',
  '6,5,4,3,2,1 6765 10946',
  '2595',
  '1yundefined4385 1y8 7',
  '56 122085 TypeError TypeError',
  '1248.804467 NaN 7.071 TypeError',
  '347 351 TypeError'
];
const failed = expected.flatMap((x, i) => lines[i] === x ? [] : [ `${lines[i]}, expected ${x}` ]);
if (failed.length > 0 || lines.length !== expected.length) throw new Error(`${lines.length} of ${expected.length} lines\n${failed.join('\n')}`);
console.log('ok');
