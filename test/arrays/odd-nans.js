// the bits of a NaN in a typed array can be those that mark strings, objects or undefined. number loops keep them only for themselves
const show = x => typeof x === 'number' ? String(x) : `${typeof x} ${String(x)}`;
const same = (what, got, want) => { if (typeof got !== typeof want || !Object.is(got, want)) throw new Error(`${what}: got ${show(got)}, want ${show(want)}`); };

const words = new Uint32Array(64), doubles = new Float64Array(words.buffer), floats = new Float32Array(words.buffer);
// undefined, true, a string, an array, an object, a hole or deleted entry, a signaling NaN and a negative one
const upper = [ 0xfffff000, 0xfffff002, 0xfffff043, 0xfffff0c3, 0xfffff048, 0xfffff007, 0xffffffff, 0x7ff00000, 0xfff80000, 0xfffff004, 0xfffff104 ];
const lower = [ 0, 1, 8, 16, 24, 64, 0xffffffff, 1, 0, 0, 8 ];
for (let i = 0; i < upper.length; i++) { words[i * 2] = lower[i]; words[i * 2 + 1] = upper[i]; }
const N = upper.length;
const singles = new Float32Array(16), bits = new Uint32Array(singles.buffer);
for (let i = 0; i < 4; i++) bits.set([ 0xffffffff - i, 0xff800001 + i, 0x7f800001 + i, 0x7fc00000 + i ], i * 4);

const isNaNs = (what, list, n) => {
  same(what + ' length', list.length, n);
  for (let i = 0; i < n; i++) {
    same(`${what} [${i}]`, list[i], NaN);
    same(`${what} [${i}] as text`, `${list[i]}`, 'NaN');
    same(`${what} [${i}] is itself`, list[i] === list[i], false);
    same(`${what} [${i}] as a key`, new Set([ NaN ]).has(list[i]), true);
  }
};

// into variables of all kinds
const last = (a, n) => { let x = 0; for (let i = 0; i < n; i++) x = a[i]; return x; };
const sum = (a, n) => { let x = 0; for (let i = 0; i < n; i++) x += a[i]; return x; };
const scaled = (a, n, k) => { let x = 1, y = 0; for (let i = 0; i < n; i++) { y = a[i] * k; x = y - x; } return [ x, y ]; };
const largest = (a, n) => { let x = -Infinity; for (let i = 0; i < n; i++) x = Math.max(x, a[i]); return x; };
const negated = (a, n) => { let x; for (let i = 0; i < n; i++) x = -a[i]; return x; };
const either = (a, n) => { let x = 0; for (let i = 0; i < n; i++) x = a[i] > 0 ? 1 : a[i]; return x; };
const each = a => { let x = 0; for (const y of a) x = y; return x; };
let shared = 0;
const captured = (a, n) => { for (let i = 0; i < n; i++) shared = a[i]; return () => shared; };
var global = 0;
for (let n = 1; n <= N; n++) {
  for (const [ name, f ] of Object.entries({ last, sum, largest, negated, either })) for (const x of [ f(doubles, n), f(singles, n) ]) same(`${name} of ${n}`, x, NaN);
  isNaNs('scaled', scaled(doubles, n, 2), 2); isNaNs('scaled', scaled(singles, n, -1), 2);
  same('captured', captured(doubles, n)(), NaN); same('captured', captured(singles, n)(), NaN);
  for (let i = 0; i < n; i++) global = doubles[i];
  same('global', global, NaN);
}
same('each', each(doubles.subarray(0, N)), NaN); same('each', each(singles), NaN);

// into plain arrays: over elements, growing, doubles next to ints, and rows
const copy = (to, from, n) => { for (let i = 0; i < n; i++) to[i] = from[i]; return to; };
const add = (to, from, n) => { for (let i = 0; i < n; i++) to[i] += from[i]; return to; };
const back = (to, from, n) => { for (let i = n - 1; i >= 0; i--) to[n - 1 - i] = from[i] + 1; return to; };
const pushed = (from, n) => { const to = []; for (let i = 0; i < n; i++) to.push(from[i]); return to; };
const rows = (to, from, n) => { for (let y = 0; y < 2; y++) for (let x = 0; x < n; x++) to[y][x] = from[x] - y; return to; };
for (const from of [ doubles, singles ]) {
  isNaNs('copy', copy(new Array(N).fill(1), from, N), N);
  isNaNs('growing copy', copy([], from, N), N);
  isNaNs('add', add(new Array(N).fill(1), from, N), N);
  isNaNs('back', back([], from, N), N);
  isNaNs('push', pushed(from, N), N);
  for (const row of rows([ new Array(N).fill(0), new Array(N).fill(0) ], from, N)) isNaNs('row', row, N);
  isNaNs('typed copy', copy(new Float64Array(N), from, N), N);
  isNaNs('typed copy', copy(new Float32Array(N), from, N), N);
  same('ints', copy(new Int32Array(N), from, N).join(), new Array(N).fill(0).join());
}

// an iteration that starts over keeps what it had
const stops = (a, list, n) => { let x = 0, seen = 0; for (let i = 0; i < n; i++) { x = a[i]; seen = list[i]; } return [ x, seen ]; };
const stopped = stops(doubles, [ 1, 2, 3, 'text', 5 ], 5);
same('stopped', stopped[0], NaN); same('stopped', stopped[1], 5);
const nested = (a, list) => { let x = 0, y = 0; for (let j = 0; j < 3; j++) { x = a[j]; for (let i = 0; i < 4; i++) { y = a[i + j]; if (list[i] === 'c') return [ x, y, j, i ]; } } return [ x, y ]; };
const both = nested(doubles, [ 'a', 'b', 'c', 'd' ]);
same('nested', both[0], NaN); same('nested', both[1], NaN); same('nested', both[3], 2);

// tests on them
const count = (a, n) => { let truthy = 0, less = 0, equal = 0, whole = 0; for (let i = 0; i < n; i++) { if (a[i]) truthy++; if (a[i] < 1 || a[i] >= 1) less++; if (a[i] === a[i]) equal++; whole += a[i] | 0; } return [ truthy, less, equal, whole ].join(); };
same('tests', count(doubles, N), '0,0,0,0'); same('tests', count(singles, 16), '0,0,0,0');

// outside of loops
const at = (a, i) => a[i];
for (let i = 0; i < N; i++) { same('element', at(doubles, i), NaN); same('element + 1', at(doubles, i) + 1, NaN); isNaNs('spread', [ ...doubles.subarray(i, i + 1) ], 1); }
isNaNs('Array.from', Array.from(singles), 16); isNaNs('map', Array.from(singles, x => x * 2), 16);

console.log('ok');
