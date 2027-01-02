// BigInts from and to numbers, text and typed arrays, with other types in the same operation
let failed = 0;
const check = (name, got, want) => {
  if (got === want || (got !== got && want !== want)) return;
  if (++failed < 20) console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};
const kind = f => {
  try { const x = f(); return typeof x === 'bigint' ? x + 'n' : typeof x === 'string' ? JSON.stringify(x) : String(x); } catch (e) { return e.constructor.name; }
};
const list = (name, values, want) => {
  const got = values.map(kind).join(' ');
  check(name, got, want);
};

// numbers
const any = x => BigInt(x);
const num = x => Number(x);
for (let e = 0; e < 1024; e++) {
  const x = 2 ** e, b = 1n << BigInt(e);
  check('BigInt(2 ** ' + e + ')', any(x), b);
  check('Number(1n << ' + e + 'n)', num(b), x);
  check('negative', num(-b), -x);
  check('negative', any(-x), -b);
  // halfway between two numbers: to the even one, a bit above it: up
  if (e >= 53) {
    const step = 1n << BigInt(e - 52), half = step >> 1n;
    check('tie down ' + e, Number(b + half), x);
    check('tie up ' + e, Number(b + step + half), x + 2 * 2 ** (e - 52));
    if (half > 1n) check('above the tie ' + e, Number(b + half + 1n), x + 2 ** (e - 52));
    check('below the tie ' + e, Number(b + half - 1n), x);
  }
}
list('from numbers', [ () => any(0), () => any(-0), () => any(1.5), () => any(NaN), () => any(Infinity), () => any(-Infinity), () => any(5e-324), () => any(-1), () => any(2 ** 53), () => any(1.7976931348623157e308) % 1000007n, () => any(-(2 ** 31)), () => any(4294967295), () => any(4294967296), () => any(2 ** 51), () => any(2 ** 51 - 1) ],
  '0n 0n RangeError RangeError RangeError RangeError RangeError -1n 9007199254740992n 623702n -2147483648n 4294967295n 4294967296n 2251799813685248n 2251799813685247n');
list('to numbers', [ () => num((1n << 1024n) - 1n), () => num(1n << 1024n), () => num(-(1n << 5000n)), () => num((1n << 1024n) - (1n << 970n)), () => num((1n << 1024n) - (1n << 970n) - 1n), () => +new Date(0) + num(5n), () => Object.is(num(0n), 0), () => Object.is(num(-0n), 0), () => parseInt('12n'), () => parseFloat(12345678901234567890n), () => isNaN(num(5n)), () => Math.max(1, num(7n)) ],
  'Infinity Infinity -Infinity Infinity 1.7976931348623157e+308 5 true true 12 12345678901234567000 false 7');

// text
list('from text', [ '', '  ', ' 12 ', '\n\t12\u00a0', '+5', '-5', '-0', '007', '0x1F', '0X1f', '0b101', '0o17', '0B2', '0o8', '0x', '-0x10', '+0b1', '-', '+', '1 2', '1n', '1.0', '1e3', 'abc', '\u0661', '\ufeff7', '12\u2028', '4294967296', '-4294967296', '18446744073709551616', '9'.repeat(40), '0x' + 'f'.repeat(33), '0'.repeat(50) + '9' ].map(x => () => any(x)),
  '0n 0n 12n 12n 5n -5n 0n 7n 31n 31n 5n 15n SyntaxError SyntaxError SyntaxError SyntaxError SyntaxError SyntaxError SyntaxError SyntaxError SyntaxError SyntaxError SyntaxError SyntaxError SyntaxError 7n 12n 4294967296n -4294967296n 18446744073709551616n 9999999999999999999999999999999999999999n 5444517870735015415413993718908291383295n 9n');
