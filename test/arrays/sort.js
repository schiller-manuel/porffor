// sort and toSorted of arrays and typed arrays, with and without a function, against a plain insertion sort
const fail = (what, got, want) => {
  throw new Error(what + ': ' + got + ' instead of ' + want);
};
const show = x => {
  if (typeof x === 'string') return '"' + x + '"';
  if (Object.is(x, -0)) return '-0';
  if (typeof x === 'object' && x !== null) return '#' + x.id;
  return String(x);
};
const list = a => {
  let out = '';
  for (let i = 0; i < a.length; i++) out += (i in a ? show(a[i]) : 'hole') + ' ';
  return out;
};

// what sort has to do: undefined last, then holes, all else stable by cmp(later, earlier) < 0
const slow = (a, cmp, copy) => {
  const values = [];
  let undef = 0, holes = 0;
  for (let i = 0; i < a.length; i++) {
    if (!(i in a) && !copy) holes++;
    else if (a[i] === undefined) undef++;
    else {
      const v = a[i];
      let at = values.length;
      while (at > 0 && cmp(v, values[at - 1]) < 0) at--;
      values.splice(at, 0, v);
    }
  }
  while (undef--) values.push(undefined);
  values.length += holes;
  return values;
};
const byText = (x, y) => {
  const a = String(x), b = String(y);
  return a < b ? -1 : a > b ? 1 : 0;
};

const check = (what, a, fn, cmp = fn) => {
  const before = list(a);
  const copied = fn === undefined ? a.toSorted() : a.toSorted(fn);
  if (list(a) !== before) fail(what + ', toSorted changed its array', list(a), before);
  const wantCopy = list(slow(a, cmp ?? byText, true));
  if (list(copied) !== wantCopy) fail(what + ', toSorted', list(copied), wantCopy);

  const want = list(slow(a, cmp ?? byText, false));
  const same = fn === undefined ? a.sort() : a.sort(fn);
  if (same !== a) fail(what, 'another array', 'the same');
  if (list(a) !== want) fail(what, list(a), want);

  a.push(1);
  if (a[a.length - 1] !== 1) fail(what + ', push after it', a[a.length - 1], 1);
};

let seed = 7;
const random = n => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return Math.floor(seed / 2147483648 * n);
};
const make = (n, f) => {
  const a = [];
  for (let i = 0; i < n; i++) a.push(f(i));
  return a;
};
const hidden = f => (a, b) => f(a, b);
const up = (a, b) => a - b;
const down = (a, b) => b - a;
const sizes = [ 0, 1, 2, 3, 7, 8, 9, 10, 15, 16, 17, 24, 31, 33, 63, 64, 65, 100, 128, 129, 200 ];

