// a[i] = v writes numbers into slots an array already has inline, everything else goes the long way
const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};

// callers with changing types, so that nothing is known about a, i and v
const put = (a, i, v) => a[i] = v;
const add = (a, i, v) => a[i] += v;

const show = a => {
  let out = a.length + ':';
  for (const k of Object.keys(a)) out += ` ${k}=${Object.is(a[k], -0) ? '-0' : String(a[k])}`;
  return out;
};

for (const [ name, v ] of [
  [ 'integer', 7 ], [ 'fraction', 0.1 ], [ 'zero', 0 ], [ 'minus zero', -0 ], [ 'nan', NaN ], [ 'infinity', -Infinity ],
  [ 'smallest', 5e-324 ], [ 'undefined', undefined ], [ 'null', null ], [ 'true', true ], [ 'false', false ],
  [ 'string', 'ab' ], [ 'function', check ], [ 'object', { valueOf: () => 3 } ]
]) {
  const a = [ 1, 'x', 3 ];
  check(name + ' result', put(a, 1, v), v);
  check(name + ' stored', a[1], v);
  check(name + ' present', 1 in a, true);
  check(name + ' neighbours', `${a[0]} ${a[2]} ${a.length}`, '1 3 3');
}

// numbers with the bits of other values are nan
const bits = new BigUint64Array([ 0xfff8480000000005n, 0xffffffffffffffffn, 0x7ff0000000000001n ]);
const nans = new Float64Array(bits.buffer);
for (let i = 0; i < 3; i++) {
  const a = [ 1, 2 ];
  put(a, 0, nans[i]);
  check('nan bits type ' + i, typeof a[0], 'number');
  check('nan bits ' + i, a[0], NaN);
}

// at the end, past the end, past the capacity
const grown = [];
for (let i = 0; i < 40; i++) put(grown, i, i * i);
check('append', show(grown.slice(36)), '4: 0=1296 1=1369 2=1444 3=1521');
check('append length', grown.length, 40);
const gap = [ 1 ];
put(gap, 3, 4);
check('gap', show(gap), '4: 0=1 3=4');
put(gap, 1, 2);
check('hole', show(gap), '4: 0=1 1=2 3=4');
put(gap, 5000, 5);
check('far', show(gap), '5001: 0=1 1=2 3=4 5000=5');
const long = [ 1, 2 ];
long.length = 100000;
put(long, 99999, 3);
put(long, 50000, 4);
check('long', show(long), '100000: 0=1 1=2 50000=4 99999=3');
const cut = [ 1, 2, 3, 4 ];
cut.length = 1;
put(cut, 2, 9);
check('shortened', show(cut), '3: 0=1 2=9');

// keys that are not an index
const odd = [ 1, 2 ];
for (const k of [ -1, 0.5, NaN, Infinity, 4294967295, 1e21, '1', '01', 'k', true, null, -0 ]) put(odd, k, 5);
check('odd keys', show(odd), '2: 0=5 1=5 -1=5 0.5=5 NaN=5 Infinity=5 4294967295=5 1e+21=5 01=5 k=5 true=5 null=5');
put(odd, { toString: () => '1' }, 6);
check('object key', odd[1], 6);

// other receivers
const obj = {};
put(obj, 0, 1), put(obj, 1, -0);
check('object', `${obj[0]} ${Object.is(obj[1], -0)}`, '1 true');
const bytes = new Uint8Array(2);
put(bytes, 0, 257), put(bytes, 1, -1), put(bytes, 2, 5);
check('bytes', bytes.join(), '1,255');
const sub = new (class extends Array {})();
put(sub, 0, 4);
check('subclass', `${sub.length} ${sub[0]}`, '1 4');

// compound assignments and updates
const sum = [ 1, , -0, 'a', 0 ];
check('add', add(sum, 0, 2), 3);
check('add to a hole', add(sum, 1, 2), NaN);
check('add minus zero', add(sum, 2, -0), -0);
check('add to a string', add(sum, 3, 2), 'a2');
check('add to nothing', add(sum, 4, -0), 0);
check('add past the end', add(sum, 5, 1), NaN);
sum[0]++, sum[4]--, --sum[2];
check('sums', show(sum), '6: 0=4 1=NaN 2=-1 3=a2 4=-1 5=NaN');

// the right side changes the array the left side was read from
let shrinks = [ 1, 2, 3 ];
shrinks[2] = (shrinks.length = 0, 5);
check('shrinks', show(shrinks), '3: 2=5');
let moves = [ 1 ];
const first = moves;
moves[0] = (moves = [ 7 ], 5);
check('replaced', `${first[0]} ${moves[0]}`, '5 7');
let grows = [ 1 ];
grows[0] = (() => { for (let i = 0; i < 100; i++) grows.push(i); return 5; })();
check('grows', `${grows[0]} ${grows.length}`, '5 101');

// objects written over numbers and the other way round survive a collection
const mixed = [];
for (let i = 0; i < 1000; i++) put(mixed, i, i);
for (let round = 0; round < 50; round++) {
  for (let i = 0; i < 1000; i++) put(mixed, i, (i + round) % 3 ? { i } : i);
}
let total = 0;
for (let i = 0; i < 1000; i++) total += typeof mixed[i] === 'object' ? mixed[i].i : mixed[i];
check('mixed', total, 499500);
