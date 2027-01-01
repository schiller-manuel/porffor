// what was found to be divisible gives an integer, whatever it is and however it was asked
const text = x => Object.is(x, -0) ? '-0' : typeof x === 'bigint' ? x + 'n' : String(x);
const check = (name, got, want) => {
  if (text(got) === text(want)) return;
  console.log(`${name}: ${text(got)}, not ${text(want)}`);
  process.exitCode = 1;
};
const thrown = f => { try { return f(); } catch (e) { return e.name; } };
const P = JSON.parse('[ 0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 27, 90, 97, 1022, -1, -2, -3, -6, -7, -12, 2147483646, 2147483647, -2147483647, -2147483648, 9007199254740992, 1e300, 2.5, -2.5 ]');
P.push(NaN, Infinity, -Infinity, -P[0]);

// how the number is made small, as only then it's kept as an integer, what it's divided by, the function, and what it has to give, from the number and a quotient made elsewhere.
// Where the number can be no integer, 1 is added, so that a quotient taken for an integer shows
const int = n => n | 0, small = n => n & 1023, quarter = n => (n & 255) / 4, gap = n => n > 90 ? NaN : n & 255, minus = n => -(n & 63);
const asks = {
  'n % 2 === 0': [ int, 2, n => (n |= 0, n % 2 === 0 ? n / 2 : 'odd'), (n, q) => n % 2 === 0 ? q : 'odd' ],
  '0 == n % 2': [ int, 2, n => (n |= 0, 0 == n % 2 ? n / 2 : 'odd'), (n, q) => n % 2 === 0 ? q : 'odd' ],
  'n % 2 !== 0': [ int, 2, n => { n |= 0; if (n % 2 !== 0) return 'odd'; return n / 2; }, (n, q) => n % 2 === 0 ? q : 'odd' ],
  'n % 2 !== 0, the other way': [ int, 2, n => (n |= 0, n % 2 !== 0 ? n / 2 : 'even'), (n, q) => n % 2 === 0 ? 'even' : q ],
  'n % 2': [ int, 2, n => (n |= 0, n % 2 ? 'odd' : n / 2), (n, q) => n % 2 === 0 ? q : 'odd' ],
  '!(n % 4), by 2': [ int, 2, n => (n |= 0, !(n % 4) ? n / 2 : 'not by 4'), (n, q) => n % 4 === 0 ? q : 'not by 4' ],
  '!(n % 2), kept': [ int, 2, n => { n |= 0; const even = !(n % 2); return even ? 'even' : n / 2; }, (n, q) => n % 2 === 0 ? 'even' : q ],
  '!!(n % 2)': [ int, 2, n => (n |= 0, !!(n % 2) ? n / 2 : 'even'), (n, q) => n % 2 === 0 ? 'even' : q ],
  'n % 2 === 1': [ int, 2, n => (n |= 0, n % 2 === 1 ? 'odd' : n / 2), (n, q) => n % 2 === 1 ? 'odd' : q ],
  'n % 2 === 1, never negative': [ small, 2, n => (n &= 1023, n % 2 === 1 ? 'odd' : n / 2), (n, q) => n % 2 === 1 ? 'odd' : q ],
  'n % 2 === -1': [ small, 2, n => (n &= 1023, n % 2 === -1 ? 'odd' : n / 2), (n, q) => q ],
  'n % 2 === 2': [ small, 2, n => (n &= 1023, n % 2 === 2 ? 'odd' : n / 2), (n, q) => q ],
  'n % 3 === 1': [ small, 3, n => (n &= 1023, n % 3 === 1 ? 'one' : n / 3), (n, q) => n % 3 === 1 ? 'one' : q ],
  '(n & 1) === 0': [ int, 2, n => (n |= 0, (n & 1) === 0 ? n / 2 : 'odd'), (n, q) => n % 2 === 0 ? q : 'odd' ],
  '(1 & n) == 1': [ int, 2, n => (n |= 0, (1 & n) == 1 ? 'odd' : n / 2), (n, q) => n % 2 === 0 ? q : 'odd' ],
  '(n & 3) === 0, by 8': [ int, 8, n => (n |= 0, (n & 3) === 0 ? n / 8 : 'not by 4'), (n, q) => n % 4 === 0 ? q : 'not by 4' ],
  '(n & 3) === 1, by 2': [ small, 2, n => (n &= 1023, (n & 3) === 1 ? 'one' : n / 2), (n, q) => n % 4 === 1 ? 'one' : q ],
  '(n & 2) === 0': [ small, 2, n => (n &= 1023, (n & 2) === 0 ? n / 2 : 'two'), (n, q) => n % 4 < 2 ? q : 'two' ],
  'n % 6 === 0, by 4': [ int, 4, n => (n |= 0, n % 6 === 0 ? n / 4 : 'not by 6'), (n, q) => n % 6 === 0 ? q : 'not by 6' ],
  'n % 6 === 0, by -3': [ int, -3, n => (n |= 0, n % 6 === 0 ? n / -3 : 'not by 6'), (n, q) => n % 6 === 0 ? q : 'not by 6' ],
  'n % 2 === 0, by 0': [ int, 0, n => (n |= 0, n % 2 === 0 ? n / 0 : 'odd'), (n, q) => n % 2 === 0 ? q : 'odd' ],
  'n - n % 3': [ int, 3, n => (n |= 0, (n - n % 3) / 3), n => Math.trunc(n / 3) || 0 ],
  'n - n % 3, by 2': [ int, 2, n => (n |= 0, (n - n % 3) / 2), n => (Math.trunc(n / 3) || 0) * 1.5 ],
  'quarters': [ quarter, 2, n => (n = (n & 255) / 4, 1 + (n % 2 === 0 ? n / 2 : -1)), (n, q) => n % 2 === 0 ? 1 + q : 0 ],
  'quarters, n % 2': [ quarter, 2, n => (n = (n & 255) / 4, 1 + (n % 2 ? -1 : n / 2)), (n, q) => n % 2 === 0 ? 1 + q : 0 ],
  'quarters, n & 1': [ quarter, 2, n => (n = (n & 255) / 4, 1 + (n & 1 ? -1 : n / 2)), (n, q) => Math.floor(n) % 2 === 0 ? 1 + q : 0 ],
  'NaN, n % 2': [ gap, 2, n => (n = n > 90 ? NaN : n & 255, 1 + (n % 2 ? -1 : n / 2)), (n, q) => n % 2 === 1 ? 0 : 1 + q ],
  '-0': [ minus, 2, n => (n = -(n & 63), n % 2 === 0 ? n / 2 : 'odd'), (n, q) => n % 2 === 0 ? q : 'odd' ],
  'or': [ int, 2, n => (n |= 0, n % 2 === 0 || n > 3 ? n / 2 : 'other'), (n, q) => n % 2 === 0 || n > 3 ? q : 'other' ],
  'after both': [ int, 2, n => { n |= 0; let s = 0; if (n % 2 === 0) s = 1; return n / 2 + s; }, (n, q) => q + (n % 2 === 0 ? 1 : 0) ],
  'after both, the other way': [ int, 2, n => { n |= 0; let s = 0; if (n % 2 !== 0) s = 1; return n / 2 + s; }, (n, q) => q + (n % 2 === 0 ? 0 : 1) ],
  'left early': [ int, 2, n => { n |= 0; while (n % 2 !== 0) { if (n > 2) break; n = n + 1 | 0; } return n / 2; }, (n, q) => n % 2 === 0 || n > 2 ? q : (n + 1) / 2 ],
  'changed since': [ int, 2, n => { n |= 0; if (n % 2 !== 0) return 'odd'; n = n - 1 | 0; return n / 2; }, n => n % 2 === 0 ? (n - 1 | 0) * .5 : 'odd' ],
  'none can be': [ small, 4, n => (n = (n & 1) + 5, n % 4 === 0 ? n / 4 : 'none'), () => 'none' ]
};
for (const [ name, [ of, by, f, g ] ] of Object.entries(asks)) for (const x of P) { const n = of(x); check(`${name}: ${n}`, f(x), g(n, n / by)); }

