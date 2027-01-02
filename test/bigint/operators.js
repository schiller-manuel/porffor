// operators on BigInts of all sizes, against results from Node
let failed = 0;
const check = (name, got, want) => {
  if (got === want) return;
  if (++failed < 20) console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};

let seed = 1;
const random = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const PIECES = [ 0, 1, 2, 10, 0x7fffffff, 0x80000000, 0x80000001, 0xfffffffe, 0xffffffff ];
const piece = () => random(3) === 0 ? PIECES[random(PIECES.length)] : random(65536) * 65536 + random(65536);
const make = max => {
  let v = 0n;
  for (let i = random(max + 1); i > 0; i--) v = v << 32n | BigInt(piece());
  return random(3) === 0 ? -v : v;
};
const digest = (h, text) => {
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h;
};

// types known on no side, the left one, the right one and both
const OPS = {
  '+': [ (a, b) => a + b, (a, b) => BigInt(a) + b, (a, b) => a + BigInt(b), (a, b) => BigInt(a) + BigInt(b) ],
  '-': [ (a, b) => a - b, (a, b) => BigInt(a) - b, (a, b) => a - BigInt(b), (a, b) => BigInt(a) - BigInt(b) ],
  '*': [ (a, b) => a * b, (a, b) => BigInt(a) * b, (a, b) => a * BigInt(b), (a, b) => BigInt(a) * BigInt(b) ],
  '/': [ (a, b) => a / b, (a, b) => BigInt(a) / b, (a, b) => a / BigInt(b), (a, b) => BigInt(a) / BigInt(b) ],
  '%': [ (a, b) => a % b, (a, b) => BigInt(a) % b, (a, b) => a % BigInt(b), (a, b) => BigInt(a) % BigInt(b) ],
  '&': [ (a, b) => a & b, (a, b) => BigInt(a) & b, (a, b) => a & BigInt(b), (a, b) => BigInt(a) & BigInt(b) ],
  '|': [ (a, b) => a | b, (a, b) => BigInt(a) | b, (a, b) => a | BigInt(b), (a, b) => BigInt(a) | BigInt(b) ],
  '^': [ (a, b) => a ^ b, (a, b) => BigInt(a) ^ b, (a, b) => a ^ BigInt(b), (a, b) => BigInt(a) ^ BigInt(b) ],
  '<<': [ (a, b) => a << b, (a, b) => BigInt(a) << b, (a, b) => a << BigInt(b), (a, b) => BigInt(a) << BigInt(b) ],
  '>>': [ (a, b) => a >> b, (a, b) => BigInt(a) >> b, (a, b) => a >> BigInt(b), (a, b) => BigInt(a) >> BigInt(b) ],
  '**': [ (a, b) => a ** b, (a, b) => BigInt(a) ** b, (a, b) => a ** BigInt(b), (a, b) => BigInt(a) ** BigInt(b) ],
  '<': [ (a, b) => a < b, (a, b) => BigInt(a) < b, (a, b) => a < BigInt(b), (a, b) => BigInt(a) < BigInt(b) ],
  '>': [ (a, b) => a > b, (a, b) => BigInt(a) > b, (a, b) => a > BigInt(b), (a, b) => BigInt(a) > BigInt(b) ],
  '<=': [ (a, b) => a <= b, (a, b) => BigInt(a) <= b, (a, b) => a <= BigInt(b), (a, b) => BigInt(a) <= BigInt(b) ],
  '>=': [ (a, b) => a >= b, (a, b) => BigInt(a) >= b, (a, b) => a >= BigInt(b), (a, b) => BigInt(a) >= BigInt(b) ],
  '==': [ (a, b) => a == b, (a, b) => BigInt(a) == b, (a, b) => a == BigInt(b), (a, b) => BigInt(a) == BigInt(b) ],
  '===': [ (a, b) => a === b, (a, b) => BigInt(a) === b, (a, b) => a === BigInt(b), (a, b) => BigInt(a) === BigInt(b) ],
  '!==': [ (a, b) => a !== b, (a, b) => BigInt(a) !== b, (a, b) => a !== BigInt(b), (a, b) => BigInt(a) !== BigInt(b) ]
};
// with numbers too, so that the parameters above aren't only BigInts
for (const op in OPS) for (const [ a, b ] of [ [ 7, 2 ], [ -7.5, 3 ], [ 5, 5 ], [ '6', 4 ], [ true, 1 ] ]) OPS[op][0](a, b);

