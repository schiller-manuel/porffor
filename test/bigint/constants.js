// big integers known while compiling, wherever they are kept
const same = (a, b, what) => { if (!Object.is(a, b)) throw new Error(`${what}: ${String(a)} instead of ${String(b)}`); };
const parsed = text => BigInt(text.slice(0, text.length));
const some = process.argv.length > 0; // not known

// every size a value is kept in, made while running for comparison
const edges = [
  [ 0n, '0' ], [ 1n, '1' ], [ -1n, '-1' ], [ -5n, '-5' ],
  [ 2147483648n, '2147483648' ], [ -2147483648n, '-2147483648' ], [ 4294967296n, '4294967296' ], [ -4294967297n, '-4294967297' ],
  [ 2199023255551n, '2199023255551' ], [ 2199023255552n, '2199023255552' ], [ -2196875771904n, '-2196875771904' ], [ -2196875771905n, '-2196875771905' ], [ -2199023255552n, '-2199023255552' ],
  [ 2251799813685248n, '2251799813685248' ], [ -2251799813685248n, '-2251799813685248' ], [ 9007199254740993n, '9007199254740993' ],
  [ 4611686018427387903n, '4611686018427387903' ], [ 4611686018427387904n, '4611686018427387904' ], [ -4611686018427387904n, '-4611686018427387904' ], [ -4611686018427387905n, '-4611686018427387905' ],
  [ 9223372036854775808n, '9223372036854775808' ], [ -9223372036854775809n, '-9223372036854775809' ],
  [ 18446744073709551615n, '18446744073709551615' ], [ 18446744073709551616n, '18446744073709551616' ], [ -18446744073709551616n, '-18446744073709551616' ],
  [ 0x7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffedn, '57896044618658097711785492504343953926634992332820282019728792003956564819949' ],
  [ -0x10000000000000000000000000000000000000001n, '-1461501637330902918203684832716283019655932542977' ]
];
for (const [ v, text ] of edges) {
  same(v, parsed(text), text);
  same(v === parsed(text) && v == parsed(text) && !(v < parsed(text)) && v + 1n > parsed(text), true, text + ' compared');
  same(String(v), text, text + ' as text');
  same(typeof v, 'bigint', 'type of ' + text);
  same(!!v, text !== '0', 'truth of ' + text);
}
const sum = edges.reduce((a, [ v ]) => a + v, 0n), sum2 = edges.reduce((a, [ , t ]) => a + parsed(t), 0n);
same(sum, sum2, 'sum');

// operators on constants
const M64 = (1n << 64n) - 1n, M128 = (1n << 128n) - 1n, P = 2n ** 255n - 19n, S = -(2n ** 63n);
same(M64, parsed('18446744073709551615'), 'mask of 64');
same(M128, parsed('340282366920938463463374607431768211455'), 'mask of 128');
same(P, parsed('57896044618658097711785492504343953926634992332820282019728792003956564819949'), '2 ** 255 - 19');
same(S, parsed('-9223372036854775808'), '-(2 ** 63)');
same([ 7n / 2n, -7n / 2n, 7n % -2n, -7n % 2n, 7n & 12n, 7n | 8n, 7n ^ 2n, ~7n, -7n >> 1n, 7n << -1n, 7n >> -2n, 3n ** 4n, (-3n) ** 3n, 0n ** 0n, -0n ].join(), '3,-3,1,-1,4,15,5,-8,-4,3,28,81,-27,1,0', 'operators');
same([ 1n < 2, 2 > 1n, 1n == 1, 1n === 1, 1n == '1', 2n > '10', 1n < 1.5, 0n == '', 1n != true, NaN < 1n, 10n >= Infinity ].join(), 'true,true,true,false,true,false,true,true,false,false,false', 'comparisons');
const steps = v => { let up = 3n, down = -3n, over = 2n ** 62n - 1n; const out = [ up++, ++up, up--, --up, down--, --down, down++, ++down, over++, over--, --over ]; v--; return out.concat(up, down, over, --v); };
same(steps(some ? 1n : 2n).join(), '3,5,5,3,-3,-5,-5,-3,4611686018427387903,4611686018427387904,4611686018427387902,3,-3,4611686018427387902,-1', 'steps');
same('' + 5n + -5n + `${2n ** 70n}`, '5-51180591620717411303424', 'texts');
same([ BigInt(5), BigInt('0xff'), BigInt(true), BigInt.asUintN(64, -1n), BigInt.asIntN(8, 255n), Number(2n ** 53n + 1n), Number(-5n), (255n).toString(16), (5n).valueOf(), Boolean(0n) ].join(), '5,255,1,18446744073709551615,-1,9007199254740992,-5,ff,5,false', 'conversions');

// a constant or something else
const either = (c, a, b) => c ? a : b;
same(either(some, 5n, undefined), 5n, '5n or undefined');
same(either(!some, 5n, undefined), undefined, 'undefined or 5n');
same(either(some, 2n ** 64n, 'text'), 2n ** 64n, 'large or a text');
const known = c => { const x = c ? 5n : 5; return typeof x === 'bigint' ? x + 1n : x + 1; };
same(known(some), 6n, 'bigint of two types');
same(known(!some), 6, 'number of two types');
const nothing = c => { const x = c ? 0n : null; if (x) return 'yes'; return x === 0n ? 'zero' : x === null ? 'null' : 'other'; };
same(nothing(some) + nothing(!some), 'zeronull', '0n or null');
const notOne = c => { const x = c ? 1n : 2n; if (x !== 1n) return x + 10n; return x; };
same(notOne(some), 1n, '1n');
same(notOne(!some), 12n, '12n');
const isFive = x => x === 5n;
const orFive = (x, y) => { if (isFive(x)) return x * 2n; return y; };
same(orFive(some ? 5n : 6n, 1n), 10n, 'test for 5n');
same(orFive(some ? 6n : 5n, 1n), 1n, 'test for 5n, other');
same(orFive(some ? 5 : 5n, 1n), 1n, 'test for 5n, number');