// both unknown. A text doesn't have the sign of zero
const pairs = {
  'n % d === 0': [ (n, d) => (n |= 0, d |= 0, n % d === 0 ? n / d : 'no'), (n, d, q) => n % d === 0 ? q : 'no' ],
  'n % d === 0, as text': [ (n, d) => (n |= 0, d |= 0, n % d === 0 ? `${n / d}` : 'no'), (n, d, q) => n % d === 0 ? `${q}` : 'no' ],
  'n % d': [ (n, d) => (n |= 0, d |= 0, n % d ? 'no' : `${n / d}`), (n, d, q) => n % d === 0 || d === 0 ? `${q}` : 'no' ],
  'n - n % d': [ (n, d) => (n |= 0, d |= 0, (n - n % d) / d), (n, d, q) => d === 0 ? NaN : Math.trunc(q) || 0 / d ],
  'by another one': [ (n, d) => { n |= 0; d |= 0; const e = d + 1; return n % d === 0 ? `${n / e}` : 'no'; }, (n, d) => n % d === 0 ? `${n / (d + 1)}` : 'no' ]
};
for (const [ name, [ f, g ] ] of Object.entries(pairs)) for (const x of P) for (const y of P) { const n = x | 0, d = y | 0; check(`${name}: ${n}, ${d}`, f(x, y), g(n, d, n / d)); }
const parts = (n, d) => (n |= 0, d = (d & 7) / 4 - 1, n % d === 0 ? n / d : 'no'), broken = (n, d) => (n |= 0, d = d > 90 ? NaN : (d & 7) + 1, n % d ? 'no' : n / d);
check('by a quarter', parts(P[21], P[5]), 8589934588);
check('by NaN', broken(P[4], P[12]), NaN);
const far = (n, d) => { n = n % 100; d = (d & 7) - 4; return n % d === 0 ? n / d > 50 : 'no'; };
check('as far as it was', far(P[12], P[5]), true);
const large = (a, b, d) => { const n = (a >>> 0) * (b >>> 0), by = (d >>> 0) + 4294967296; return (n - n % by) / by; };
check('past 2 ** 53', large(P[4] * 622977329 + 2, P[7] * 305098625, 3397079005), 691876586.9999999);

