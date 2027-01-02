// variables of a module that its loops use, while the loops wait for something
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': ' + String(a) + ' instead of ' + String(b)); };
const n = process.argv.length + 8; // 10
const later = (x, ms) => new Promise(done => ms ? setTimeout(() => done(x), ms) : done(x));

let sum = 0, text = '', last;
for (let i = 0; i < n; i++) {
  sum += await later(i, i & 1);
  text += await i;
  last = { i, sum };
}
eq(sum, 45, 'sum');
eq(text, '0123456789', 'text');
eq(last.i, 9, 'last');
eq(last.sum, 45, 'sum in the last');

// changed by what runs while the loop waits
let seen = 0, rounds = 0;
const timer = setInterval(() => { seen++; }, 1);
while (seen < 3) { rounds++; await later(0, 1); }
clearInterval(timer);
if (rounds < 1 || seen < 3) throw new Error('timer: ' + rounds + ' ' + seen);

// read by a function, changed only here
let at = 0;
const where = () => at;
const places = [];
for (at = 1; at < n; at *= 2) {
  await null;
  places.push(where(), at);
}
eq(places.join(), '1,1,2,2,4,4,8,8', 'places');
eq(where(), 16, 'after the loop');

// a loop over what comes later
async function* parts(k) { for (let i = 0; i < k; i++) { await null; yield 'p' + i; } }
let joined = '', count = 0, big = 0n;
for await (const p of parts(n)) {
  if (count === 7) break;
  joined += p;
  count++;
  big = big * 3n + BigInt(count);
}
eq(joined, 'p0p1p2p3p4p5p6', 'joined');
eq(count, 7, 'count');
eq(big, 1636n, 'big');

// what is thrown inside ends the loop, the variables keep what they had
let tries = 0, got = null, tried = 0;
for (; tries < n; tries++) {
  try {
    tried = tries * 2;
    await (tries === 4 ? Promise.reject(new RangeError('four')) : later(tries, 0));
  } catch (e) {
    got = e;
    break;
  }
}
eq(tries, 4, 'tries');
eq(tried, 8, 'tried');
eq(got instanceof RangeError && got.message, 'four', 'got');

// two loops with the same variable, the second one starts where the first one ended
let k = 0, total = 0;
while (k < n) { total += k++; if (k === 3) await null; }
do { total += k--; } while (k > 0);
eq(k, 0, 'k');
eq(total, 100, 'total');

// used before its declaration inside a loop
let early = '';
for (let i = 0; i < 2; i++) {
  try { early += typeof notYet; } catch (e) { early += e.name; }
  await null;
}
let notYet = n;
for (let i = 0; i < 2; i++) notYet += i;
eq(early, 'ReferenceErrorReferenceError', 'early');
eq(notYet, 11, 'not yet');

export const all = sum + total + notYet;
eq(all, 156, 'all');
console.log('ok');
