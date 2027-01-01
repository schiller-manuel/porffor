// array literals with spreads, and Array.from: everything there is to go over gets its room at once
function check(name, actual, expected) {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}
const text = v => typeof v === 'string' ? '"' + v + '"' : typeof v === 'bigint' ? v + 'n' : Object.is(v, -0) ? '-0' :
  Array.isArray(v) ? '[' + v.map(text).join(' ') + ']' : typeof v === 'object' && v !== null ? '{' + Object.keys(v) + '}' : String(v);
const eq = (name, actual, expected) => check(name, text(actual), expected);
const failure = f => { try { f(); } catch (e) { return e.name; } return 'nothing'; };
const three = Math.random() < 2 ? 3 : 0;

const mapOf = n => { const m = new Map(); for (let i = 0; i < n; i++) m.set('k' + i, i / 2); return m; };
const setOf = n => { const s = new Set(); for (let i = 0; i < n; i++) s.add(i * 10); return s; };
const listOf = n => { const l = []; for (let i = 0; i < n; i++) l.push(i + 0.5); return l; };
const bytesOf = n => { const b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = 253 + i; return b; };

// each kind, as a spread and with Array.from
{
  const m = mapOf(three), s = setOf(three), l = listOf(three), b = bytesOf(three), t = 'aé€𝒳'.slice(0, three + 2), n = 'xyz'.slice(3 - three);
  eq('map', [ [ ...m ], [ ...m.keys() ], [ ...m.values() ], [ ...m.entries() ] ], '[[["k0" 0] ["k1" 0.5] ["k2" 1]] ["k0" "k1" "k2"] [0 0.5 1] [["k0" 0] ["k1" 0.5] ["k2" 1]]]');
  eq('map, from', [ Array.from(m), Array.from(m.keys()), Array.from(m.values()), Array.from(m.entries()) ], text([ [ ...m ], [ ...m.keys() ], [ ...m.values() ], [ ...m.entries() ] ]));
  eq('set', [ [ ...s ], [ ...s.keys() ], [ ...s.values() ], [ ...s.entries() ] ], '[[0 10 20] [0 10 20] [0 10 20] [[0 0] [10 10] [20 20]]]');
  eq('set, from', [ Array.from(s), Array.from(s.keys()), Array.from(s.values()), Array.from(s.entries()) ], text([ [ ...s ], [ ...s.keys() ], [ ...s.values() ], [ ...s.entries() ] ]));
  eq('array', [ [ ...l ], [ ...l.keys() ], [ ...l.values() ], [ ...l.entries() ] ], '[[0.5 1.5 2.5] [0 1 2] [0.5 1.5 2.5] [[0 0.5] [1 1.5] [2 2.5]]]');
  eq('array, from', [ Array.from(l), Array.from(l.keys()), Array.from(l.values()), Array.from(l.entries()) ], text([ [ ...l ], [ ...l.keys() ], [ ...l.values() ], [ ...l.entries() ] ]));
  eq('typed array', [ [ ...b ], [ ...b.keys() ], [ ...b.values() ], [ ...b.entries() ] ], '[[253 254 255] [0 1 2] [253 254 255] [[0 253] [1 254] [2 255]]]');
  eq('typed array, from', [ Array.from(b), Array.from(b.keys()), Array.from(b.values()), Array.from(b.entries()) ], text([ [ ...b ], [ ...b.keys() ], [ ...b.values() ], [ ...b.entries() ] ]));
  eq('text', [ [ ...t ], Array.from(t), [ ...n ], Array.from(n), [ ...'' ], Array.from('') ], '[["a" "é" "€" "𝒳"] ["a" "é" "€" "𝒳"] ["x" "y" "z"] ["x" "y" "z"] [] []]');
  check('made of texts', [ ...t ][3].length + [ ...(n + t) ].join('') + [ ...(n + t) ].length, '2xyzaé€𝒳7');
  eq('a lone half', [ ...'😀'.slice(1), ...'x😀'.slice(0, 2) ].map(x => x.charCodeAt(0)), '[56832 120 55357]');
}