// objects can give another number each time, however late they come. Each has a class of its own, so that what it gives stays known
let turn = 0;
const half = n => n % 2 === 0 ? n / 2 : -1, twice = n => half(n);
class One { constructor(x) { this.x = x; } valueOf() { return turn++ & 1 ? this.x : 4; } }
check('another one each time', half(new One(3)), 1.5);
class Among { constructor(x) { this.x = x; } valueOf() { return turn++ & 1 ? this.x : 4; } }
const halves = list => { let s = 0; for (const x of list) s += x % 2 === 0 ? x / 2 : 100; return s; };
check('objects among numbers', halves([ P[4] & 255, P[7] & 255, new Among(7) ]), 105.5);
class Late { constructor(x) { this.x = x; } valueOf() { return turn++ & 1 ? this.x : 4; } }
const late = (x, y) => { let s = 0; for (let i = 0; i < 3; i++) { s += x % 2 === 0 ? x / 2 : 100; x = y; } return s; };
check('an object after a number', late(P[4] & 255, new Late(3)), 5);
class Put { constructor(x) { this.x = x; } valueOf() { return turn++ & 1 ? this.x : 4; } }
const put = { q: 0 }, given = [ P[4] & 255, P[6] & 255 ], puts = list => { for (const x of list) put.q = x % 2 === 0 ? x / 2 : 100; return put.q; };
check('only numbers yet', puts(given), 3);
given.push(new Put(3));
check('an object put in later', puts(given), 1.5);
class By { constructor(x) { this.x = x; } valueOf() { return turn++ & 1 ? this.x : 2; } }
const by = (n, d) => n % d === 0 ? n / d : -1;
check('another divisor each time', by(P[6] & 255, new By(4)), 1.5);
check('of any kind', twice({ valueOf: () => turn++ & 1 ? P[3] : P[4] }), 1.5);
check('a BigInt the second time', thrown(() => { let k = 0; const o = { valueOf: () => k++ ? 4n : 4 }; return o % 2 === 0 ? o / 2 : 'odd'; }), 'TypeError');
const either = (n, d) => n % d == 0 ? n / d : 'no';
check('BigInts and numbers', [ either(P[6] & 255, 3), either(BigInt(P[6]), 3n), either(BigInt(P[7]), 3n) ].map(text).join(), '2,2n,no');

// loops
const steps = n => { let k = 0; while (n !== 1) { n = n % 2 === 0 ? n / 2 : 3 * n + 1; k++; } return k; };
check('steps', steps(P[10] | 0), 111);
const highest = n => { let top = n; while (n > 1) { if (n & 1) n = 3 * n + 1; else n = n / 2; if (n > top) top = n; } return top; };
check('past int32', highest((P[7] | 0) * 38610 + 1), 24648077896);
const factors = n => { const out = []; for (let p = 2; p * p <= n; p++) while (n % p === 0) { out.push(p); n /= p; } if (n > 1) out.push(n); return out.join(); };
check('factors', factors(P[20] | 0), '2,3,3,7,11,31,151,331');
const twos = n => { let k = 0; do { n = n / 2; k++; } while (n % 2 === 0); return `${n} ${k}`; };
check('asked after it', [ twos(P[9] | 0), twos(P[7] | 0) ].join(), '3 2,3.5 1');
const swapped = (a, b) => { let s = ''; for (let i = 0; i < 4; i++) { if (a % 2 === 0) s += b / 2 + ' ' + a / 2 + ' '; const t = a; a = b; b = t; } return s; };
check('two that swap', swapped(P[4] | 0, P[7] | 0), '3.5 2 3.5 2 ');
const kept = list => { let s = '', even = false, n = 1; for (const x of list) { if (even) s += `${n / 2} ${(x | 0) / 2} `; even = (x | 0) % 2 === 0; n = x | 0; } return s; };
check('asked a round before', kept([ P[4], P[7], P[6], P[5] ]), '2 3.5 3 2.5 ');

// changed by others in between
let shared = P[4] | 0;
const change = () => { shared = P[7] | 0; };
check('changed by a call', shared % 2 === 0 ? (change(), shared / 2) : 'odd', 3.5);
const o = { n: P[4] | 0 };
check('of a property', o.n % 2 === 0 ? (o.n = P[5] | 0, o.n / 2) : 'odd', 2.5);
function* waits(n) { n |= 0; while (n % 2 === 0) { const more = yield n / 2; n = n / 2 + (more | 0); } return n; }
const w = waits(P[8]);
check('after a wait', [ w.next().value, w.next(P[2]).value, w.next(P[1]).value, w.next(P[1]).value ].join(), '4,3,2,3');
