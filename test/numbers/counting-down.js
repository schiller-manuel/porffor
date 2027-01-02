// what x-- was tells what x is after it, exactly only for integers
const later = process.argv.length > 100;
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${actual}, not ${expected}`); };
const tiny = later ? 5 : 1e-20, minus = later ? 5 : -1e-20, large = later ? 5 : 9007199254740994, more = later ? 5 : 5.000000000000001;

let a = 1e-20;
check(a-- > 0 ? `yes ${a}` : 'no', 'yes -1', 'a small number');
let b = 1e-20;
check(b-- ? `yes ${b}` : 'no', 'yes -1', 'one that is not 0');
let c = 5e-324;
check(0 < c-- ? `yes ${c > -1}` : 'no', 'yes false', 'the smallest one');
let d = -1e-20;
check(d++ >= 0 ? 'no' : `yes ${d}`, 'yes 1', 'a small negative one');
let e = 9007199254740994;
check(e++ !== 9007199254740996 ? `yes ${e}` : 'no', 'yes 9007199254740996', 'a large one');

const above = x => x-- > 0 ? x > -1 ? 'above' : 'at -1' : `below ${x}`;
check([ tiny, 1, 0.5, 0, -0, -3, NaN, Infinity, more ].map(above).join(), 'at -1,above,above,below -1,below -1,below -4,below NaN,above,above', 'above 0');
const under = x => x++ < 0 ? x < 1 ? 'under' : 'at 1' : `over ${x}`;
check([ minus, -1, -0.5, 0, -0, 3, NaN, -Infinity ].map(under).join(), 'at 1,under,under,over 1,over 1,over 4,over NaN,under', 'under 0');
const other = x => x++ !== 9007199254740996 ? x === 9007199254740996 ? 'the same now' : 'other' : 'it was';
check([ large, large + 2, 5, NaN ].map(other).join(), 'the same now,it was,other,other', 'large ones');
const equal = x => x-- === 1 ? x : `not: ${x}`;
check([ 1, 2, 1.5, NaN ].map(equal).join(), '0,not: 1,not: 0.5,not: NaN', 'one that is known');
const alike = x => x-- == 1 ? String(x) : `not: ${x}`;
check([ 1, '1', true, 1n, 2n, null ].map(alike).join(), '0,0,0,0,not: 1,not: -1', 'one that is alike');
const big = x => { let n = 0; while (x--) n++; return `${n} ${x} ${typeof x}`; };
check([ 3, 3n, '3', true, 0n ].map(big).join(), '3 -1 number,3 -1 bigint,3 -1 number,1 -1 number,0 -1 bigint', 'big integers and texts');
const half = x => { let n = 0; while (x-- > 0) n++; return `${n} ${x}`; };
check([ 3, 2.5, 0.25, -1 ].map(half).join(), '3 -1,3 -1.5,1 -1.75,0 -2', 'halves');

// written once more in between
const twice = x => { let n = 0; if (x-- > (x = 7, 2)) n = x; return n; };
check([ 1, 5 ].map(twice).join(), '0,7', 'changed on the right');
const within = x => { if (x-- > (x -= 5, 0)) return x; return 'no'; };
check([ 1, 9 ].map(within).join(), '-5,3', 'counted on the right');
let shared = later ? 9 : 3;
const next = () => shared--;
const loop = () => { let n = 0; while (shared-- > 0) { n += shared; next(); } return n; };
check(loop() + ' ' + shared, '2 -2', 'one that others change');

const filled = n => { const list = new Array(n); let i = n; while (i--) list[i] = i; return list; };
check(filled(later ? 9 : 4).join() + ' ' + Object.keys(filled(3)), '0,1,2,3 0,1,2', 'a list from its end');
const last = (list, f) => { let i = list.length; while (--i >= 0 && !f(list[i])); return i; };
check(last([ 5, 6, 7 ], x => x < 7) + ' ' + last([ 5 ], x => x > 7), '1 -1', 'the last one');
const until = (list, end) => { let i = 0; while (i++ < end) list[i - 1] = i; return list.length; };
check(until([], later ? 9 : 5) + ' ' + until([ 1, 2 ], 0), '5 2', 'upwards');