// around and between others
{
  const m = mapOf(three), s = setOf(three), l = listOf(three), b = bytesOf(three), x = three;
  eq('after', [ ...l, x, 'end' ], '[0.5 1.5 2.5 3 "end"]');
  eq('before', [ 'start', x, ...l ], '["start" 3 0.5 1.5 2.5]');
  eq('between', [ x, ...s, x + 1, ...b, x + 2, ...m.keys(), x + 3 ], '[3 0 10 20 4 253 254 255 5 "k0" "k1" "k2" 6]');
  eq('two', [ ...l, ...s ], '[0.5 1.5 2.5 0 10 20]');
  eq('nothing between', [ ...[], ...new Map(), ...'', ...new Uint8Array(0), ...[].entries() ], '[]');
  eq('itself twice', [ ...l, ...l ], '[0.5 1.5 2.5 0.5 1.5 2.5]');
  const inner = []; for (let i = 0; i <= three; i++) inner.push(i / 4);
  eq('numbers of an array that stays inside', [ [ ...inner.keys() ], [ ...l.keys() ], Array.from(inner.keys()) ], '[[0 1 2 3] [0 1 2] [0 1 2 3]]');
  const holes = [ , ...l, , x, , ];
  check('holes', holes.length + ' ' + [ 0, 1, 2, 3, 4, 5, 6 ].map(i => i in holes).join(), '7 false,true,true,true,false,true,false');
  const grown = [ ...l ];
  for (let i = 0; i < 40; i++) grown.push(i);
  grown[60] = 1;
  check('grows on', grown.length + ' ' + grown[3] + ' ' + grown[42] + ' ' + grown[50] + ' ' + l.length, '61 0 39 undefined 3');
  const empty = [ ...[] ], other = [ ...[] ];
  empty.push(x);
  empty.push('text');
  other[2] = x;
  eq('none at first', [ empty, other.length, [ ...[] ] ], '[[3 "text"] 3 []]');
}

// ints, other numbers, both zeros and what isn't a number
{
  const ints = n => { const r = []; for (let i = 0; i < n; i++) r.push(i * three); return r; };
  const sum = a => { let r = 0; for (let i = 0; i < a.length; i++) r += a[i]; return r; };
  const a = [ ...ints(10) ], b = [ ...ints(4), 0.5 ], c = [ ...ints(4), ...listOf(three) ], d = [ ...ints(3) ];
  d[1] = 1.25;
  eq('sums', [ sum(a), sum(b), sum(c), sum(d) ], '[135 18.5 22.5 7.25]');
  const zero = (three - 3) * -1, z = new Map([ [ 'a', zero ], [ 'b', three ] ]);
  check('zeros', [ ...[ zero, 1 ], ...new Set([ zero ]), ...z.values(), ...new Float64Array([ zero ]), zero ].map(x => 1 / x).join(), '-Infinity,1,Infinity,-Infinity,0.3333333333333333,-Infinity,-Infinity');
  eq('others', [ ...[ NaN, undefined, null, true, 2 ** 31, -(2 ** 31), 1e300 ], ...new Float32Array([ NaN, 0.5 ]), ...new BigInt64Array([ -5n ]), ...[ 5n, 2n ** 70n ] ],
    '[NaN undefined null true 2147483648 -2147483648 1e+300 NaN 0.5 -5n 5n 1180591620717411303424n]');
  const gaps = [ 1, , three ];
  const plain = [ ...gaps ];
  check('no holes', (1 in plain) + ' ' + (1 in Array.from(gaps)) + ' ' + plain[1], 'true true undefined');
}

