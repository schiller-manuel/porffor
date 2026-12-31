// what is known of the range of big integers while compiling. every result has to reach both of its ends: when the range is
// too narrow, the comparison with an end is answered without looking. nothing below can be calculated while compiling
const is = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${got} instead of ${want}`); };
const run = JSON.parse('true');
const OPS = [ '+', '-', '*', '&', '|', '^', '<<', '>>', '/', '%' ], reached = OPS.map(() => 0);
let total = 0n;
const at = (n, r, low, high) => { total += r; if (low) reached[n] |= 1; if (high) reached[n] |= 2; };
const all = (want, what) => {
  is(total, want, `sum of ${what}`);
  total = 0n;
  reached.forEach((x, n) => { is(x, 3, `ends of ${OPS[n]}, ${what}`); reached[n] = 0; });
};

for (let a = 2n; run && a <= 5n; a++) for (let b = 2n; b <= 5n; b++) {
  let r = a + b; at(0, r, r <= 4n, r >= 10n); r = a - b; at(1, r, r <= -3n, r >= 3n); r = a * b; at(2, r, r <= 4n, r >= 25n); r = a & b; at(3, r, r <= 0n, r >= 5n);
  r = a | b; at(4, r, r <= 2n, r >= 7n); r = a ^ b; at(5, r, r <= 0n, r >= 7n); r = a << b; at(6, r, r <= 8n, r >= 160n); r = a >> b; at(7, r, r <= 0n, r >= 1n);
  r = a / b; at(8, r, r <= 0n, r >= 2n); r = a % b; at(9, r, r <= 0n, r >= 4n);
}
all(1352n, '2 to 5 and 2 to 5');
for (let a = 2n; run && a <= 5n; a++) for (let b = -5n; b <= -2n; b++) {
  let r = a + b; at(0, r, r <= -3n, r >= 3n); r = a - b; at(1, r, r <= 4n, r >= 10n); r = a * b; at(2, r, r <= -25n, r >= -4n); r = a & b; at(3, r, r <= 0n, r >= 5n);
  r = a | b; at(4, r, r <= -5n, r >= -1n); r = a ^ b; at(5, r, r <= -8n, r >= -1n); r = a << b; at(6, r, r <= 0n, r >= 1n); r = a >> b; at(7, r, r <= 8n, r >= 160n);
  r = a / b; at(8, r, r <= -2n, r >= 0n); r = a % b; at(9, r, r <= 0n, r >= 4n);
}
all(696n, '2 to 5 and -5 to -2');
for (let a = 2n; run && a <= 5n; a++) for (let b = -3n; b <= 4n; b++) {
  let r = a + b; at(0, r, r <= -1n, r >= 9n); r = a - b; at(1, r, r <= -2n, r >= 8n); r = a * b; at(2, r, r <= -15n, r >= 20n); r = a & b; at(3, r, r <= 0n, r >= 5n);
  r = a | b; at(4, r, r <= -3n, r >= 7n); r = a ^ b; at(5, r, r <= -8n, r >= 7n); r = a << b; at(6, r, r <= 0n, r >= 80n); r = a >> b; at(7, r, r <= 0n, r >= 40n);
  if (b !== 0n) { r = a / b; at(8, r, r <= -5n, r >= 5n); r = a % b; at(9, r, r <= 0n, r >= 3n); }
}
all(1106n, '2 to 5 and -3 to 4');
for (let a = -5n; run && a <= -2n; a++) for (let b = 2n; b <= 5n; b++) {
  let r = a + b; at(0, r, r <= -3n, r >= 3n); r = a - b; at(1, r, r <= -10n, r >= -4n); r = a * b; at(2, r, r <= -25n, r >= -4n); r = a & b; at(3, r, r <= 0n, r >= 5n);
  r = a | b; at(4, r, r <= -5n, r >= -1n); r = a ^ b; at(5, r, r <= -8n, r >= -1n); r = a << b; at(6, r, r <= -160n, r >= -8n); r = a >> b; at(7, r, r <= -2n, r >= -1n);
  r = a / b; at(8, r, r <= -2n, r >= 0n); r = a % b; at(9, r, r <= -4n, r >= 0n);
}
all(-1271n, '-5 to -2 and 2 to 5');
for (let a = -5n; run && a <= -2n; a++) for (let b = -5n; b <= -2n; b++) {
  let r = a + b; at(0, r, r <= -10n, r >= -4n); r = a - b; at(1, r, r <= -3n, r >= 3n); r = a * b; at(2, r, r <= 4n, r >= 25n); r = a & b; at(3, r, r <= -8n, r >= -2n);
  r = a | b; at(4, r, r <= -5n, r >= -1n); r = a ^ b; at(5, r, r <= 0n, r >= 7n); r = a << b; at(6, r, r <= -2n, r >= -1n); r = a >> b; at(7, r, r <= -160n, r >= -8n);
  r = a / b; at(8, r, r <= 0n, r >= 2n); r = a % b; at(9, r, r <= -4n, r >= 0n);
}
all(-847n, '-5 to -2 and -5 to -2');
for (let a = -5n; run && a <= -2n; a++) for (let b = -3n; b <= 4n; b++) {
  let r = a + b; at(0, r, r <= -8n, r >= 2n); r = a - b; at(1, r, r <= -9n, r >= 1n); r = a * b; at(2, r, r <= -20n, r >= 15n); r = a & b; at(3, r, r <= -7n, r >= 4n);
  r = a | b; at(4, r, r <= -5n, r >= -1n); r = a ^ b; at(5, r, r <= -8n, r >= 6n); r = a << b; at(6, r, r <= -80n, r >= -1n); r = a >> b; at(7, r, r <= -40n, r >= -1n);
  if (b !== 0n) { r = a / b; at(8, r, r <= -5n, r >= 5n); r = a % b; at(9, r, r <= -3n, r >= 0n); }
}
all(-1128n, '-5 to -2 and -3 to 4');
for (let a = -3n; run && a <= 4n; a++) for (let b = 2n; b <= 5n; b++) {
  let r = a + b; at(0, r, r <= -1n, r >= 9n); r = a - b; at(1, r, r <= -8n, r >= 2n); r = a * b; at(2, r, r <= -15n, r >= 20n); r = a & b; at(3, r, r <= 0n, r >= 5n);
  r = a | b; at(4, r, r <= -3n, r >= 7n); r = a ^ b; at(5, r, r <= -8n, r >= 7n); r = a << b; at(6, r, r <= -96n, r >= 128n); r = a >> b; at(7, r, r <= -1n, r >= 1n);
  r = a / b; at(8, r, r <= -1n, r >= 2n); r = a % b; at(9, r, r <= -3n, r >= 4n);
}
all(470n, '-3 to 4 and 2 to 5');
for (let a = -3n; run && a <= 4n; a++) for (let b = -5n; b <= -2n; b++) {
  let r = a + b; at(0, r, r <= -8n, r >= 2n); r = a - b; at(1, r, r <= -1n, r >= 9n); r = a * b; at(2, r, r <= -20n, r >= 15n); r = a & b; at(3, r, r <= -7n, r >= 4n);
  r = a | b; at(4, r, r <= -5n, r >= -1n); r = a ^ b; at(5, r, r <= -8n, r >= 6n); r = a << b; at(6, r, r <= -1n, r >= 1n); r = a >> b; at(7, r, r <= -96n, r >= 128n);
  r = a / b; at(8, r, r <= -2n, r >= 1n); r = a % b; at(9, r, r <= -3n, r >= 4n);
}
all(62n, '-3 to 4 and -5 to -2');
for (let a = -3n; run && a <= 4n; a++) for (let b = -3n; b <= 4n; b++) {
  let r = a + b; at(0, r, r <= -6n, r >= 8n); r = a - b; at(1, r, r <= -7n, r >= 7n); r = a * b; at(2, r, r <= -12n, r >= 16n); r = a & b; at(3, r, r <= -4n, r >= 4n);
  r = a | b; at(4, r, r <= -3n, r >= 7n); r = a ^ b; at(5, r, r <= -7n, r >= 7n); r = a << b; at(6, r, r <= -48n, r >= 64n); r = a >> b; at(7, r, r <= -24n, r >= 32n);
  if (b !== 0n) { r = a / b; at(8, r, r <= -4n, r >= 4n); r = a % b; at(9, r, r <= -3n, r >= 3n); }
}
all(302n, '-3 to 4 and -3 to 4');
for (let a = -3n; run && a <= 4n; a++) for (let b = 0n; b <= 6n; b++) {
  let r = a + b; at(0, r, r <= -3n, r >= 10n); r = a - b; at(1, r, r <= -9n, r >= 4n); r = a * b; at(2, r, r <= -18n, r >= 24n); r = a & b; at(3, r, r <= 0n, r >= 6n);
  r = a | b; at(4, r, r <= -3n, r >= 7n); r = a ^ b; at(5, r, r <= -8n, r >= 7n); r = a << b; at(6, r, r <= -192n, r >= 256n); r = a >> b; at(7, r, r <= -3n, r >= 4n);
  if (b !== 0n) { r = a / b; at(8, r, r <= -3n, r >= 4n); r = a % b; at(9, r, r <= -3n, r >= 4n); }
}
all(879n, '-3 to 4 and 0 to 6');
for (let a = -3n; run && a <= 4n; a++) for (let b = -6n; b <= 0n; b++) {
  let r = a + b; at(0, r, r <= -9n, r >= 4n); r = a - b; at(1, r, r <= -3n, r >= 10n); r = a * b; at(2, r, r <= -24n, r >= 18n); r = a & b; at(3, r, r <= -8n, r >= 4n);
  r = a | b; at(4, r, r <= -6n, r >= 4n); r = a ^ b; at(5, r, r <= -8n, r >= 7n); r = a << b; at(6, r, r <= -3n, r >= 4n); r = a >> b; at(7, r, r <= -192n, r >= 256n);
  if (b !== 0n) { r = a / b; at(8, r, r <= -4n, r >= 3n); r = a % b; at(9, r, r <= -3n, r >= 4n); }
}
all(263n, '-3 to 4 and -6 to 0');
for (let a = 0n; run && a <= 6n; a++) for (let b = -3n; b <= 4n; b++) {
  let r = a + b; at(0, r, r <= -3n, r >= 10n); r = a - b; at(1, r, r <= -4n, r >= 9n); r = a * b; at(2, r, r <= -18n, r >= 24n); r = a & b; at(3, r, r <= 0n, r >= 6n);
  r = a | b; at(4, r, r <= -3n, r >= 7n); r = a ^ b; at(5, r, r <= -8n, r >= 7n); r = a << b; at(6, r, r <= 0n, r >= 96n); r = a >> b; at(7, r, r <= 0n, r >= 48n);
  if (b !== 0n) { r = a / b; at(8, r, r <= -6n, r >= 6n); r = a % b; at(9, r, r <= 0n, r >= 3n); }
}
all(1664n, '0 to 6 and -3 to 4');
for (let a = -6n; run && a <= 0n; a++) for (let b = -3n; b <= 4n; b++) {
  let r = a + b; at(0, r, r <= -9n, r >= 4n); r = a - b; at(1, r, r <= -10n, r >= 3n); r = a * b; at(2, r, r <= -24n, r >= 18n); r = a & b; at(3, r, r <= -8n, r >= 4n);
  r = a | b; at(4, r, r <= -6n, r >= 4n); r = a ^ b; at(5, r, r <= -8n, r >= 7n); r = a << b; at(6, r, r <= -96n, r >= 0n); r = a >> b; at(7, r, r <= -48n, r >= 0n);
  if (b !== 0n) { r = a / b; at(8, r, r <= -6n, r >= 6n); r = a % b; at(9, r, r <= -3n, r >= 0n); }
}
all(-1682n, '-6 to 0 and -3 to 4');

// a result that is known can still be an error
const errors = [];
const note = (what, e) => { errors.push(`${what} ${e instanceof RangeError}`); };
for (let d = -1n; run && d <= 1n; d++) {
  try { if (0n / d !== 0n) note('wrong', null); } catch (e) { note('0 / d', e); }
  try { 0n % d; } catch (e) { note('0 % d', e); }
  try { is(5n % d, 0n, '5 % d'); } catch (e) { note('5 % d', e); }
  try { is(1n ** d, 1n, '1 ** d'); } catch (e) { note('1 ** d', e); }
}
is(errors.join(), '1 ** d true,0 / d true,0 % d true,5 % d true', 'errors');

// ranges that grow while a loop runs
const M64 = (1n << 64n) - 1n;
let p = 1n, steps = 0;
while (run && p < 1000000000000000000000n) { p *= 10n; steps++; }
is(steps, 21, 'powers of ten');
let low = 0n, flip = 1n, hash = 0xcbf29ce484222325n, bounded = 5n, most = 0n, largest = 0n;
for (let i = 0; run && i < 70; i++) {
  low = low * 2n - 1n;
  flip *= -5n;
  hash = (hash ^ BigInt(i)) * 0x100000001b3n & M64;
  if (hash > largest) largest = hash;
  bounded = bounded > 1000n ? bounded - 999n : bounded * 3n;
  if (bounded > most) most = bounded;
}
is(low, -1180591620717411303423n, 'down');
is(flip, 8470329472543003390683225006796419620513916015625n, 'signs');
is(hash >= 0n && hash <= M64 && largest > 1n << 63n, true, 'hash');
is(most, 2835n, 'up and down');
let up = 0n, turns = 0;
for (let i = 9007199254740990n; run && i < 9007199254740995n; i++) up += i;
for (let i = 3n; run && i > -4n; i -= 2n) turns += i < 0n ? 10 : 1;
is(up, 45035996273704960n, 'over 2 ** 53');
is(turns, 22, 'below 0');

// tests say something about what follows
const list = JSON.parse('["-9223372036854775809","-8","-7","-1","0","1","5","7","8","18446744073709551616"]').map(BigInt), few = [ 3n, -4n, 0n ];
let kinds = '';
for (const x of list) {
  const y = x < -7n ? -7n : x > 7n ? 7n : x;
  kinds += '0123456789abcde'[Number(y + 7n)];
  if (x === 5n) is(x * 3n, 15n, 'equal');
  if (!x) is(x + 1n, 1n, 'zero');
  if (x >= 8n) is(x > 7n && x !== 7n, true, 'at least 8');
    else is(x <= 7n && x !== 8n, true, 'at most 7');
  if (x !== 0n && x > -1n) is(x >= 1n, true, 'above 0');
}
is(kinds, '000678ceee', 'limits');
let missing = 0, small = 0;
for (let i = 0; run && i < 6; i++) {
  const x = few[i];
  if (x < 3n) { small++; is(x <= 0n, true, 'small'); }
    else if (x === undefined) missing++;
    else is(x >= 3n, true, 'not small');
  if (!(x >= 0n) && x !== undefined) is(x, -4n, 'not from 0');
}
is(`${small} ${missing}`, '2 3', 'elements that are missing');

// ranges that only meet or lie in each other, counts that differ
let answers = '', shifts = 0;
const compared = (a, b, c, d, e, f) => { answers += +a + 2 * +b + 4 * +c + 8 * +d + 16 * +e + 32 * +f + ' '; };
for (let a = 2n; run && a <= 5n; a += 3n) {
  for (let b = 5n; b <= 6n; b++) { compared(a < b, a <= b, a > b, a >= b, a === b, a !== b); compared(b < a, b <= a, b > a, b >= a, b === a, b !== a); }
  for (let b = 0n; b <= 7n; b += 7n) compared(a < b, a <= b, a > b, a >= b, a === b, a !== b);
  for (let b = 3n; b >= 1n; b--) for (const x of [ a - 8n, a ]) shifts |= (x >> b <= -3n) | (x >> b >= 2n) << 1 | (x << b <= -48n) << 2 | (x << b >= 40n) << 3;
}
is(answers, '35 44 35 44 44 35 26 26 35 44 44 35 ', 'comparisons');
is(shifts, 15, 'ends of shifts');

// conversions
let ends = 0;
for (const x of list) {
  const a = BigInt.asUintN(8, x), b = BigInt.asIntN(8, x), c = BigInt.asIntN(1, x), d = BigInt.asUintN(64, x), e = BigInt.asIntN(64, x), f = BigInt.asUintN(0, x);
  ends |= (a <= 0n) | (a >= 255n) << 1 | (b <= -8n) << 2 | (b >= 8n) << 3 | (c <= -1n) << 4 | (c >= 0n) << 5 | (d <= 0n) << 6 | (d >= M64) << 7 | (e <= -8n) << 8 | (e >= 9223372036854775807n) << 9 | (f === 0n) << 10;
}
is(ends, 2047, 'ends of asIntN and asUintN');
let others = '';
ends = 0;
for (const x of JSON.parse('["0","-129","127","128","-1",true,["255"],5,null]')) {
  let a, b;
  try { a = BigInt.asUintN(8, x); b = BigInt.asIntN(8, x); } catch (e) { others += `${x} ${e instanceof TypeError} `; continue; }
  ends |= (a <= 0n) | (a >= 255n) << 1 | (b <= -128n) << 2 | (b >= 127n) << 3;
  others += `${a} ${b} `;
}
is(`${ends} ${others}`, '15 0 0 127 127 127 127 128 -128 255 -1 1 1 255 -1 5 true null true ', 'ends for anything');
for (let n = 8; run && n > 5; n--) {
  for (const x of [ '-5', 7n ]) is(BigInt.asUintN(run << n, x) > 7n, x === '-5', 'a text or a big integer');
  is(BigInt.asUintN(n, 128n), n === 8 ? 128n : 0n, 'bits that differ');
}
let sum = 0, wrapped = 0n;
for (let i = -2; run && i < 3; i++) {
  const x = BigInt(i);
  is(x > -3n && x < 3n, true, 'from a number');
  is(BigInt(i > 0) <= 1n && BigInt(i > 0) >= 0n, true, 'from a boolean');
  sum += Number(x * x) + (x < 2 ? 100 : 0) + (x == 2 ? 1000 : 0) + (x == '-2' ? 10000 : 0) + (x === 2 ? 1e6 : 0);
  wrapped += BigInt.asUintN(4, x);
  is(~x < 1n, x > -2n, 'not');
  is(-x >= 2n, x === -2n, 'negative');
}
is(sum, 11410, 'with numbers');
is(wrapped, 32n, 'four bits');
console.log('ok');
