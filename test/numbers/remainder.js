const failed = [];
const same = (got, want, what) => { if (!Object.is(got, want)) failed.push(`${what}: ${Object.is(got, -0) ? '-0' : got}, not ${Object.is(want, -0) ? '-0' : want}`); };
const any = [ x => x, x => x ][Date.now() > 0 ? 0 : 1];
// the remainder digit by digit, exact for all numbers
const exact = (a, b) => {
  if (a !== a || b !== b || b === 0 || Math.abs(a) === Infinity) return NaN;
  if (Math.abs(b) === Infinity || a === 0) return a;
  const y = Math.abs(b);
  let x = Math.abs(a);
  while (x >= y) {
    let part = y;
    while (part <= x / 2) part *= 2;
    x -= part;
  }
  return a < 0 ? -x : x;
};
const numbers = [ 0, -0, 1, -1, 2, 3, 5.5, 0.1, 0.3, -0.7, 1e7, 99999999999999, 2147483647, 2147483648, -2147483648, 4294967296, 9007199254740991, 9007199254740992, 9007199254740994, 1e300, 5e-324, 2.2250738585072014e-308, 1.7976931348623157e308, Infinity, -Infinity, NaN, 9223372036854775807, 18446744073709551616, 4503599627370496.5, 1e-10 ];
for (const a of numbers) for (const b of numbers) {
  same(any(a) % any(b), exact(a, b), `${a} % ${b}`);
  let c = any(a); c %= any(b);
  same(c, exact(a, b), `${a} %= ${b}`);
}
let seed = 12345;
const next = () => seed = (seed * 16807) % 2147483647;
for (let i = 0; i < 20000; i++) {
  const b = (next() + 1) / [ 1, 1000, 1e6, 0.001 ][i & 3], n = next() % 1e5;
  // next to a multiple
  for (const a of [ b * n, b * n * (1 + 2 ** -52), b * n * (1 - 2 ** -53), -b * n ]) same(any(a) % any(b), exact(a, b), `${a} % ${b}`);
}
const constants = [ [ 3, x => x % 3 ], [ 7, x => x % 7 ], [ 10, x => x % 10 ], [ 1000, x => x % 1000 ], [ 65521, x => x % 65521 ], [ 1000003, x => x % 1000003 ], [ 1e7, x => x % 1e7 ], [ 2147483647, x => x % 2147483647 ], [ 4294967295, x => x % 4294967295 ], [ 0.1, x => x % 0.1 ], [ 1024, x => x % 1024 ], [ -7, x => x % -7 ] ];
for (const [ b, by ] of constants) {
  for (const a of numbers) same(by(any(a)), exact(a, b), `${a} % the constant ${b}`);
  for (let i = 0; i < 3000; i++) {
    const a = b * Math.floor(next() * [ 1e-6, 1, 1000, 4194304 ][i & 3]);
    for (const x of [ a, a - 1, a + 1, a * (1 + 2 ** -52), a * (1 - 2 ** -53), a + 0.5, -a ]) same(by(any(x)), exact(x, b), `${x} % the constant ${b}`);
  }
}
const digits = any([ 1234567, 7654321, 9999999 ]);
let carry = 0;
const product = [];
for (let i = 2; i >= 0; i--) { const t = digits[i] * 9999999 + carry; product.unshift(t % 1e7 | 0); carry = t / 1e7 | 0; }
same(product.join(), '6419754,2345677,1', 'long multiplication');
let steps = 0;
for (let i = -20; i < 20; i++) if (i % 4 === 0) steps++;
same(steps, 10, 'multiples');
same(-4 % 2, -0, 'constants');
if (failed.length > 0) throw new Error(failed.length + ' differences:\n' + failed.slice(0, 20).join('\n'));
console.log('remainder ok');