// tables with gaps, large ones, and copies that stay on their own
{
  const m = mapOf(100), s = setOf(100);
  for (let i = 0; i < 100; i++) if (i % 7) m.delete('k' + i), s.delete(i * 10);
  eq('gaps', [ [ ...m.keys() ].length, [ ...m.values() ], Array.from(s), [ ...s, 1 ].length ], '[15 [0 3.5 7 10.5 14 17.5 21 24.5 28 31.5 35 38.5 42 45.5 49] [0 70 140 210 280 350 420 490 560 630 700 770 840 910 980] 16]');
  m.clear();
  s.clear();
  eq('cleared', [ [ ...m ], [ ...m.values() ], [ ...s ] ], '[[] [] []]');
  s.add('again');
  eq('added after', [ ...s ], '["again"]');
  const l = listOf(20000), copy = [ ...l ], twice = [ ...l, ...l ], keys = Array.from(l.keys()), pairs = Array.from(mapOf(3000));
  copy[0] = 7;
  copy.push(8);
  check('large', [ l.length, l[0], copy.length, copy[0], copy[19999], twice.length, twice[39999], keys[19999], pairs.length, pairs[2999][0] ].join(), '20000,0.5,20001,7,19999.5,40000,19999.5,19999,3000,k2999');
  check('large sum', Array.from(new Uint8Array(70000).fill(three)).reduce((a, b) => a + b, 0), 210000);
}

// objects, and arrays nobody knows the elements of
{
  class Point { constructor(x) { this.x = x; } double() { return this.x * 2; } }
  const points = [];
  for (let i = 0; i < 5; i++) points.push(new Point(i));
  const copy = [ ...points, new Point(9) ], from = Array.from(new Set(points));
  copy[0].x = 50;
  check('objects', copy.map(p => p.double()).join() + ' ' + from.map(p => p.double()).join(), '100,2,4,6,8,18 100,2,4,6,8');
  const maybe = [ ...points, undefined, null ];
  check('or none', maybe.map(p => p?.x).join(), '50,1,2,3,4,,');
  const parsed = JSON.parse('{"list":[1,"b",null,[2],{"c":3}],"none":[]}');
  const both = [ ...parsed.list, ...parsed.none, ...points ];
  check('parsed', JSON.stringify(both.slice(0, 5)) + both.length, '[1,"b",null,[2],{"c":3}]10');
  const out = [ ...parsed.list ];
  out.push('more');
  check('one more', out.length + ' ' + parsed.list.length, '6 5');
  check('from parsed', JSON.stringify(Array.from(parsed.list)), '[1,"b",null,[2],{"c":3}]');
  const nested = [ ...[ [ 1, 2 ], [ three ] ].map(x => [ ...x, x.length ]) ];
  eq('nested', nested, '[[1 2 2] [3 1]]');
}

// more than one kind in the same place, and nothing to go over
{
  const m = mapOf(three), s = setOf(three), l = listOf(three), b = bytesOf(three), t = 'text'.slice(3 - three);
  const pick = n => n === 0 ? m : n === 1 ? s : n === 2 ? l : n === 3 ? b : t;
  eq('any', [ 0, 1, 2, 3, 4 ].map(n => [ ...pick(n) ].length + [ 'x', ...pick(n), n ].length + Array.from(pick(n)).length), '[11 11 11 11 14]');
  const values = n => [ ...(n === 0 ? m : n === 1 ? s : n === 2 ? l : b).values() ], from = n => Array.from((n === 0 ? m : n === 1 ? s : n === 2 ? l : b).values());
  eq('values', [ 0, 1, 2, 3 ].map(n => values(n)), '[[0 0.5 1] [0 10 20] [0.5 1.5 2.5] [253 254 255]]');
  eq('values, from', [ 0, 1, 2, 3 ].map(n => from(n)), '[[0 0.5 1] [0 10 20] [0.5 1.5 2.5] [253 254 255]]');
  const none = n => n ? undefined : l;
  check('undefined', failure(() => [ ...none(1) ]) + failure(() => Array.from(none(1))) + failure(() => [ ...l, ...none(1) ]) + failure(() => none(1).values()), 'TypeErrorTypeErrorTypeErrorTypeError');
  check('and the other', [ ...none(0) ].length + Array.from(none(0)).length, 6);
  check('numbers', failure(() => [ ...three ]) + Array.from(three).length, 'TypeError0');
  check('objects', failure(() => [ ...{ length: 2 } ]) + Array.from({ length: 2, 0: 'a' }).join(), 'TypeErrora,');
  // what they start with is no length
  class Sized { constructor(size) { this.size = size; } }
  class Twice extends Sized { *[Symbol.iterator]() { yield this.size; yield this.size; } }
  const around = (n, x) => [ 0, ...(n ? x : l), 'e' ];
  check('instances', failure(() => around(1, new Sized(-three))) + around(0, new Sized(-three)).length, 'TypeError5');
  eq('own iterators', [ around(1, new Twice(-three)), around(0, new Twice(-three)) ], '[[0 -3 -3 "e"] [0 0.5 1.5 2.5 "e"]]');
}

