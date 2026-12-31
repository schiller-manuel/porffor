// functions where every value is known to be a BigInt or not there at all, which they keep without a type
let failed = 0;
const check = (name, got, want) => {
  if (Object.is(got, want)) return;
  if (++failed < 20) console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};
const throws = (name, f, type) => {
  let got = 'nothing';
  try { got = String(f()); } catch (e) { got = e.constructor.name; }
  check(name, got, type);
};
const some = process.argv.length > 0;
// the ends of what needs no memory, of what a field keeps in place and of a digit
const ENDS = [ 0n, 1n, 2n ** 31n, 2n ** 41n - 1n, 2n ** 41n, 2n ** 53n, 2n ** 62n - 1n, 2n ** 62n, 2n ** 62n + 1n, 2n ** 63n, 2n ** 64n - 1n, 2n ** 64n, 2n ** 128n ];
const all = ENDS.flatMap(x => [ x, -x, x - 1n, 1n - x ]).map(x => some ? x : 0n);

// what is kept somewhere and comes back is the same, whatever it is kept in
class Box { constructor(x) { this.x = x; } get twice() { return this.x + this.x; } set half(x) { this.x = x / 2n; } }
let outer = 0n;
const inClosure = x => { let v = x; const add = y => v += y; add(1n); add(-1n); return v; };
const inGlobal = x => { outer = x; outer++; outer--; return outer; };
const inField = x => { const b = new Box(x); b.x++; b.x--; return b.x; };
const inList = x => { const l = [ x, x ]; l[1]++; --l[1]; l.push(l[1]); return l[2]; };
const inMap = x => new Map([ [ 'k', x ] ]).get('k');
const kept = x => { const o = { a: x, b: [ x ] }; const { a, b: [ b ] } = o; return a === b ? a : null; };
for (const [ name, f ] of Object.entries({ inClosure, inGlobal, inField, inList, inMap, kept })) for (const x of all) check(`${name} ${x}`, f(x), x);
for (const x of all) {
  const b = new Box(x);
  check(`getter ${x}`, b.twice, x * 2n);
  b.half = x * 2n;
  check(`setter ${x}`, b.x, x);
  check(`negated ${x}`, -(-x), x);
  check(`not ${x}`, ~~x, x);
  check(`text ${x}`, BigInt(`${x}`), x);
  check(`text of 16 ${x}`, x < 0n ? 0n : BigInt('0x' + x.toString(16)), x < 0n ? 0n : x);
  check(`valueOf ${x}`, x.valueOf(), x);
  check(`truth ${x}`, x ? 'yes' : 'no', x === 0n ? 'no' : 'yes');
  check(`! ${x}`, !x, x === 0n);
  check(`|| ${x}`, x || 7n, x === 0n ? 7n : x);
  check(`&& ${x}`, x && 7n, x === 0n ? 0n : 7n);
}

// steps give the value before or after
const steps = x => { const l = [ x++, x, ++x, x--, x, --x ]; return l.join(); };
check('steps', steps(2n ** 62n - 2n), [ 2n ** 62n - 2n, 2n ** 62n - 1n, 2n ** 62n, 2n ** 62n, 2n ** 62n - 1n, 2n ** 62n - 2n ].join());
check('steps below', steps(-(2n ** 62n) - 2n), [ -(2n ** 62n) - 2n, -(2n ** 62n) - 1n, -(2n ** 62n), -(2n ** 62n), -(2n ** 62n) - 1n, -(2n ** 62n) - 2n ].join());

// order of numbers with and without memory
const order = (a, b) => (a < b ? '<' : '') + (a > b ? '>' : '') + (a <= b ? '≤' : '') + (a >= b ? '≥' : '') + (a === b ? '=' : '') + (a !== b ? '≠' : '') + (a == b ? '~' : '') + (a != b ? '!' : '');
const sorted = [ ...new Set(all) ].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
sorted.forEach((a, i) => sorted.forEach((b, k) => check(`order of ${a} and ${b}`, order(a, b + 0n), i < k ? '<≤≠!' : i > k ? '>≥≠!' : '≤≥=~')));