let digits = '';
for (let i = 0; i < 700; i++) digits += (i * 7 + 3) % 10;
for (const n of [ 1, 8, 9, 10, 11, 18, 19, 20, 21, 27, 28, 37, 38, 39, 57, 58, 100, 300, 700 ]) {
  const text = digits.slice(0, n);
  check(n + ' digits', String(any(text)), text);
  check(n + ' digits, negative', `${any('-' + text)}`, '-' + text);
  for (const radix of [ 2, 3, 7, 8, 10, 16, 31, 32, 36 ]) {
    // back by hand
    const out = any(text).toString(radix);
    let back = 0n;
    for (let i = 0; i < out.length; i++) back = back * BigInt(radix) + BigInt(parseInt(out[i], 36));
    check(`${n} digits in base ${radix}`, back, any(text));
  }
}
list('radix', [ () => (255n).toString(16), () => (-255n).toString(2), () => (0n).toString(36), () => (35n).toString(36), () => (1n << 64n).toString(16), () => ((1n << 128n) - 1n).toString(32), () => (5n).toString(undefined), () => (5n).toString(1), () => (5n).toString(37), () => (5n).toString('2'), () => (1234567n).toLocaleString('en-US'), () => (5n).valueOf(), () => Object(5n).valueOf() === 5n, () => Object(5n) + 1n, () => JSON.stringify({ a: 1n }) ],
  '"ff" "-11111111" "0" "z" "10000000000000000" "7vvvvvvvvvvvvvvvvvvvvvvvvv" "5" RangeError RangeError "101" "1,234,567" 5n true 6n TypeError');

// other types
const log = [];
const object = (name, value) => ({ valueOf() { log.push(name); return value; }, toString() { log.push(name + ' text'); return '9'; } });
const symbol = Symbol('s');
list('BigInt()', [ () => any(true), () => any(false), () => any(undefined), () => any(null), () => any(symbol), () => any({}), () => any([ 12 ]), () => any([]), () => any(object('a', 3)), () => any(object('b', 3n)), () => any(object('c', '0x10')), () => any(object('d', 1.5)), () => any({ [Symbol.toPrimitive]: hint => hint === 'number' ? 1 : 2 }), () => any(Object(7n)), () => new BigInt(1) ],
  '1n 0n TypeError TypeError TypeError SyntaxError 12n 0n 3n 3n 16n RangeError 1n 7n TypeError');
