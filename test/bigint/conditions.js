
// 0n is the only BigInt that is false, also among values nobody knows. others can have 32 or more zeros at the end
const unknown = x => process.argv.length > 90 ? null : x;
let failed = 0;
const check = (name, got, want) => {
  if (Object.is(got, want)) return;
  if (++failed < 20) console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};

const one = unknown(1n), VALUES = [ 0n, -0n, 1n, -1n, one - 1n, one * 0n, BigInt(''), BigInt(unknown(0)), BigInt.asUintN(8, 256n * one), -(one - 1n) ];
for (const n of [ 1, 16, 31, 32, 33, 40, 41, 42, 43, 52, 53, 62, 63, 64, 65, 96, 128, 200 ]) VALUES.push(2n ** BigInt(n), -(2n ** BigInt(n)), one << BigInt(n), (one << BigInt(n)) - (2n ** BigInt(n)), 3n * (one << BigInt(n)), -(one << BigInt(n)) * 5n);
const BESIDES = [ undefined, null, false, true, 0, -0, NaN, 1, 2 ** 32, '', 'a', '\u20ac', {}, [], () => 0, Symbol('s'), Object(0n), new BigInt64Array(1)[0], new BigUint64Array([ 2n ** 32n ])[0] ];

const WAYS = {
  if(x) { if (x) return true; return false; },
  not: x => !!x,
  choice: x => x ? true : false,
  and: x => (x && 1) === 1,
  or: x => (x || 2) !== 2,
  while(x) { let n = 0; while (x) if (++n === 2) break; return n === 2; },
  Boolean: x => Boolean(x),
  property: x => { const o = unknown({ x }); return o.x ? true : false; },
  element: x => { const l = unknown([ x, 1 ]); return l[unknown(0)] ? true : false; },
  filter: x => [ x ].filter(Boolean).length === 1,
  some: x => unknown([ x ]).some(y => y)
};
const isTrue = x => typeof x === 'bigint' ? x !== 0n : typeof x === 'string' ? x !== '' : typeof x === 'number' ? x > 0 || x < 0 : x !== undefined && x !== null && x !== false;
for (let round = 0; round < 3; round++) for (const x of [ ...VALUES, ...BESIDES ]) for (const way in WAYS) check(`${way} of ${typeof x} ${String(typeof x === 'object' ? '' : x)}`, WAYS[way](unknown(x)), isTrue(x));

// known to be BigInts, or BigInts and nothing else
for (const x of VALUES) {
  const only = unknown([ x ])[0], maybe = typeof only === 'bigint' ? only : undefined;
  check(`known ${x}`, maybe ? true : false, x !== 0n);
  check(`sum ${x}`, maybe + one - 1n ? true : false, x !== 0n);
  check(`difference ${x}`, maybe - only ? true : false, false);
}
console.log(failed ? `${failed} failed` : 'fine');
if (failed) process.exitCode = 1;