// elements that aren't there
const total = (l, n) => { let s = 0n; for (let i = 0; i < n; i++) s += l[i]; return s; };
check('total', total([ 1n, 2n, 2n ** 70n ], 3), 2n ** 70n + 3n);
throws('one too many', () => total([ 1n, 2n ], 3), 'TypeError');
const most = (l, n) => { let m = l[0], c = 0; for (let i = 0; i < n; i++) { if (l[i] > m) m = l[i]; if (l[i] === l[i + 1]) c++; } return `${m} ${c}`; };
check('most', most([ 3n, 9n, 9n, 2n ** 64n ], 4), '18446744073709551616 1');
check('most, past the end', most([ 3n, 9n, 9n ], 6), '9 4');
const until = l => { let s = 0n, x, i = 0; while ((x = l[i++]) !== undefined) s += x; return s; };
check('until', until([ 5n, 6n, 2n ** 63n ]), 2n ** 63n + 11n);
const holes = l => { let s = ''; for (let i = 0; i < l.length; i++) s += `${l[i]} ${l[i] === undefined} ${typeof l[i]};`; return s; };
check('holes', holes([ 1n, , 2n ** 65n ]), '1 false bigint;undefined true undefined;36893488147419103232 false bigint;');
const counts = new Map();
const count = l => { for (const x of l) counts.set(x, (counts.get(x) ?? 0n) + 1n); };
count(all.concat(all, 1n, 1));
check('keys', counts.size, new Set(all.map(String)).size + 1);
check('1n', counts.get(1n), BigInt(all.filter(x => x === 1n).length) * 2n + 1n);
throws('1', () => counts.get(1), '1');
check('no 3n', counts.get(3n), undefined);
check('2 ** 128', counts.get(2n ** 100n * 2n ** 28n), 2n);
const reads = (m, l) => { let s = 0n; for (const x of l) s += m.get(x); return s; };
check('get', reads(counts, [ 1n, -(2n ** 128n), 2n ** 62n ]), counts.get(1n) + 6n);
throws('get what is missing', () => reads(counts, [ 1n, 3n ]), 'TypeError');

// parameters that are left out, results that aren't always there
const plus = (a, b = 2n ** 64n) => a + b;
check('default', plus(1n), 2n ** 64n + 1n);
check('given', plus(1n, 1n), 2n);
const find = (l, f) => { for (const x of l) if (f(x)) return x; };
check('found', find(all, x => x > 2n ** 100n), 2n ** 128n);
check('not found', find(all, x => x > 2n ** 128n), undefined);
throws('not found + 1n', () => find(all, x => x > 2n ** 128n) + 1n, 'TypeError');
const smallest = l => { let m = null; for (const x of l) if (m === null || x < m) m = x; return m; };
check('smallest', smallest(all), -(2n ** 128n));
check('smallest of nothing', smallest([]), null);

// to and from other types
const units = [ 0, -0, 1.5, 2 ** 31, 2 ** 53, -(2 ** 70), NaN, Infinity ];
const whole = x => { try { return String(BigInt(x)); } catch (e) { return e.constructor.name; } };
check('from numbers', units.map(whole).join(), '0,0,RangeError,2147483648,9007199254740992,-1180591620717411303424,RangeError,RangeError');
check('from booleans', BigInt(some) + BigInt(!some), 1n);
check('from texts', [ '', ' 12 ', '0x1F', '0b101', '-0', '1n', '1e3', '-0x1', '99999999999999999999' ].map(whole).join(), '0,12,31,5,0,SyntaxError,SyntaxError,SyntaxError,99999999999999999999');
check('from nothing', [ undefined, null, Symbol('x') ].map(whole).join(), 'TypeError,TypeError,TypeError');
check('to numbers', all.reduce((s, x) => s + Number(x), 0), all.reduce((s, x) => s + parseFloat(x.toString()), 0));
check('to text', 'a' + 2n ** 64n + 'b' + -5n, 'a18446744073709551616b-5');
const radix = (x, r) => x.toString(r);
throws('radix 1', () => radix(5n, 1), 'RangeError');
check('radix 36', radix(-(36n ** 20n), 36), '-1' + '0'.repeat(20));
check('radix 2', radix(2n ** 64n, 2), '1' + '0'.repeat(64));

