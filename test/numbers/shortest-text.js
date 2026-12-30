// the shortest digits that give the same number again: each group as one number, taken from Node

const same = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${actual} instead of ${expected}`); };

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
const add = x => {
  if (x !== x || x - x !== 0) return;
  const text = String(x);
  if (Number(text) !== x) throw new Error(`${text} is not ${x.toExponential(20)}`);
  addText(text);
};
const near = x => {
  f64[0] = x;
  const high = u32[1], low = u32[0];
  for (let i = -2; i <= 2; i++) {
    const at = low + i, y = fromBits(high + Math.floor(at / 4294967296) >>> 0, at >>> 0);
    add(y);
    add(-y);
  }
};
const group = (expected, what) => {
  same(hash, expected, what);
  hash = 0;
};

for (let i = 0; i < 20000; i++) add(fromBits(random(), random()));
group(299270408, 'any bits');
for (let i = 0; i < 10000; i++) add(fromBits(random() % 0x4000000 + 0x3e000000, random()));
group(950738439, 'any bits, not far from 1');

for (let e = -1074; e < 1024; e++) near(2 ** e);
group(946535009, 'powers of two and what is next to them');
for (let e = -323; e < 309; e++) near(Number(`1e${e}`));
group(-97430757, 'powers of ten and what is next to them');
for (let i = 0; i < 300; i++) {
  add(fromBits(0, i));
  add(fromBits(random() % 0x100000, random()));
  add(fromBits(0x100000, i));
}
group(1601749743, 'the smallest numbers');

for (const x of [ 1e-7, 1e-6, 1e-5, 1, 1e6, 1e7, 1e8, 1e9, 1e14, 1e15, 1e16, 1e17, 1e20, 1e21, 1e22, 2 ** 31, 2 ** 32, 2 ** 53, 2 ** 63, 2 ** 64, 123456789012345680000 ]) {
  near(x);
  for (let k = -20; k <= 20; k++) for (const step of [ 1, 0.5, 0.01, 1e-6, 1e-7 ]) { add(x + k * step); add(x * (1 + k * step)); }
}
group(-1458711054, 'where the form changes');
for (let places = 1, tens = 10; places < 10; places++, tens *= 10) {
  for (let i = 0; i < 300; i++) {
    add(i / tens);
    add(random() % 1000000 / tens);
    add(-(random() * 1000 + i) / tens);
  }
}
group(1956327338, 'few places');
for (let i = 0; i < 3000; i++) add(Math.floor(fromBits(random() % 0x4000000 + 0x3ff00000, random())));
group(1936231540, 'whole numbers');

const list = [
  0, -0, 5e-324, 2.2250738585072014e-308, 2.225073858507201e-308, 1.7976931348623157e308, 1e-7, 9.999999999999997e-7, 0.000001, 0.0000012345678901234567,
  0.00001, 0.1, 0.30000000000000004, 1 / 3, 9.5367431640625e-7, 65.5, 1.5, 12345678.5, 99999999.999999, 100000000.000001, 123456789.12345679,
  1700000000123.456, 999999999999999.9, 1000000000000000.1, 9007199254740991, 9007199254740992, 9007199254740994, 123456789012345680000, 999999999999999900000, 1e21, -1e21, 1.5e300
];
const text = '0,0,5e-324,2.2250738585072014e-308,2.225073858507201e-308,1.7976931348623157e+308,1e-7,9.999999999999997e-7,0.000001,0.0000012345678901234567,'
  + '0.00001,0.1,0.30000000000000004,0.3333333333333333,9.5367431640625e-7,65.5,1.5,12345678.5,99999999.999999,100000000.000001,123456789.12345679,'
  + '1700000000123.456,999999999999999.9,1000000000000000.1,9007199254740991,9007199254740992,9007199254740994,123456789012345680000,999999999999999900000,1e+21,-1e+21,1.5e+300';
same(String(list), text, 'join');
same(JSON.stringify(list), `[${text}]`, 'JSON');
same(JSON.stringify(list.map(x => ({ x }))), `[{"x":${text.replaceAll(',', '},{"x":')}}]`, 'JSON of objects');
let sum = '', joined = '';
for (const x of list) {
  sum += `${x},`;
  joined = joined + '<' + x + '>';
}
same(sum, text + ',', 'sum');
same(joined, `<${text.replaceAll(',', '><')}>`, 'texts around numbers');
same(list.map(x => x.toExponential()).join(), '0e+0,0e+0,5e-324,2.2250738585072014e-308,2.225073858507201e-308,1.7976931348623157e+308,1e-7,9.999999999999997e-7,1e-6,1.2345678901234567e-6,'
  + '1e-5,1e-1,3.0000000000000004e-1,3.333333333333333e-1,9.5367431640625e-7,6.55e+1,1.5e+0,1.23456785e+7,9.9999999999999e+7,1.00000000000001e+8,1.2345678912345679e+8,'
  + '1.700000000123456e+12,9.999999999999999e+14,1.0000000000000001e+15,9.007199254740991e+15,9.007199254740992e+15,9.007199254740994e+15,1.2345678901234568e+20,9.999999999999999e+20,1e+21,-1e+21,1.5e+300', 'toExponential');

console.log('ok');
