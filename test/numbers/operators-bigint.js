// operators in a program with BigInts: a number on both sides still takes the short way, a BigInt never does
import { same, values, relations, checkRows, checkKnown, checkUnary, checkTruthy } from './operators.js';

values.forEach(checkKnown); values.forEach(checkUnary); values.forEach(a => checkTruthy(a));

const small = [ 0n, 1n, -1n, 5n, -5n, 4294967296n, -4294967297n ];
const large = [ 9007199254740993n, 2n ** 64n, -(2n ** 64n), 2n ** 100n + 1n ];
const bigints = [ ...small, ...large ];

const ops = {
  '-': [ (a, b) => a - b, a => a - 5n, a => 5n - a, a => a - 5, a => 5 - a ],
  '*': [ (a, b) => a * b, a => a * 5n, a => 5n * a, a => a * 5, a => 5 * a ],
  '/': [ (a, b) => a / b, a => a / 5n, a => 5n / a, a => a / 5, a => 5 / a ],
  '%': [ (a, b) => a % b, a => a % 5n, a => 5n % a, a => a % 5, a => 5 % a ],
  '&': [ (a, b) => a & b, a => a & 5n, a => 5n & a, a => a & 5, a => 5 & a ],
  '|': [ (a, b) => a | b, a => a | 5n, a => 5n | a, a => a | 5, a => 5 | a ],
  '^': [ (a, b) => a ^ b, a => a ^ 5n, a => 5n ^ a, a => a ^ 5, a => 5 ^ a ],
  '<<': [ (a, b) => a << b, a => a << 5n, a => 5n << a, a => a << 5, a => 5 << a ],
  '>>': [ (a, b) => a >> b, a => a >> 5n, a => 5n >> a, a => a >> 5, a => 5 >> a ],
  '+': [ (a, b) => a + b, a => a + 5n, a => 5n + a, a => a + 5, a => 5 + a ]
};
const outcome = (f, a, b) => { try { return f(a, b); } catch (e) { return e.name; } };

// what the operations have to give, from sums and products of BigInts alone
const floor = (a, b) => { const q = a / b; return q * b > a ? q - 1n : q; };
const want = {
  '-': (a, b) => a + -b, '+': (a, b) => a - -b,
  '*': (a, b) => { let r = 0n, n = b < 0n ? -b : b, x = b < 0n ? -a : a; for (; n > 0n; n = n / 2n, x = x + x) if (n - n / 2n * 2n > 0n) r = r + x; return r; },
  '%': (a, b) => b === 0n ? 'RangeError' : a - a / b * b,
  '<<': (a, b) => b < 0n ? floor(a, 2n ** -b) : a * 2n ** b,
  '>>': (a, b) => b < 0n ? a * 2n ** -b : floor(a, 2n ** b)
};
for (const op in want) for (const a of bigints) for (const b of op.length > 1 ? small.slice(0, 5) : bigints)
  same(`${a}n ${op} ${b}n`, outcome(ops[op][0], a, b), want[op](a, b));
for (const a of bigints) for (const b of bigints) {
  same(`${a}n / ${b}n`, outcome(ops['/'][0], a, b), b === 0n ? 'RangeError' : ((a < 0n) !== (b < 0n) ? -1n : 1n) * floor(a < 0n ? -a : a, b < 0n ? -b : b));
  same(`(a & b) + (a | b) of ${a}n, ${b}n`, (a & b) + (a | b), a + b);
  same(`(a | b) - (a & b) of ${a}n, ${b}n`, (a | b) - (a & b), a ^ b);
}
same('& of small ones', 12n & 10n, 8n); same('& of a negative one', -4n & 7n, 4n); same('| of a negative one', -8n | 3n, -5n);
same('2 ** 64 - 1', 2n ** 64n - 1n, 18446744073709551615n); same('large product', 4294967297n * 4294967299n, 18446744090889420803n);

// a known side, a BigInt in an object, a number next to a BigInt
for (const op in ops) for (const a of bigints) {
  const [ general, right, left, number, numberLeft ] = ops[op];
  if (op.length === 1 || a < 100n) {
    same(`${a}n ${op} 5n`, outcome(right, a), outcome(general, a, 5n));
    same(`5n ${op} ${a}n`, outcome(left, a), outcome(general, 5n, a));
    same(`Object(${a}n) ${op} 5n`, outcome(general, Object(a), 5n), outcome(general, a, 5n));
    same(`5n ${op} Object(${a}n)`, outcome(general, 5n, Object(a)), outcome(general, 5n, a));
    same(`5n ${op} { valueOf: ${a}n }`, outcome(general, 5n, { valueOf: () => a }), outcome(general, 5n, a));
  }
  same(`${a}n ${op} 5`, outcome(number, a), 'TypeError');
  same(`5 ${op} ${a}n`, outcome(numberLeft, a), 'TypeError');
  for (const b of [ 0, 1.5, NaN, true, null, undefined, { valueOf: () => 5 }, Symbol() ]) {
    same(`${a}n ${op} ${typeof b}`, outcome(general, a, b), 'TypeError');
    same(`${typeof b} ${op} ${a}n`, outcome(general, b, a), 'TypeError');
  }
  for (const b of [ '', '5', 'abc' ]) {
    same(`${a}n ${op} '${b}'`, outcome(general, a, b), op === '+' ? `${a}${b}` : 'TypeError');
    same(`'${b}' ${op} ${a}n`, outcome(general, b, a), op === '+' ? `${b}${a}` : 'TypeError');
  }
}
for (const a of bigints) for (const b of [ 5n, 5, NaN, '5' ]) {
  same(`${a}n >>> ${b}`, outcome((a, b) => a >>> b, a, b), 'TypeError');
  same(`${b} >>> ${a}n`, outcome((a, b) => a >>> b, b, a), 'TypeError');
}