// what runs in between: before, after and while they are taken
{
  const order = [], say = (x, v) => { order.push(x); return v; }, l = listOf(three);
  const r = [ say('a', 1), ...say('b', l), say('c', l.push(9)), ...say('d', l), ...(l.length = 1, l), say('e', 2) ];
  eq('order', order, '["a" "b" "c" "d" "e"]');
  eq('each when its turn comes', r, '[1 0.5 1.5 2.5 4 0.5 1.5 2.5 9 0.5 2]');
  const m = mapOf(three);
  eq('a map that grows', [ ...m.values(), m.set('new', 5).size, ...m.values() ], '[0 0.5 1 4 0 0.5 1 5]');
  check('thrown in between', failure(() => [ ...l, (() => { throw new RangeError(); })(), ...none ]), 'RangeError');
  const views = new Uint8Array(new ArrayBuffer(three, { maxByteLength: 8 }));
  eq('a view that grows', [ ...views, views.buffer.resize(5), ...views ], '[0 0 0 undefined 0 0 0 0 0]');
  const gone = new Int16Array(three);
  gone.buffer.transfer();
  check('one without its buffer', failure(() => [ ...gone ]) + failure(() => Array.from(gone)) + failure(() => Array.from(gone.values())), 'TypeErrorTypeErrorTypeError');
  const getters = [ 1, 2, 3, 4 ];
  Object.defineProperty(getters, 1, { get() { getters.length = 3; getters.push('late', 'later'); return 'got'; } });
  eq('a getter that changes the array', [ ...getters, 'end' ], '[1 "got" 3 "late" "later" "end"]');
}

// iterators that are under way, generators, and own ones
{
  const m = mapOf(three), it = m.values();
  it.next();
  eq('the rest', [ [ ...it ], [ ...it ], Array.from(it) ], '[[0.5 1] [] []]');
  function* some(n) { for (let i = 0; i < n; i++) yield i; }
  eq('generators', [ ...some(three), 'x', ...some(2), ...Array.from(some(three)) ], '[0 1 2 "x" 0 1 0 1 2]');
  let closed = 0;
  const own = { [Symbol.iterator]() { let i = 0; return { next: () => i < 2 ? { value: i++ } : { done: true }, return() { closed++; return {}; } }; } };
  eq('own', [ ...own, ...own ], '[0 1 0 1]');
  check('not closed', closed, 0);
  const bad = { [Symbol.iterator]: () => ({ next() { throw new SyntaxError(); }, return() { closed++; } }) };
  check('that throws', failure(() => [ ...mapOf(three).keys(), ...bad ]) + closed, 'SyntaxError0');
}

// Array.from with more or less, on other constructors, and replaced
{
  const s = setOf(three), m = mapOf(three);
  eq('mapped', [ Array.from(s, x => x + 1), Array.from(m.values(), (x, i) => x + i), Array.from('ab', function (x) { return this + x; }, 'c'), Array.from(s, undefined) ], '[[1 11 21] [0 1.5 3] ["ca" "cb"] [0 10 20]]');
  check('no function', failure(() => Array.from(s, three)), 'TypeError');
  class List extends Array { get last() { return this[this.length - 1]; } }
  const list = List.from(s);
  check('subclass', list instanceof List && list.last, 20);
  const { from } = Array;
  eq('alone', [ from(s), from.call(Array, s.values()), Object.keys(from.call(Object, s)) ], '[[0 10 20] [0 10 20] ["0" "1" "2" "length"]]');
  const mine = { from: x => x.size };
  check('another from', mine.from(s) + mine.from(m), 6);
  const either = n => (n ? mine : Array).from(m.keys());
  eq('one of two', [ either(0), either(1) ], '[["k0" "k1" "k2"] undefined]');
}

console.log('ok');