for (const n of sizes) {
  const of = n + ' entries, ';
  const shapes = {
    'random numbers': () => random(1000) - 500,
    'fractions': () => (random(1000) - 500) / 7,
    'few numbers': () => random(4),
    'sorted numbers': i => i,
    'reversed numbers': i => n - i,
    'sorted, then one': i => i < n - 1 ? i * 2 : random(n * 2),
    'saw': i => i % 10
  };
  for (const name in shapes) {
    const f = shapes[name];
    check(of + name + ', up', make(n, f), up);
    check(of + name + ', down', make(n, f), down);
    check(of + name + ', up, called', make(n, f), hidden(up));
    check(of + name + ', down, called', make(n, f), hidden(down));
    check(of + name + ', as text', make(n, f));
  }

  const words = [ 'pear', 'apple', 'fig', 'äpfel', 'Zebra', '', 'a', 'aa', 'pear', 'a\0', 'a\0b', 'applepie', 'applepies', '10', '9' ];
  check(of + 'words', make(n, () => words[random(words.length)]));
  check(of + 'words, called', make(n, () => words[random(words.length)]), byText);
  check(of + 'common start', make(n, () => 'item-number-' + random(3000)));
  check(of + 'common start, long', make(n, () => 'a/very/long/path/' + 'x'.repeat(random(4)) + '/to/file' + random(50)));
  check(of + 'only the end differs', make(n, i => 'x'.repeat(random(20))));
  const wide = [ '\u4e2d', '\u4e2d\u6587', '\uffff', 'abc\u4e2d', 'abc', 'abcd', 'abcde\u4e2d', 'abcde', 'abcdef', '\ud83d\ude00', '\u00ff', '\u0100' ];
  check(of + 'two-byte text', make(n, () => wide[random(wide.length)]));
  const all = [ 1, 10, 9, -1, 0.5, 'b', 'true', true, false, null, 'null', NaN, Infinity, -Infinity, 'Infinity', 1e21, 1e-7, undefined, -0, 0 ];
  check(of + 'all kinds', make(n, () => all[random(all.length)]));
  const numeric = [ 1, '1', '10', 9, true, false, null, '', ' 7 ', -0, 0, '-3', undefined, '0x10' ];
  check(of + 'numbers of other kinds, up', make(n, () => numeric[random(numeric.length)]), up);
  check(of + 'numbers of other kinds, down', make(n, () => numeric[random(numeric.length)]), down);

  const holes = make(n, () => random(50));
  for (let i = 0; i < n; i += 3) delete holes[i];
  for (let i = 1; i < n; i += 5) holes[i] = undefined;
  check(of + 'holes, up', holes.slice(), up);
  check(of + 'holes, down', holes.slice(), down);
  check(of + 'holes, called', holes.slice(), hidden(up));
  check(of + 'holes, as text', holes.slice());

  // equal ones stay in their order
  const objects = make(n, i => ({ id: i, key: random(6), name: 'n' + random(5), toString() { return this.name; } }));
  check(of + 'objects by number', objects.slice(), (a, b) => a.key - b.key);
  check(of + 'objects by text', objects.slice(), (a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  check(of + 'objects, 1 or -1', objects.slice(), (a, b) => a.key > b.key ? 1 : -1);
  check(of + 'objects as text', objects.slice());
}

// the length is more than what is there
const long = [ 3, 1, 2 ];
long.length = 40;
check('long', long, up);
const longText = [ 'c', 'a', 'b' ];
longText.length = 40;
check('long, text', longText);

// text counts as the number it is as a whole
for (const [ a, want ] of [ [ [ '0x10', 1, 9, '0b11', '-2' ], '-2,1,0b11,9,0x10' ], [ [ '12a', 5 ], '12a,5' ], [ [ ' 7 ', '', 3 ], ',3, 7 ' ] ]) {
  const copied = a.toSorted(up).join(), got = a.sort(up).join();
  if (copied !== want || got !== want) fail('text as numbers', copied + ' and ' + got, want);
}

// functions that sort one way or the other in all the ways they can be written
const forms = [
  [ (a, b) => { return a - b; }, 1 ], [ function (a, b) { return a - b; }, 1 ], [ (x, y) => y - x, -1 ], [ function (first, second) { return second - first; }, -1 ],
  [ (a, b) => -(a - b), -1 ], [ (a, b, c) => a - b, 1 ], [ (a, b = 1) => a - b, 1 ], [ (a, ...b) => a - b[0], 1 ], [ up.bind(null), 1 ], [ { up(a, b) { return a - b; } }.up, 1 ]
];
for (let i = 0; i < forms.length; i++) {
  const got = [ 5, -1, 10, 2, 9, 1 ].sort(forms[i][0]).join();
  const want = forms[i][1] === 1 ? '-1,1,2,5,9,10' : '10,9,5,2,1,-1';
  if (got !== want) fail('form ' + i, got, want);
}
let b = 100;
const other = (a, c) => a - b;
if ([ 3, 200, 1 ].sort(other).length !== 3) fail('other', '', '');
const never = async (a, b) => a - b;
if ([ 3, 2, 1 ].sort(never).join() !== '3,2,1') fail('a promise is not a number', '', '');

// results that aren't numbers
const results = [
  [ (a, b) => String(a - b), '1,2,3' ], [ (a, b) => ({ valueOf: () => a - b }), '1,2,3' ], [ (a, b) => a > b, '3,1,2' ],
  [ (a, b) => null, '3,1,2' ], [ (a, b) => undefined, '3,1,2' ], [ (a, b) => NaN, '3,1,2' ], [ () => {}, '3,1,2' ]
];
for (let i = 0; i < results.length; i++) {
  const got = [ 3, 1, 2 ].sort(results[i][0]).join();
  if (got !== results[i][1]) fail('result ' + i, got, results[i][1]);
}
const throws = (what, f, type) => {
  try {
    f();
  } catch (e) {
    if (e instanceof type) return;
    fail(what, e, type.name);
  }
  fail(what, 'nothing', type.name);
};
throws('BigInt result', () => [ 1, 2 ].sort(() => 1n), TypeError);
throws('symbol result', () => [ 1, 2 ].sort(() => Symbol()), TypeError);
throws('BigInts with a - b', () => [ 1n, 2n ].sort(up), TypeError);
throws('no function', () => [ 1, 2 ].sort(null), TypeError);
throws('no function, toSorted', () => [ 1, 2 ].toSorted({}), TypeError);
throws('symbols as text', () => [ Symbol('a'), Symbol('b') ].sort(), TypeError);

// a function that throws leaves the array as it was
const untouched = make(50, i => (i * 7) % 50);
const wanted = untouched.join();
let calls = 0;
throws('thrown', () => untouched.sort((a, b) => {
  if (++calls === 60) throw new RangeError('enough');
  return a - b;
}), RangeError);
if (untouched.join() !== wanted) fail('after a throw', untouched.join(), wanted);

// one that changes the array while it is sorted
const grown = make(20, i => (i * 7) % 20);
grown.sort((a, b) => { if (grown.length < 40) grown.push(99); return a - b; });
if (grown.slice(0, 20).join() !== make(20, i => i).join() || grown.length < 21 || grown[20] !== 99) fail('grown', grown.join(), '');
const shrunk = make(20, i => (i * 7) % 20);
shrunk.sort((a, b) => { shrunk.length = 2; return a - b; });
if (shrunk.join() !== make(20, i => i).join()) fail('shrunk', shrunk.join(), '');
const fixed = [ 3, 1, 2 ];
Object.defineProperty(fixed, 1, { value: 1, writable: false });
throws('an entry that cannot be written', () => fixed.sort(), TypeError);

// other things than plain arrays
const like = { length: 5, 0: 'c', 1: 'a', 3: 'b', 4: undefined };
Array.prototype.sort.call(like);
if (like[0] !== 'a' || like[1] !== 'b' || like[2] !== 'c' || !(3 in like) || like[3] !== undefined || 4 in like) fail('array-like', JSON.stringify(like), '');
if (Array.prototype.toSorted.call({ length: 3, 0: 3, 2: 1 }, up).join() !== '1,3,') fail('array-like, toSorted', '', '');
const named = [ 3, 1, 2 ];
named.label = 'x';
if (named.sort().join() !== '1,2,3' || named.label !== 'x') fail('with a property', named.join(), '1,2,3');
if (named.sort(down).join() !== '3,2,1') fail('with a property, down', named.join(), '3,2,1');
class List extends Array {}
const own = List.from([ 3, 1, 2 ]);
if (own.sort(up).join() !== '1,2,3' || !(own instanceof List) || own.toSorted() instanceof List) fail('subclass', own.join(), '1,2,3');

// typed arrays
const kinds = [ Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array ];
for (const Kind of kinds) for (const n of sizes) {
  const from = new Kind(make(n, () => (random(100000) - 50000) / 4));
  const what = Kind.name + ' of ' + n;
  for (const [ how, fn ] of [ [ 'up', undefined ], [ 'a - b', up ], [ 'b - a', down ], [ 'called', hidden(up) ] ]) {
    const want = list(slow(Array.from(from), fn ?? up, false));
    const copied = from.toSorted(fn);
    if (list(copied) !== want || copied.constructor !== Kind) fail(what + ', toSorted, ' + how, list(copied), want);
    const got = from.slice();
    if (got.sort(fn) !== got || list(got) !== want) fail(what + ', ' + how, list(got), want);
  }
}
for (const Kind of [ Float32Array, Float64Array ]) {
  const special = new Kind([ NaN, 1, -0, 0, -Infinity, NaN, -1, Infinity, 0, -0, 2 ]);
  const want = '-Infinity -1 -0 -0 0 0 1 2 Infinity NaN NaN ';
  if (list(special.toSorted()) !== want) fail(Kind.name + ' with NaN and -0', list(special.toSorted()), want);
  const zeros = list(new Kind([ 0, -0, 1, -0, 0, -1 ]).sort(up));
  if (zeros !== '-1 0 -0 -0 0 1 ') fail(Kind.name + ', -0 is equal to 0', zeros, '');
}
if (new BigInt64Array([ 5n, -1n, 9223372036854775807n, -9223372036854775808n, 0n ]).sort().join() !== '-9223372036854775808,-1,0,5,9223372036854775807') fail('BigInt64Array', '', '');
if (new BigUint64Array([ 5n, 18446744073709551615n, 0n, 9223372036854775808n ]).sort().join() !== '0,5,9223372036854775808,18446744073709551615') fail('BigUint64Array', '', '');
if (new BigInt64Array([ 5n, -1n, 3n ]).sort((a, b) => a < b ? 1 : -1).join() !== '5,3,-1') fail('BigInt64Array, called', '', '');
throws('BigInt64Array with a - b', () => new BigInt64Array([ 5n, -1n ]).sort(up), TypeError);
const part = new Int32Array([ 9, 5, 3, 1, 7, 0 ]);
part.subarray(1, 5).sort();
if (part.join() !== '9,1,3,5,7,0') fail('subarray', part.join(), '9,1,3,5,7,0');

// values made while sorting, and references that move between the parts of an old array
const old = make(3000, i => 'key' + (i * 7919) % 3000);
for (let round = 0; round < 5; round++) {
  for (let i = 0; i < 3000; i += 17) old[i] = 'key' + ((i * 7919) % 3000) + '-' + round;
  old.sort();
  let garbage = '';
  for (let i = 0; i < 3000; i++) garbage = ('g' + i).slice(0, 3);
  for (let i = 1; i < 3000; i++) if (!(old[i - 1] <= old[i])) fail('old array, round ' + round, old[i - 1] + ' before ' + old[i], '');
}
const boxes = make(300, i => ({ id: i, key: 'k' + (i * 77) % 300 }));
boxes.sort((a, b) => { const x = a.key + '!', y = b.key + '!'; return x < y ? -1 : x > y ? 1 : 0; });
for (let i = 1; i < 300; i++) if (!(boxes[i - 1].key + '!' < boxes[i].key + '!')) fail('boxes', boxes[i - 1].key, boxes[i].key);

// a class is called like any other function, although its body looks like an order
class Order { constructor(a, b) { return a - b; } }
for (const [ name, sort ] of [ [ 'sort', () => [ 1, 2, 3 ].sort(Order) ], [ 'toSorted', () => [ 1, 2, 3 ].toSorted(Order) ], [ 'typed sort', () => new Int32Array([ 1, 2, 3 ]).sort(Order) ],
  [ 'typed toSorted', () => new Float64Array([ 1, 2, 3 ]).toSorted(Order) ] ]) {
  let error = 'none';
  try { sort(); } catch (e) { error = e.name; }
  if (error !== 'TypeError') fail('class as order, ' + name, error, 'TypeError');
}

console.log('ok');