// compared with each other and with everything else
const mixed = [ ...bigints, 0, -0, 1, 1.5, 5, 4294967296, 9007199254740992, 18446744073709551616, 1e300, Infinity, -Infinity, NaN, true, false, null, undefined, '', '5', 'abc', '18446744073709551616', { valueOf: () => 5 }, { valueOf: () => 5n } ];
checkRows(relations(mixed), [
  '=<><><><<><==<<<<<<<<>.<=~.=<.<<<', '>=><><><<><>>=<<<<<<<>.=>>.><.<<<', '<<=<><><<><<<<<<<<<<<>.<<<.<<.<<<', '>>>=><><<><>>>>=<<<<<>.>>>.>=.<==',
  '<<<<=<><<><<<<<<<<<<<>.<<<.<<.<<<', '>>>>>=><<><>>>>>=<<<<>.>>>.>>.<>>', '<<<<<<=<<><<<<<<<<<<<>.<<<.<<.<<<', '>>>>>>>=<><>>>>>>><<<>.>>>.>>.<>>',
  '>>>>>>>>=><>>>>>>>=<<>.>>>.>>.=>>', '<<<<<<<<<=<<<<<<<<<<<>.<<<.<<.<<<', '>>>>>>>>>>=>>>>>>>><<>.>>>.>>.>>>', '=<><><><<><==<<<<<<<<>.<=~.=<.<<<',
  '=<><><><<><==<<<<<<<<>.<=~.=<.<<<', '>=><><><<><>>=<<<<<<<>.=>>.><.<<<', '>>><><><<><>>>=<<<<<<>.>>>.><.<<<', '>>>=><><<><>>>>=<<<<<>.>>>.>=.<==',
  '>>>>>=><<><>>>>>=<<<<>.>>>.>>.<>>', '>>>>>>><<><>>>>>>=<<<>.>>>.>>.<>>', '>>>>>>>>=><>>>>>>>=<<>.>>>.>>.=>>', '>>>>>>>>>>>>>>>>>>>=<>.>>>.>>.>>>',
  '>>>>>>>>>>>>>>>>>>>>=>.>>>.>>.>>>', '<<<<<<<<<<<<<<<<<<<<<=.<<<.<<.<<<', '.................................', '>=><><><<><>>=<<<<<<<>.=>>.><.<<<',
  '=<><><><<><==<<<<<<<<>.<=~.=<.<<<', '~<><><><<><~~<<<<<<<<>.<~=!~<.<<<', '.........................!!......', '=<><><><<><==<<<<<<<<>.<=~.=<<<<<',
  '>>>=><><<><>>>>=<<<<<>.>>>.>=<>==', '...........................>>=>..', '>>>>>>>>=><>>>>>>>=<<>.>>>.><<=>>', '>>>=><><<><>>>>=<<<<<>.>>>.>=.<=~',
  '>>>=><><<><>>>>=<<<<<>.>>>.>=.<~='
]);
bigints.forEach(a => {
  checkKnown(a);
  for (const b of bigints) same(`${a}n === ${b}n`, a === b, a - b === 0n);
  for (const b of values) same(`${a}n === ${typeof b}`, a === b, false);
  same('=== of a new one', a === a + 1n - 1n, true);
  same('=== of its negative', a === -a, a === 0n);
  same('== of its object', a == Object(a), true);
  checkTruthy(a, a !== 0n); checkTruthy(a - a, false);
});

// unary
for (const a of bigints) {
  same(`-${a}n`, -a, 0n - a); same(`~${a}n`, ~a, -a - 1n); same(`- of Object(${a}n)`, -Object(a), 0n - a);
  same(`+${a}n`, outcome(a => +a, a), 'TypeError');
  let x = a; same(`${a}n++`, x++, a); same(`after ${a}n++`, x, a + 1n); same(`++ on ${a + 1n}n`, ++x, a + 2n);
  same(`${a + 2n}n--`, x--, a + 2n); same(`-- on ${a + 1n}n`, --x, a);
  const o = { x: a }; o.x++; o.x += 5n; o.x -= 2n; o.x *= 3n; same(`property from ${a}n`, o.x, (a + 4n) * 3n);
  const typed = new BigInt64Array(1); typed[0] = a; typed[0] += 1n; same(`BigInt64Array with ${a}n`, typed[0], BigInt.asIntN(64, a + 1n));
}

// both sides convert before their types are compared
let log = '';
const says = (name, value) => ({ valueOf() { log += name; return value; } });
for (const op in ops) {
  same(`mixed objects with ${op}`, outcome(ops[op][0], says('a', 1n), says('b', 1)), 'TypeError');
  same(`order of ${op}`, log, 'ab');
  log = '';
}

console.log('ok');