// kept in fields, arrays, closures, collections, static objects
class Field { constructor(p) { this.p = p; this.one = 1n; this.large = 2n ** 100n; this.low = -(2n ** 41n); } static ORDER = 2n ** 252n + 27742317777372353535851937790883648493n; }
const list = [];
for (let i = 0; i < 300; i++) list.push({ f: new Field(i % 2 ? P : 7n), more: [ 1n, 2n ** 64n, -1n, i % 2 ? undefined : -(2n ** 62n) ], junk: 'x'.repeat(i) + i });
for (let i = 0; i < 300; i++) {
  const { f, more } = list[i];
  same(f.p, i % 2 ? P : 7n, 'field');
  same(f.one + f.large + f.low, 1n + 2n ** 100n - 2n ** 41n, 'constant fields');
  same(more.join(), i % 2 ? '1,18446744073709551616,-1,' : '1,18446744073709551616,-1,-4611686018427387904', 'array');
}
same(Field.ORDER, parsed('7237005577332262213973186563042994240857116359379907606001950938285454250989'), 'static field');
const table = { small: 3n, large: 3n ** 80n, minus: -3n, [some ? 'named' : 'other']: 2n ** 62n };
same(Object.values(table).join(), '3,147808829414345923316083210206383297601,-3,4611686018427387904', 'object');
const map = new Map([ [ 1n, 'one' ], [ 2n ** 80n, 'large' ], [ 1, 'number' ] ]), set = new Set([ 5n, 2n ** 80n, 5n, 5 ]);
same([ map.get(1n), map.get(2n ** 80n), map.get(1), map.get(2n), map.size, set.size, set.has(2n ** 80n), set.has(-5n) ].join(), 'one,large,number,,3,3,true,false', 'collections');
same([ 1n, 5n, 2n ** 64n ].indexOf(2n ** 64n) + [ 1n, 5n ].indexOf(5) + +[ 3n ].includes(3n), 2, 'indexOf');
let held = 5n;
const next = () => held++, down = () => --held;
same([ next(), next(), held, down(), held ].join(), '5,6,7,6,6', 'counted');
let top = 2n ** 62n - 2n;
for (let i = 0; i < 4; i++) top++;
same(top, 2n ** 62n + 2n, 'counted over 2 ** 62');

// as keys
const keyed = { 5: 'five', '-5': 'minus', 18446744073709551616: 'float' };
same([ keyed[5n], keyed[-5n], 5n in keyed, 6n in keyed, Object.hasOwn(keyed, 5n), keyed.hasOwnProperty(-5n), delete keyed[-5n], keyed[-5n] ].join(), 'five,minus,true,false,true,true,true,', 'keys');
keyed[7n] = 'seven'; keyed[-7n] = 'minus seven'; keyed[2n ** 64n] = 'large';
same(Object.keys(keyed).join(), '5,7,18446744073709552000,-7,18446744073709551616', 'names');
Object.defineProperty(keyed, 9n, { value: 'nine', enumerable: true });
same(keyed[9n] + keyed['9'] + keyed[9], 'nineninenine', 'defined');
const { [5n]: got, [-7n]: gotMinus, ...others } = keyed;
same(got + gotMinus + Object.keys(others).join(), 'fiveminus seven7,9,18446744073709552000,18446744073709551616', 'taken apart');
const made = { [1n]: 'a', [-1n]: 'b', [2n]() { return this[1n]; }, get [3n]() { return 'c'; } };
same(made[1] + made[-1] + made[2]() + made[3], 'abac', 'computed names');
class Named { [1n] = 'field'; static [-2n] = 'static'; [3n]() { return 'method'; } }
same(new Named()[1] + Named['-2'] + new Named()[3](), 'fieldstaticmethod', 'computed names of a class');
const items = [ 'x', 'y', 'z' ], bytes = new Uint8Array([ 7, 8, 9 ]);
items[1n] = 'Y'; items[4n] = 'last';
same([ items[0n], items[1n], items[2n], items[-1n], items[4], items.length, bytes[2n], bytes[3n], 'text'[1n], 'text'[-1n] ].join(), 'x,Y,z,,last,5,9,,e,', 'elements');
(function () { same(arguments[1n], 'second', 'arguments'); })('first', 'second');

const which = x => { switch (x) { case 1: return 'number'; case 1n: return 'one'; case 2n ** 64n: return 'large'; case -1n: return 'minus'; default: return 'none'; } };
same([ 1, 1n, 2n ** 64n, -1n, 2n, '1' ].map(which).join(), 'number,one,large,minus,none,none', 'switch');

// what throws or takes long is left to run time
const thrown = f => { try { return 'no error: ' + String(f()); } catch (e) { return e.constructor.name; } };
same([ () => 1n / 0n, () => 1n % 0n, () => 2n ** -1n, () => 1n >>> 0n, () => 1n + 1, () => +1n, () => Math.max(1n), () => 1n * undefined, () => BigInt(1.5), () => BigInt('x'), () => JSON.stringify({ a: 1n }), () => 1n << (1n << 64n) ].map(thrown).join(),
  'RangeError,RangeError,RangeError,TypeError,TypeError,TypeError,TypeError,TypeError,RangeError,SyntaxError,TypeError,RangeError', 'errors');
same((2n ** 100000n >> 99990n) + (1n << 5000n >> 4999n), 1026n, 'very large');
same((3n ** 3000n % 1000007n) * 0n, 0n, 'large power');
same(1n << -(1n << 70n), 0n, 'shift far to the right');
console.log('ok');
