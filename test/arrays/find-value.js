// includes, indexOf: every type of value, holes, start positions, arrays that change meanwhile
const same = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`);
};

const both = (arr, x, index, found, what, from) => {
  same(from === undefined ? arr.indexOf(x) : arr.indexOf(x, from), index, `indexOf ${what}`);
  same(from === undefined ? arr.includes(x) : arr.includes(x, from), found, `includes ${what}`);
};

// numbers at every position of arrays of every length up to 20
for (let n = 0; n <= 20; n++) {
  const arr = [];
  for (let i = 0; i < n; i++) arr.push(i * 1.5);
  for (let i = 0; i < n; i++) {
    both(arr, i * 1.5, i, true, `number ${i} of ${n}`);
    both(arr, i * 1.5, i, true, `number ${i} of ${n} from itself`, i);
    both(arr, i * 1.5, -1, false, `number ${i} of ${n} from behind`, i + 1);
  }
  both(arr, 0.25, -1, false, `missing number in ${n}`);
  both(arr, undefined, -1, false, `undefined in ${n}`);
}

const object = { a: 1 }, list = [ 1 ], fn = () => 1, symbol = Symbol('s');
const mixed = [ 0, -0, NaN, 'text', 'é', 'тест', '', true, false, null, undefined, object, list, fn, symbol, 10n, -5n, 2n ** 70n, Infinity, 'text' ];
both(mixed, 0, 0, true, 'zero');
both(mixed, -0, 0, true, 'negative zero');
both(mixed.slice(1), 0, 0, true, 'zero as negative zero');
both(mixed, NaN, -1, true, 'NaN');
both(mixed, 0 / 0, -1, true, 'NaN by division');
both(mixed, 'te' + 'xt'.slice(0), 3, true, 'text');
both(mixed, 'text', 19, true, 'text again', 4);
both(mixed, 'tex', -1, false, 'shorter text');
both(mixed, 'texd', -1, false, 'other text');
both(mixed, 'é', 4, true, 'latin text');
both(mixed, 'тест', 5, true, 'wide text');
both(mixed, 'тесь', -1, false, 'other wide text');
both(mixed, 'тtext'.slice(1), 3, true, 'text cut from wide text');
both(mixed, '', 6, true, 'empty text');
both(mixed, true, 7, true, 'true');
both(mixed, false, 8, true, 'false');
both(mixed, 1, -1, false, 'one against true');
both(mixed, null, 9, true, 'null');
both(mixed, undefined, 10, true, 'undefined');
same(mixed.indexOf(), 10, 'indexOf without a value');
same(mixed.includes(), true, 'includes without a value');
both(mixed, object, 11, true, 'object');
both(mixed, { a: 1 }, -1, false, 'equal object');
both(mixed, list, 12, true, 'array');
both(mixed, [ 1 ], -1, false, 'equal array');
both(mixed, fn, 13, true, 'function');
both(mixed, () => 1, -1, false, 'other function');
both(mixed, symbol, 14, true, 'symbol');
both(mixed, Symbol('s'), -1, false, 'other symbol');
both(mixed, 10n, 15, true, 'BigInt');
both(mixed, 10, -1, false, 'number against BigInt');
both(mixed, 0n - 5n, 16, true, 'negative BigInt');
both(mixed, 2n ** 69n * 2n, 17, true, 'large BigInt');
both(mixed, 2n ** 69n, -1, false, 'other large BigInt');
both(mixed, Infinity, 18, true, 'Infinity');
both(mixed, -Infinity, -1, false, '-Infinity');
both(mixed, new String('text'), -1, false, 'String object');

// start positions
const five = [ 1, 2, 3, 2, 1 ];
both(five, 2, 3, true, 'from 2', 2);
both(five, 2, 3, true, 'from -2', -2);
both(five, 2, 1, true, 'from -9', -9);
both(five, 2, -1, false, 'from 9', 9);
both(five, 2, -1, false, 'from 5', 5);
both(five, 2, 3, true, 'from 2.9', 2.9);
both(five, 2, 3, true, 'from text', '2');
both(five, 2, 1, true, 'from NaN', NaN);
both(five, 2, 1, true, 'from null', null);
both(five, 2, 1, true, 'from -Infinity', -Infinity);
both(five, 2, -1, false, 'from Infinity', Infinity);
both(five, 2, -1, false, 'from 2 ** 40', 2 ** 40);

// holes
const holes = [ 1, , 3 ];
both(holes, undefined, -1, true, 'undefined in a hole');
both(holes, undefined, -1, false, 'undefined behind the hole', 2);
both(holes, 3, 2, true, 'number behind a hole');
both(new Array(5), undefined, -1, true, 'undefined in an empty array');
both(new Array(5), 0, -1, false, 'zero in an empty array');
const long = [ 1, 2 ];
long.length = 1000;
both(long, undefined, -1, true, 'undefined in a longer array', 900);
both(long, 2, 1, true, 'number in a longer array');
both(long, 5, -1, false, 'missing number in a longer array');

// more properties, a value behind a hole
const tagged = [ 1, , 'x' ];
tagged.name = 'tagged';
both(tagged, 'x', 2, true, 'with a property');
both(tagged, undefined, -1, true, 'hole with a property');
const getter = [ 1, 2, 3 ];
Object.defineProperty(getter, 1, { get: () => 'got' });
both(getter, 'got', 1, true, 'getter');

// the start position's valueOf changes the array
const shrink = (n, from) => {
  const arr = [ 1, 2, 3, 4, 5, 6 ];
  return [ arr, { valueOf() { arr.length = n; return from; } } ];
};
let [ arr, from ] = shrink(3, 0);
same(arr.indexOf(5, from), -1, 'indexOf in an array cut short');
[ arr, from ] = shrink(3, 0);
same(arr.includes(5, from), false, 'includes in an array cut short');
[ arr, from ] = shrink(3, 0);
same(arr.includes(undefined, from), true, 'includes undefined in an array cut short');
[ arr, from ] = shrink(3, 4);
same(arr.includes(undefined, from), true, 'includes undefined past the end of an array cut short');
[ arr, from ] = shrink(0, 0);
same(arr.indexOf(1, from), -1, 'indexOf in an emptied array');
const grow = [ 1, 2 ];
same(grow.indexOf(3, { valueOf() { grow.push(3); return 0; } }), -1, 'indexOf in an array that grew');
same(grow.includes(4, { valueOf() { grow.push(4); return 0; } }), false, 'includes in an array that grew');

// other receivers
const like = { length: 3, 0: 'a', 2: 'c' };
same(Array.prototype.indexOf.call(like, 'c'), 2, 'indexOf in an object');
same(Array.prototype.includes.call(like, undefined), true, 'includes in an object');
same(Array.prototype.indexOf.call('hello', 'l'), 2, 'indexOf in a text');
same(Array.prototype.includes.call('hello', 'l'), true, 'includes in a text');
same(Array.prototype.indexOf.call(new Uint8Array([ 5, 6 ]), 6), 1, 'indexOf in a typed array');

// a value on the prototype shows through holes, so this comes last
Array.prototype[1] = 'below';
both([ 1, , 3 ], 'below', 1, true, 'value of the prototype');
both([ 1, , 3 ], undefined, -1, false, 'undefined with a value on the prototype');
delete Array.prototype[1];

console.log('ok');