check('calls', log.splice(0).join(), 'a,b,c,d');
const add = (a, b) => a + b, sub = (a, b) => a - b, mul = (a, b) => a * b, and = (a, b) => a & b, pow = (a, b) => a ** b, shr = (a, b) => a >> b, shru = (a, b) => a >>> b;
for (const f of [ add, sub, mul, and, pow, shr, shru ]) f(3, 2);
for (const [ name, values, want ] of [
  [ '1n and 1', [ 1n, 1 ], 'TypeError TypeError TypeError TypeError TypeError TypeError TypeError' ],
  [ '1 and 1n', [ 1, 1n ], 'TypeError TypeError TypeError TypeError TypeError TypeError TypeError' ],
  [ '1n and text', [ 1n, '2' ], '"12" TypeError TypeError TypeError TypeError TypeError TypeError' ],
  [ 'text and 1n', [ '2', 1n ], '"21" TypeError TypeError TypeError TypeError TypeError TypeError' ],
  [ 'wide text and a large one', [ '\u0142', 1n << 64n ], '"\u014218446744073709551616" TypeError TypeError TypeError TypeError TypeError TypeError' ],
  [ '1n and undefined', [ 1n, undefined ], 'TypeError TypeError TypeError TypeError TypeError TypeError TypeError' ],
  [ '1n and null', [ 1n, null ], 'TypeError TypeError TypeError TypeError TypeError TypeError TypeError' ],
  [ '1n and true', [ 1n, true ], 'TypeError TypeError TypeError TypeError TypeError TypeError TypeError' ],
  [ '1n and a symbol', [ 1n, symbol ], 'TypeError TypeError TypeError TypeError TypeError TypeError TypeError' ],
  [ '5n and an object', [ 5n, object('x', 3n) ], '8n 2n 15n 1n 125n 0n TypeError' ],
  [ 'an object and 5n', [ object('x', 3n), 5n ], '8n -2n 15n 1n 243n 0n TypeError' ],
  [ '5n and Object(3n)', [ 5n, Object(3n) ], '8n 2n 15n 1n 125n 0n TypeError' ],
  [ '1n and an array', [ 1n, [ 2 ] ], '"12" TypeError TypeError TypeError TypeError TypeError TypeError' ]
]) {
  list(name, [ add, sub, mul, and, pow, shr, shru ].map(f => () => f(values[0], values[1])), want);
  // the first one known to be a BigInt, then the second one
  if (typeof values[0] === 'bigint') list(name + ', left known', [ b => BigInt(values[0]) + b, b => BigInt(values[0]) - b, b => BigInt(values[0]) * b, b => BigInt(values[0]) & b, b => BigInt(values[0]) ** b, b => BigInt(values[0]) >> b, b => BigInt(values[0]) >>> b ].map(f => () => f(values[1])), want);
  if (typeof values[1] === 'bigint') list(name + ', right known', [ a => a + BigInt(values[1]), a => a - BigInt(values[1]), a => a * BigInt(values[1]), a => a & BigInt(values[1]), a => a ** BigInt(values[1]), a => a >> BigInt(values[1]), a => a >>> BigInt(values[1]) ].map(f => () => f(values[0])), want);
}
log.length = 0;
// an object is asked without a hint for +, as a number for the rest
const hints = { [Symbol.toPrimitive]: hint => { log.push(hint); return 2n; } };
list('hints', [ () => 1n + hints, () => hints + 1n, () => 1n - hints, () => hints * 1n, () => hints & 3n, () => 1n < hints, () => hints == 2n, () => `${hints}`, () => BigInt(hints), () => -hints, () => BigInt.asUintN(8, hints) ], '3n 3n -1n 2n 2n true true "2" 2n -2n 2n');
check('hints asked', log.splice(0).join(), 'default,default,number,number,number,number,default,string,number,number,number');
const date = new Date(0);
check('1n + date', 1n + date, '1' + date);
check('date + 1n', date + 1n, date + '1');
list('1n - date', [ () => 1n - date ], 'TypeError');
// both sides are converted before their types are compared, left first
list('order', [ () => object('l', 1) - object('r', 1n), () => object('l', 1n) * object('r', symbol), () => { let x = object('l', 1n); x -= object('r', 4n); return x; } ], 'TypeError TypeError -3n');
check('order of calls', log.splice(0).join(), 'l,r,l,r,l,r');

