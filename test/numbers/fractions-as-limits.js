// constants with a fraction and huge ones, where the code around them works with integers
const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${got}, want ${want}`);
};
const read = text => JSON.parse(process.argv.length > 0 ? text : '[]');
const whole = read('[1, 0, 30, -7, 9007199254740991, -9007199254740991, 4294967296]');
const mixed = read('[1, 0.5, 30, -1.5, 1e300, -1e300, null]');

const below = (v, n) => { let t = 0; for (let i = 0; i < n; i++) { const x = v[i % v.length]; if (x < 0.5) t += x; } return t; };
const above = (v, n) => { let t = 0; for (let i = 0; i < n; i++) { const x = v[i % v.length]; if (x > -0.5) t = (t + x) % 1000; } return t; };
const down = (from, by) => { let n = 0, x = from; while (x > 0.5) { x = x - by; n++; } return n * 1000 + x; };
const either = (v, n) => { let t = 0; for (let i = 0; i < n; i++) t += Math.ceil(v[i % v.length] || 1e300) > 5 ? 1 : 0; return t; };
const least = (v, n) => { let t = 0; for (let i = 0; i < n; i++) t += Math.floor(v[i % v.length] || -1e300) < -5 ? 1 : 0; return t; };
const endless = (v, n) => { let t = 0; for (let i = 0; i < n; i++) t += Math.round(v[i % v.length] || Infinity) > 5 ? 1 : 0; return t; };
const bits = (v, n) => { let t = 0; for (let i = 0; i < n; i++) t = (t + v[i % v.length]) | -1.5; return t; };
const masked = (v, n) => { let t = 0; for (let i = 0; i < n; i++) t += (v[i % v.length] ^ 2.5) & 7.9; return t; };
// integers never are one of these
const half = (a, b) => { a = +a; let n = b | a; n -= a ^ b; return 0.5 !== n ? n : (n | a); };
const minus = (a, b) => { a = a | 0; let n = b | 0; n -= a; n -= b & 7; return n === -1.5 ? (a | n) : n; };
const both = (a, b) => { a = +a; b = +b; const n = (b | 0) * 3 - (a | 0) * 5; if (n === 0.5) return n ^ a; if (n === 1.5) return b & n; return n; };

for (let round = 0; round < 3; round++) {
  check('below, whole', below(whole, 14), -18014398509481996);
  check('below, mixed', below(mixed, 6), -1e300);
  check('above, whole', above(whole, 14), 636);
  check('above, mixed', above(mixed, 4), 31.5);
  check('down, whole', down(10, 3), 3998);
  check('down, mixed', down(10, 0.75), 13000.25);
  check('either', either(whole, 14) * 100 + either(mixed, 14), 806);
  check('least', least(whole, 14) * 100 + least(mixed, 14), 604);
  check('endless', endless(whole, 14) * 100 + endless(mixed, 14), 806);
  check('bits', bits(whole, 14) * 100 + bits(mixed, 14), -101);
  check('masked', masked(whole, 14) * 100 + masked(mixed, 14), 4440);
  check('half', half(whole[0], whole[2]) + half(whole[3], mixed[1]), 0);
  check('minus', minus(whole[0], whole[2]) * 100 + minus(whole[3], mixed[1]), 2307);
  check('both', both(whole[0], whole[2]) * 100 + both(whole[3], mixed[1]), 8535);
}
