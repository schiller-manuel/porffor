// bitwise operators wrap any number to 32 bits: not finite, out of the range of an i64, with a fraction
const check = (name, got, want) => {
  if (got !== want) throw new Error(name + ': got ' + got + ', want ' + want);
};

const values = [
  NaN, Infinity, -Infinity, 0, -0, 5e-324, 0.5, -0.5, 1.9, -1.9,
  2147483647, 2147483647.9, 2147483648, -2147483648, -2147483648.9, -2147483649,
  4294967295, 4294967296, 4294967297.5, -4294967297.5, 9007199254740991, -9007199254740991,
  9223372036854775807, 9223372036854777856, -9223372036854775808, -9223372036854777856,
  18446744073709551616, 36893488147419111424, 1e20, -1e20, 9671406556917035545198592, 1e300, -1e300
];
const want = [
  0, 0, 0, 0, 0, 0, 0, 0, 1, -1,
  2147483647, 2147483647, -2147483648, -2147483648, -2147483648, 2147483647,
  -1, 0, 1, -1, -1, 1,
  0, 2048, 0, -2048,
  0, 8192, 1661992960, -1661992960, -2147483648, 0, 0
];

const or = x => x | 0;
const not = x => ~x;
const unsigned = x => x >>> 0;
const left = x => x << 1;
const right = x => x >> 1;
const by = x => 1 << x;
const imul = x => Math.imul(x, 3);
const clz = x => Math.clz32(x);
const int32 = new Int32Array(1), uint8 = new Uint8Array(1);
for (let i = 0; i < values.length; i++) {
  const x = values[i], y = want[i], u = y < 0 ? y + 4294967296 : y;
  check(x + ' | 0', or(x), y);
  check('~' + x, not(x), -1 - y);
  check(x + ' >>> 0', unsigned(x), u);
  check(x + ' << 1', left(x), y * 2 < -2147483648 ? y * 2 + 4294967296 : y * 2 > 2147483647 ? y * 2 - 4294967296 : y * 2);
  check(x + ' >> 1', right(x), Math.floor(y / 2));
  check('1 << ' + x, by(x), by(u % 32));
  check('imul of ' + x, imul(x), imul(y));
  check('clz32 of ' + x, clz(x), u === 0 ? 32 : 31 - Math.floor(Math.log2(u)));
  int32[0] = x;
  check(x + ' in an Int32Array', int32[0], y);
  uint8[0] = x;
  check(x + ' in a Uint8Array', uint8[0], u % 256);
}

const mix = (a, h) => { for (let i = 0; i < a.length; i++) h = (h << 5) - h + (a[i] | 0) | 0; return h; };
const xor = (a, h) => { for (let i = 0; i < a.length; i++) h ^= a[i]; return h; };
const copy = (a, b) => { for (let i = 0; i < a.length; i++) b[i] = a[i]; return b.join(' '); };
check('mix', mix(values, 1), mix(want, 1));
check('mix of a Float64Array', mix(new Float64Array(values), 1), mix(want, 1));
check('xor', xor(values, 1), xor(want, 1));
check('xor of a Float64Array', xor(new Float64Array(values), 1), xor(want, 1));
check('copy', copy(values, new Int32Array(values.length)), want.join(' '));
check('copy of a Float64Array', copy(new Float64Array(values), new Int32Array(values.length)), want.join(' '));