// comparisons with other types
const eq = (a, b) => a == b, less = (a, b) => a < b, lessEq = (a, b) => a <= b, more = (a, b) => a > b, moreEq = (a, b) => a >= b, same = (a, b) => a === b;
for (const f of [ eq, less, lessEq, more, moreEq, same ]) f(1, 2);
const compare = (a, b) => [ eq, less, lessEq, more, moreEq, same, (a, b) => b == a, (a, b) => b > a ].map(f => +f(a, b)).join('');
const known = (a, b) => [ +(BigInt(a) == b), +(BigInt(a) < b), +(BigInt(a) <= b), +(BigInt(a) > b), +(BigInt(a) >= b), +(BigInt(a) === b), +(b == BigInt(a)), +(b > BigInt(a)) ].join('');
const LESS = '01100001', EQUAL = '10101010', MORE = '00011000', NONE = '00000000';
const P53 = 2n ** 53n, P64 = 2n ** 64n;
for (const [ a, b, want ] of [
  [ 1n, 1, EQUAL ], [ 1n, 1.5, LESS ], [ 2n, 1.5, MORE ], [ -1n, -1.5, MORE ], [ -2n, -1.5, LESS ], [ 0n, -0, EQUAL ], [ 0n, 5e-324, LESS ], [ 0n, -5e-324, MORE ], [ 1n, NaN, NONE ],
  [ P64, Infinity, LESS ], [ -P64, -Infinity, MORE ], [ P53, 2 ** 53, EQUAL ], [ P53 + 1n, 2 ** 53, MORE ], [ P53 - 1n, 2 ** 53, LESS ], [ P64, 2 ** 64, EQUAL ], [ P64 - 1n, 2 ** 64, LESS ], [ P64 + 1n, 2 ** 64, MORE ],
  [ -P64 - 1n, -(2 ** 64), LESS ], [ 2n ** 1024n, 1.7976931348623157e308, MORE ], [ 2n ** 1024n, Infinity, LESS ], [ 1n, '1', EQUAL ], [ 1n, '2', LESS ], [ 10n, '9', MORE ], [ 1n, 'x', NONE ], [ 1n, '1.5', NONE ], [ 0n, '', EQUAL ],
  [ P64, '18446744073709551616', EQUAL ], [ P64, '18446744073709551617', LESS ], [ 1n, true, EQUAL ], [ 0n, true, LESS ], [ 0n, false, EQUAL ], [ 0n, null, '00101000' ], [ 1n, undefined, NONE ], [ 5n, { valueOf: () => 5 }, EQUAL ], [ 5n, { valueOf: () => 6n }, LESS ], [ 5n, [ 4 ], MORE ],
  [ 4294967295n, 4294967295, EQUAL ], [ 4294967296n, 4294967296, EQUAL ], [ -4294967296n, -4294967296, EQUAL ], [ -1n, -1, EQUAL ], [ 1n, 'abc'.length, LESS ]
]) {
  const strict = want === EQUAL ? '10101010' : want;
  check(`${a} and ${String(b)}`, compare(a, b), strict);
  check(`BigInt(${a}) and ${String(b)}`, known(a, b), strict);
}
for (const x of [ 0n, 1n, -1n, P64, -P64 ]) {
  check('truth of ' + x, [ !x, !BigInt(x), x ? 1 : 0, BigInt(x) ? 1 : 0, BigInt(x) && 5, BigInt(x) || 5, Boolean(BigInt(x)) ].join(), x === 0n ? 'true,true,0,0,0,5,false' : `false,false,1,1,5,${x},true`);
  check('typeof ' + x, typeof x + typeof BigInt(x), 'bigintbigint');
  check('Object.is ' + x, Object.is(x, BigInt(String(x))), true);
}

// in collections and arrays
const values = [ 0n, 1n, -1n, 4294967295n, 4294967296n, P64, -P64, P64 * P64, 1, '1', -1, 0 ];
const map = new Map(), set = new Set();
values.forEach((x, i) => { map.set(x, i); set.add(x); });
check('size', map.size + set.size, 24);
values.forEach((x, i) => {
  const copy = typeof x === 'bigint' ? BigInt(String(x)) : x;
  check('map.get ' + String(x), map.get(copy), i);
  check('set.has ' + String(x), set.has(copy), true);
  check('indexOf ' + String(x), values.indexOf(copy), i);
  check('includes ' + String(x), values.includes(copy), true);
  check('set.delete ' + String(x), set.delete(copy), true);
});
check('empty', set.size, 0);
check('not there', map.has(2n) || map.has(-P64 * P64) || values.includes(2n), false);
const sorted = [ 5n, -3n, P64, 2, 4294967296n, -P64, 3.5, 0n ].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
check('sorted', sorted.join(), `${-P64},-3,0,2,3.5,5,4294967296,${P64}`);
check('switch', [ 1n, 2n, P64, 1, 3n ].map(x => { switch (x) { case 1n: return 'a'; case 2n: return 'b'; case 18446744073709551616n: return 'c'; default: return 'd'; } }).join(''), 'abcdd');
const keys = { 1n: 'a', [2n ** 64n]: 'b' };
check('keys', Object.keys(keys).join() + keys[1] + keys['18446744073709551616'] + keys[P64], '1,18446744073709551616abb');

