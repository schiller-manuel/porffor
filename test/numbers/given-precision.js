// toPrecision, toExponential and toFixed: what is asked for, and all kinds of numbers (each group as one number, taken from Node)
const cut = String(Date.now()).slice(99), num = x => Number(cut + x);
const same = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${actual} instead of ${expected}`); };
const attempt = f => { try { return f(); } catch (e) { return e.name; } };

const precision = x => [ x.toPrecision(1), x.toPrecision(3), x.toPrecision(7), x.toPrecision(16), x.toPrecision(17), x.toPrecision(18), x.toPrecision(21) ].join(' ');
same(precision(num(1234.5678)), '1e+3 1.23e+3 1234.568 1234.567800000000 1234.5678000000000 1234.56780000000003 1234.56780000000003383', 'precision');
same(precision(num(-0.000001255)), '-0.000001 -0.00000126 -0.000001255000 -0.000001255000000000000 -0.0000012550000000000001 -0.00000125500000000000005 -0.00000125500000000000005438', 'precision of a small one');
same(precision(num(2.5)), '3 2.50 2.500000 2.500000000000000 2.5000000000000000 2.50000000000000000 2.50000000000000000000', 'precision of one in the middle');
same(precision(num(999.9995)), '1e+3 1.00e+3 999.9995 999.9995000000000 999.99950000000001 999.999500000000012 999.999500000000011823', 'precision of one that gets another digit');
same(precision(num(0)) + precision(num(-0)), '0 0.00 0.000000 0.000000000000000 0.0000000000000000 0.00000000000000000 0.000000000000000000000 0.00 0.000000 0.000000000000000 0.0000000000000000 0.00000000000000000 0.00000000000000000000', 'precision of 0');
same(precision(num(1e21)), '1e+21 1.00e+21 1.000000e+21 1.000000000000000e+21 1.0000000000000000e+21 1.00000000000000000e+21 1.00000000000000000000e+21', 'precision of a large one');
same(precision(num(5e-324)), '5e-324 4.94e-324 4.940656e-324 4.940656458412465e-324 4.9406564584124654e-324 4.94065645841246544e-324 4.94065645841246544177e-324', 'precision of the smallest one');
same(precision(num('Infinity')) + precision(num('-Infinity')) + precision(num('?')), 'Infinity Infinity Infinity Infinity Infinity Infinity Infinity-Infinity -Infinity -Infinity -Infinity -Infinity -Infinity -InfinityNaN NaN NaN NaN NaN NaN NaN', 'precision of none');
const exponential = x => [ x.toExponential(0), x.toExponential(2), x.toExponential(6), x.toExponential(16), x.toExponential(17), x.toExponential(), x.toExponential(undefined) ].join(' ');
same(exponential(num(1234.5678)), '1e+3 1.23e+3 1.234568e+3 1.2345678000000000e+3 1.23456780000000003e+3 1.2345678e+3 1.2345678e+3', 'exponential');
same(exponential(num(-0.00995)), '-1e-2 -9.95e-3 -9.950000e-3 -9.9500000000000005e-3 -9.95000000000000051e-3 -9.95e-3 -9.95e-3', 'exponential of a small one');
same(exponential(num(0)) + exponential(num('?')), '0e+0 0.00e+0 0.000000e+0 0.0000000000000000e+0 0.00000000000000000e+0 0e+0 0e+0NaN NaN NaN NaN NaN NaN NaN', 'exponential of 0');
const fixed = x => [ x.toFixed(0), x.toFixed(1), x.toFixed(2), x.toFixed(20), x.toFixed(), x.toFixed(undefined), x.toPrecision(), x.toPrecision(undefined) ].join(' ');
same(fixed(num(1.255)), '1 1.3 1.25 1.25499999999999989342 1 1 1.255 1.255', 'fixed');
same(fixed(num(-1e21)), '-1e+21 -1e+21 -1e+21 -1e+21 -1e+21 -1e+21 -1e+21 -1e+21', 'fixed of a large one');

// how many is only known as it is done
const digits = [ 1, 2, 12, 100, 0, -1, 101, 2 ** 31 - 1 ].map(x => num(x) | 0);
const all = (x, n) => [ attempt(() => x.toPrecision(n).slice(0, 20)), attempt(() => x.toExponential(n).slice(0, 20)), attempt(() => x.toFixed(n).slice(0, 20)) ].join(' ');
same(digits.map(n => all(num(12.345), n)).join(), '1e+1 1.2e+1 12.3,12 1.23e+1 12.35,12.3450000000 1.234500000000e+1 12.345000000000,12.34500000000000063 1.234500000000000063 12.34500000000000063,RangeError 1e+1 12,RangeError RangeError RangeError,RangeError RangeError RangeError,RangeError RangeError RangeError', 'as many as asked for');
same(digits.map(n => all(num('?'), n)).join(), 'NaN NaN NaN,NaN NaN NaN,NaN NaN NaN,NaN NaN NaN,NaN NaN NaN,NaN NaN RangeError,NaN NaN RangeError,NaN NaN RangeError', 'as many as asked for of NaN');
const others = (x, n) => [ attempt(() => x.toPrecision(n)), attempt(() => x.toExponential(n)), attempt(() => x.toFixed(n)) ].join(' ');
same([ 2.9, '3', null, [ 4 ], '?' ].map(n => others(num(7.0625), cut ? 1 : n)).join(), '7.1 7.06e+0 7.06,7.06 7.063e+0 7.063,RangeError 7e+0 7,7.063 7.0625e+0 7.0625,RangeError 7e+0 7', 'other values');
same([ attempt(() => num(1).toFixed(101)), attempt(() => num(1).toPrecision(0)), attempt(() => num(1).toPrecision(101)), attempt(() => num(1).toExponential(-1)) ].join(), 'RangeError,RangeError,RangeError,RangeError', 'too many');
const order = [], say = (x, name) => ({ valueOf: () => { order.push(name); return x; } });
same(attempt(() => num(1.5).toPrecision(say(3, 'digits'))) + attempt(() => Number.prototype.toPrecision.call('1', say(3, 'never'))) + order, '1.50TypeErrordigits', 'who is asked');

const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
const fromBits = (high, low) => { u32[0] = low; u32[1] = high; return f64[0]; };
let a = 123456789, b = 362436069;
const random = () => {
  const t = a ^ a << 11;
  a = b;
  b = b ^ b >>> 19 ^ t ^ t >>> 8;
  return b >>> 0;
};
let hash = 0;
const addText = text => { for (let i = 0; i < text.length; i++) hash = Math.imul(hash, 31) + text.charCodeAt(i) | 0; };
const add = (x, n) => {
  addText(x.toPrecision(n));
  addText(x.toExponential(n - 1));
  addText(x.toFixed(n - 1));
};
const some = x => { for (const n of [ 1, 2, 3, 6, 12, 15, 16, 17, 18 ]) add(x, n); };
const group = (expected, what) => {
  same(hash, expected, what);
  hash = 0;
};

for (let i = 0; i < 4000; i++) add(fromBits(random() % 0x7ff00000, random()), random() % 20 + 1);
group(-1047378483, 'any bits');
for (let i = 0; i < 8000; i++) add(fromBits(random() % 0x8000000 + 0x3c000000, random()), random() % 18 + 1);
group(-1203566991, 'any bits, not far from 1');
for (let i = 0; i < 200; i++) add(-fromBits(random() % 0x4000000 + 0x3e000000, random()), i % 100 + 1);
group(220147735, 'many digits');
for (let e = -40; e < 40; e++) {
  const x = Number(`1e${e}`), high = (f64[0] = x, u32[1]), low = u32[0];
  for (let k = -2; k < 3; k++) if (low + k >= 0 && low + k < 2 ** 32) some(fromBits(high, low + k));
}
group(2007329287, 'powers of ten and what is next to them');
for (let i = 0; i < 3000; i++) add((random() % 100000 * 2 + 1) / 2 ** (random() % 20), random() % 12 + 1);
group(880461739, 'in the middle');
for (let i = 0; i < 3000; i++) add(random() % 1000000 / 10 ** (random() % 10), random() % 12 + 1);
group(799798739, 'decimal fractions');
for (let i = 0; i < 3000; i++) add((random() % 100000 * 10 + 5) * 10 ** (random() % 18), random() % 17 + 1);
group(-843529471, 'whole numbers with zeros');
for (let places = 1; places < 18; places++) { some(10 ** places - 1); some(1 - 10 ** -places); some(10 ** places - 0.5); }
group(-1735415558, 'many nines');