const WANT = {};
for (const op in OPS) {
  seed = 1;
  let h = 2166136261;
  for (let i = 0; i < 1500; i++) {
    let a = make(i < 700 ? 2 : 7), b = make(i < 700 ? 2 : i % 5 === 0 ? 7 : 4);
    if (op === '/' || op === '%') b ||= 3n;
    if (op === '<<' || op === '>>') b = BigInt(random(300) - 60);
    if (op === '**') b = BigInt(random(12));
    if (i % 7 === 0 && !(op === '<<' || op === '>>' || op === '**')) b = a || 1n;
    const all = OPS[op].map(f => f(a, b));
    for (const x of all) if (x !== all[0]) check(`${a} ${op} ${b}`, x, all[0]);
    if (op === '/' && (all[0] * b + a % b !== a)) check(`${a} / ${b} and back`, all[0], '');
    if (op === '-' && all[0] + b !== a) check(`${a} - ${b} and back`, all[0], '');
    h = digest(h, String(all[0]) + ',');
  }
  WANT[op] = h;
}
check('results', JSON.stringify(WANT), '{"+":1776192297,"-":1268309776,"*":224093684,"/":2803746561,"%":2348228060,"&":3335235310,"|":213547491,"^":4261735807,"<<":1469312177,">>":3093021418,"**":4229550229,"<":4086501690,">":2075361151,"<=":4127626851,">=":558629928,"==":733208302,"===":733208302,"!==":3478949956}');

const UNARY = { '-': [ a => -a, a => -BigInt(a) ], '~': [ a => ~a, a => ~BigInt(a) ], '++': [ a => ++a, a => { let v = BigInt(a); v++; return v; } ], '--': [ a => --a, a => { let v = BigInt(a); return --v; } ] };
for (const op in UNARY) UNARY[op][0](5);
for (let i = 0; i < 800; i++) {
  const a = i < 40 ? (1n << BigInt(i * 8)) - BigInt(i % 3) : make(6);
  for (const op in UNARY) {
    const [ x, y ] = UNARY[op].map(f => f(a));
    const want = op === '-' ? 0n - a : op === '~' ? -1n - a : op === '++' ? a + 1n : a - 1n;
    check(op + a, x, want);
    check(op + a + ' known', y, want);
  }
}

// literals
const LITERALS = [ 0n, 1n, 4294967295n, 4294967296n, 18446744073709551615n, 18446744073709551616n, 0xffff_ffff_ffff_ffffn, 0b101n, 0o777n, 340282366920938463463374607431768211456n, -1n, -4294967296n, -18446744073709551617n, -0n ];
check('literals', LITERALS.join(), '0,1,4294967295,4294967296,18446744073709551615,18446744073709551616,18446744073709551615,5,511,340282366920938463463374607431768211456,-1,-4294967296,-18446744073709551617,0');
check('same literal', LITERALS.every((x, i) => x === [ 0n, 1n, 4294967295n, 4294967296n, 18446744073709551615n, 18446744073709551616n, 0xffff_ffff_ffff_ffffn, 0b101n, 0o777n, 340282366920938463463374607431768211456n, -1n, -4294967296n, -18446744073709551617n, -0n ][i]), true);

// large ones
let f = 1n;
for (let i = 1n; i <= 500n; i++) f *= i;
let g = f;
for (let i = 500n; i > 1n; i--) {
  check('500! / ' + i, g % i, 0n);
  g /= i;
}
check('500! back', g, 1n);
check('3 ** 2000', digest(1, (3n ** 2000n).toString()), 3629546707);
check('(2 ** 1000 - 1) ** 7 % 1e40', ((1n << 1000n) - 1n) ** 7n % 10n ** 40n, 9506392464053380022607743740081787109375n);
check('-2 ** 1001', (-2n) ** 1001n, -(1n << 1001n));

const throws = (name, f, type) => {
  let got = 'nothing';
  try { got = String(f()).slice(0, 30); } catch (e) { got = e.constructor.name; }
  check(name, got, type);
};
let zero = 0n, big = 1n << 64n, three = 3n;
throws('/ 0n', () => three / zero, 'RangeError');
throws('% 0n', () => big % zero, 'RangeError');
throws('unknown / 0n', () => OPS['/'][0](big, zero), 'RangeError');
throws('** -1n', () => three ** -1n, 'RangeError');
throws('0n ** -1n', () => zero ** -1n, 'RangeError');
throws('>>>', () => three >>> 1n, 'TypeError');
throws('1n << 2n ** 40n', () => 1n << (1n << 40n), 'RangeError');
throws('1n << 2n ** 70n', () => 1n << (1n << 70n), 'RangeError');
throws('3n ** 2n ** 30n', () => three ** (1n << 30n), 'RangeError');
throws('-2n ** 2n ** 70n', () => (-2n) ** (1n << 70n), 'RangeError');
check('0n << 2n ** 70n', zero << (1n << 70n), 0n);
check('5n >> 2n ** 70n', 5n >> (1n << 70n), 0n);
check('-5n >> 2n ** 70n', -5n >> (1n << 70n), -1n);
check('1n ** 2n ** 70n', 1n ** (1n << 70n), 1n);
check('-1n ** (2n ** 70n + 1n)', (-1n) ** ((1n << 70n) + 1n), -1n);
check('0n ** 0n', zero ** zero, 1n);

if (failed > 0) throw new Error(failed + ' failed');
console.log('ok');