// typed arrays
const signed = new BigInt64Array(4), unsigned = new BigUint64Array(signed.buffer);
const bits = [ 0n, 1n, -1n, 2n ** 63n, 2n ** 63n - 1n, -(2n ** 63n), 2n ** 64n - 1n, 2n ** 64n, 2n ** 64n + 5n, -(2n ** 64n) - 5n, 2n ** 128n + 7n, 4294967296n, -4294967296n, -4294967295n ];
const wrap = x => ((x % 2n ** 64n) + 2n ** 64n) % 2n ** 64n;
for (const x of bits) {
  signed[1] = x;
  unsigned[2] = x;
  const u = wrap(x), s = u >= 2n ** 63n ? u - 2n ** 64n : u;
  check('u64 of ' + x, unsigned[1], u);
  check('i64 of ' + x, signed[2], s);
  check('asUintN(64) ' + x, BigInt.asUintN(64, x), u);
  check('asIntN(64) ' + x, BigInt.asIntN(64, x), s);
  const view = new DataView(signed.buffer);
  view.setBigInt64(0, x);
  check('DataView ' + x, view.getBigUint64(0), u);
  check('DataView, signed ' + x, view.getBigInt64(0), s);
}
signed[0] = 5n;
signed[0] += 7n;
signed[0]++;
check('signed[0]++', signed[0], 13n);
unsigned[0] = 0n;
check('--unsigned[0]', --unsigned[0], -1n);
check('unsigned[0]', unsigned[0], 2n ** 64n - 1n);
list('stores', [ () => signed[0] = 1, () => signed[0] = '12', () => signed[0] = 'x', () => signed[0] = true, () => signed[0] = undefined, () => signed.fill(3n).join(), () => BigInt64Array.of(1n, -2n).join(), () => new BigInt64Array([ 1 ]), () => new BigUint64Array([ -1n, '5' ]).join() ],
  'TypeError "12" SyntaxError true TypeError "3,3,3,3" "1,-2" TypeError "18446744073709551615,5"');

// asIntN, asUintN
for (const n of [ 0, 1, 7, 31, 32, 33, 63, 64, 65, 100, 128, 200 ]) for (const x of [ 0n, 1n, -1n, 5n, -5n, 127n, 128n, -128n, 2147483648n, 4294967295n, 4294967296n, -4294967296n, 2n ** 63n, 2n ** 64n - 1n, -(2n ** 64n), 2n ** 100n - 3n, -(2n ** 100n) + 3n, 2n ** 199n, -(2n ** 200n) - 1n ]) {
  const m = 1n << BigInt(n), u = ((x % m) + m) % m;
  check(`asUintN(${n}, ${x})`, BigInt.asUintN(n, x), u);
  check(`asIntN(${n}, ${x})`, BigInt.asIntN(n, x), n > 0 && u >= m / 2n ? u - m : u);
}
list('asUintN', [ () => BigInt.asUintN(-1, 1n), () => BigInt.asUintN(64, 1), () => BigInt.asUintN(64, '12'), () => BigInt.asUintN(2 ** 53, 1n), () => BigInt.asUintN(2 ** 53 - 1, 1n), () => BigInt.asUintN(2 ** 40, -1n), () => BigInt.asIntN(2 ** 40, -1n), () => BigInt.asUintN('8', 257n), () => BigInt.asUintN(8.9, 257n), () => BigInt.asUintN(NaN, 5n), () => BigInt.asUintN(-0.5, 5n), () => BigInt.asIntN(3, 25n), () => BigInt.asUintN(object('bits', 8), object('value', 511n)), () => BigInt.asUintN(8), () => BigInt.asIntN() ],
  'RangeError TypeError 12n RangeError 1n RangeError -1n 1n 1n 0n 0n 1n 255n TypeError TypeError');
check('bits, then value', log.splice(0).join(), 'bits,value');

// a function of the program that has the name of the built-in one
const own = () => { const BigInt = x => ({ x }); return BigInt(5).x; };
check('own BigInt', own(), 5);
check('BigInt of an object', BigInt({ valueOf: () => '-12' }), -12n);

if (failed > 0) throw new Error(failed + ' failed');
console.log('ok');
