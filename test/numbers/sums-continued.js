// sums of which only the low 32 bits count, until the general version takes over and needs all of them
const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(name + ': got ' + got + ', want ' + want);
};

const out = [ 0, 0 ], table = [ 10, 20, 30, 40 ];
const a = [], b = [], c = [], list = [];
for (let i = 0; i < 20; i++) { a[i] = i * 3; b[i] = i * 5; c[i] = -i; list[i] = i & 3; }
const compared = k => { const s = a[k] + b[k]; out[0] = s | 0; const x = list[k]; return s >= 0 ? (s + x) | 0 : -1; };
const added = k => { const s = a[k] + b[k]; out[0] = s | 0; const x = list[k]; return ((s + x) | 0) + (table[x] | 0); };
const subtracted = k => { const s = a[k] - c[k]; out[0] = s | 0; const x = list[k]; return ((s - x) | 0) + (table[x] | 0); };
const twice = k => { const s = a[k] + b[k]; out[0] = s | 0; const x = list[k], t = s + x; out[1] = t | 0; const y = list[k + 1]; return t < 0 ? -1 : ((t + y) | 0) + (table[y] | 0); };
const run = k => [ compared(k), added(k), subtracted(k), twice(k), ...out ].join();

let n = 0;
for (let i = 0; i < 18; i++) n += compared(i) + added(i) + subtracted(i) + twice(i);
check('small', n, 5671);
a[7] = 2147483647; b[7] = 1; c[7] = -1;
const want = [ '-2147483647,-2147483627,2147483667,-2147483637,-2147483648,-2147483647', '-2147483648,-2147483648,2147483647,-2147483638,-2147483648,-2147483648',
  '-2147483646,-2147483646,2147483645,-2147483636,-2147483648,-2147483646', '0,0,0,10,-2147483648,0', '0,0,0,10,-2147483648,0' ];
[ 1, .75, 2.5, NaN, 1e300 ].forEach((x, i) => {
  list[7] = x;
  check(x, run(7), want[i]);
});
list.length = 7;
check('past the end', run(7), '0,0,0,0,-2147483648,0');

// here nothing in the first version asks for more than the low bits
const texts = [], p = [], q = [];
for (let i = 0; i < 20; i++) { p[i] = i * 3; q[i] = i * 5; texts[i] = i; }
const negative = k => { const s = p[k] + q[k]; out[0] = s | 0; const x = texts[k]; if (!(s >= 0)) return -1; return ((s | 0) + x) | 0; };
for (let i = 0; i < 20; i++) check('sum ' + i, negative(i), i * 9);
texts.length = 5;
p[7] = 2147483647; q[7] = 1;
check('positive', negative(7), 0);