// cut to some bits
const cuts = x => [ BigInt.asUintN(8, x), BigInt.asIntN(8, x), BigInt.asUintN(64, x), BigInt.asIntN(64, x), BigInt.asUintN(62, x), BigInt.asIntN(63, x), BigInt.asIntN(65, x), BigInt.asUintN(0, x), BigInt.asIntN(0, x), BigInt.asIntN(1, x) ];
const modulo = (x, m) => (x % m + m) % m;
const signed = (x, m) => { const r = modulo(x, m); return r * 2n >= m ? r - m : r; };
for (const x of all) check(`cuts of ${x}`, cuts(x).join(), [ modulo(x, 256n), signed(x, 256n), modulo(x, 2n ** 64n), signed(x, 2n ** 64n), modulo(x, 2n ** 62n), signed(x, 2n ** 63n), signed(x, 2n ** 65n), 0n, 0n, signed(x, 2n) ].join());
const cut = (n, x) => BigInt.asUintN(n, x);
throws('bits below 0', () => cut(-1, 1n), 'RangeError');
check('bits as a text', cut('3', 15n), 7n);

// mistakes, also when the values are only calculated for them
const mistakes = {
  'by zero': [ (a, b) => { a / b; }, 'RangeError' ], 'rest of zero': [ (a, b) => { a % b; }, 'RangeError' ], 'negative exponent': [ (a, b) => { b ** -a; }, 'RangeError' ],
  'mixed': [ (a, b) => a + 1 * Number(b), 'TypeError' ], 'mixed *': [ a => a * 2, 'TypeError' ], '+a': [ a => +a, 'TypeError' ], '>>>': [ (a, b) => a >>> b, 'TypeError' ],
  'Math': [ a => Math.max(a, 1), 'TypeError' ], 'new': [ a => new BigInt(a), 'TypeError' ], 'JSON': [ a => JSON.stringify({ a }), 'TypeError' ], 'too large': [ (a, b) => { 1n << (a << 40n); }, 'RangeError' ]
};
for (const name in mistakes) throws(name, () => mistakes[name][0](5n, 0n), mistakes[name][1]);
const log = [], told = (name, x) => { log.push(name); return x; };
throws('order', () => told('left', 1n) / told('right', 0n) + told('never', 1n), 'RangeError');
check('order of calls', log.join(), 'left,right');

// what was calculated before something is thrown stays
const survives = l => {
  let s = 1n, done = 0n;
  for (const x of l) try { s *= 2n ** 40n; s = s / x; done++; } catch { s += 5n; } finally { done += 100n; }
  return `${s} ${done}`;
};
check('survives', survives([ 3n, 0n, 2n ** 20n, 0n ]), `${((2n ** 40n / 3n * 2n ** 40n + 5n) * 2n ** 40n / 2n ** 20n) * 2n ** 40n + 5n} 402`);

// functions that stop on the way
function* powers(x, n) { let p = 1n; for (let i = 0; i < n; i++) { const got = yield p; p *= got ?? x; } return -p; }
const walk = powers(2n ** 40n, 4);
check('generator', [ walk.next(), walk.next(), walk.next(3n), walk.next(), walk.next() ].map(x => `${x.value} ${x.done}`).join(), `1 false,${2n ** 40n} false,${3n * 2n ** 40n} false,${3n * 2n ** 80n} false,${-3n * 2n ** 120n} true`);
const slowly = async (x, n) => { let s = x; for (let i = 0; i < n; i++) s = s * s + await BigInt(i); return s; };

// many kept by nothing but variables while others are made
const mill = n => { let a = 1n, b = 1n, c = 7n; const M = 2n ** 521n - 1n; for (let i = 0; i < n; i++) { const t = (a * 3n + b) % M; a = b; b = t; c = c << 1n ^ t & M >> 3n; if (c > M) c >>= 9n; } return (a ^ b ^ c) % 1000000007n; };
check('mill', mill(20000), 772411025n);

slowly(3n, 7).then(x => {
  check('async', x % 1000000007n, 110271634n);
  console.log(failed ? `${failed} failed` : 'ok');
});
