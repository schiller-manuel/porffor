// loops at the top level of a program, whose variables are used nowhere else, by functions as well, changed by them
const any = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x;
const eq = (is, want, what) => { if (!Object.is(is, want)) throw new Error(`${what}: ${String(is)} instead of ${String(want)}`); };
const rounds = any(10), list = any([ { a: 1 }, { a: 2 }, { a: 3 } ]);

// nobody else's
let sum = 0, odd = 0, text = '';
var i, last;
for (i = 0; i < rounds; i++) {
  const x = list[i % 3];
  sum += x.a;
  if (x.a & 1) odd++;
  text += x.a;
  last = x;
}
eq(sum, 19, 'sum'); eq(odd, 7, 'odd'); eq(text, '1231231231', 'text'); eq(i, 10, 'i'); eq(last, list[0], 'last');

// read by a function, which has to see each value
let count = 0;
const seen = [], look = () => { seen.push(count); };
for (let k = 0; k < rounds; k += 3) { count += k; look(); }
eq(seen.join(), '0,3,9,18', 'seen'); eq(count, 18, 'count');

// changed by a function
let turns = 0, all = 0;
const turn = () => { turns++; };
for (let k = 0; k < rounds; k++) { turn(); all += turns; if (turns > 7) turns = 0; }
eq(turns, 2, 'turns'); eq(all, 39, 'all');

// what a handler sees
let step = 0, caught = '';
for (let k = 0; k < rounds; k++) {
  try {
    step = k;
    if (k % 4 === 1) throw new Error('' + k);
    step = -k;
  } catch (e) { caught += `${step}=${e.message} `; }
}
eq(caught, '1=1 5=5 9=9 ', 'caught'); eq(step, 9, 'step');

// used before its declaration
let early = '';
for (let k = 0; k < any(2); k++) { try { early += late; } catch (e) { early += e.name; } }
let late = any(5);
for (let k = 0; k < any(2); k++) late += k;
eq(early, 'ReferenceErrorReferenceError', 'early'); eq(late, 6, 'late');
for (let k = 0; k < any(2); k++) { eq(begun, k ? 1 : undefined, 'begun'); begun = 1; }
var begun;

// without a round, left early, with a loop inside and one around
let none = any('none'), first = null, pairs = 0;
for (let k = 0; k < any(0); k++) none = k;
for (const x of list) { if (x.a > 1) { first = x; break; } }
outer: for (let a = 0; a < rounds; a++) for (let b = 0; b < rounds; b++) { if (b > a) continue outer; if (a + b > 12) break outer; pairs += a * b; }
eq(none, 'none', 'none'); eq(first, list[1], 'first'); eq(pairs, 371, 'pairs');

// changed between loops, and by what runs later
let again = any(1), later = 0;
while (again < 100) again *= 3;
again = -again;
do again += 50; while (again < 0);
eq(again, 7, 'again');
for (let k = 0; k < rounds; k++) { later += k; Promise.resolve().then(() => { later++; }); }
eq(later, 45, 'later');
setTimeout(() => { eq(later, 55, 'later at the end'); console.log('ok'); });
