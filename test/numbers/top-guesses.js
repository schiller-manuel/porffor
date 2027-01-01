// loops at the top level of a program are written for the likely values first. where those aren't what comes, the rest of the
// program goes on in general, once
const fail = (what, got, want) => { throw new Error(`${what}: ${String(got)} instead of ${String(want)}`); };
const same = (what, got, want) => { if (!Object.is(got, want)) fail(what, got, want); };
const many = process.argv.length > 50 ? 1 : 40, log = [];
const any = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x;

// whole numbers until they aren't
const list = [];
for (let i = 0; i < many; i++) list.push(i);
let sum = 0;
for (let r = 0; r < 3; r++) for (let i = 0; i < many; i++) sum += list[i] * 2;
same('whole', sum, 4680);
list[many - 1] = 0.5;
sum = 0;
for (let r = 0; r < 3; r++) for (let i = 0; i < many; i++) sum += list[i] * 2;
same('half', sum, 4449);
list[many >> 1] = -0;
let least = -0;
for (let i = many >> 1; i < (many >> 1) + 1; i++) least += list[i];
same('zero', least, -0);

// too large to be exact
let large = 1;
for (let i = 0; i < 70; i++) large = large * 2 + 1;
same('large', large, 2361183241434822606847);
let product = 1;
for (let i = 0; i < many; i++) product *= -3;
same('product', product, 12157665459056929000);

// out of bounds
let missing = 0, outside = 0;
for (let i = 0; i < many + 3; i++) if (list[i] === undefined) missing++; else outside += list[i];
same('missing', missing, 3);
same('outside', outside, 721.5);
let gone = 0;
for (let i = 0; i <= many; i++) gone += list[i];
same('not a number', gone, NaN);

// numbers, then a text and something that is asked for its value: once
const mixed = any([ 1, 2, 3, 4, 5, 6, 7 ]);
let total = 0;
for (let r = 0; r < many; r++) for (const x of mixed) total += x;
same('mixed', total, 1120);
mixed[3] = { valueOf() { log.push('asked'); return 40; } };
total = 0;
for (let r = 0; r < 2; r++) for (const x of mixed) total += x;
same('asked', total, 128);
same('times', log.join(), 'asked,asked');
mixed[5] = '!';
total = 0;
for (let r = 0; r < 2; r++) for (let i = 0; i < mixed.length; i++) total = total + mixed[i];
same('text', total, '51!7123405!7');

// what functions see of a variable a loop changes
let seen = 0, steps = 0;
const look = () => { steps++; return seen; };
for (let i = 0; i < many; i++) { seen += list[i] * 4; if (look() !== seen) fail('seen', look(), seen); }
same('steps', steps, many);
same('sum seen', seen, 2886);
const reset = () => { seen = 0.25; };
for (let i = 0; i < 5; i++) { seen = seen + 1; if (i === 2) reset(); }
same('reset', seen, 2.25);

// caught in the middle, goes on with what was there
let round = 0, caught = 0;
for (; round < many; round++) {
  try {
    if (any(round) % 7 === 3) throw round;
    caught += list[round] ?? 0;
  } catch (e) { caught += e * 100; log.push(e); }
}
same('caught', caught, 12898.5);
same('rounds', round, many);
same('log', log.join(), 'asked,asked,asked,asked,3,10,17,24,31,38');

// other loops after the one where that happened are as they should be
const grid = [];
for (let y = 0; y < 9; y++) { grid.push([]); for (let x = 0; x < 9; x++) grid[y].push(x * y); }
let best = -1, at = '';
for (let y = 1; y < 8; y++) for (let x = 1; x < 8; x++) {
  const around = grid[y - 1][x] + grid[y + 1][x] + grid[y][x - 1] + grid[y][x + 1];
  if (around > best) { best = around; at = x + ':' + y; }
}
same('grid', best + at, '1967:7');
grid[3] = [ 1, 'b', , 4 ];
let odd = '';
for (let y = 2; y < 5; y++) for (let x = 0; x < 4; x++) odd += grid[y][x] + ';';
same('odd', odd, '0;2;4;6;1;b;undefined;4;0;4;8;12;');

// runs once, after all of that
let jobs = 0;
Promise.resolve().then(() => { if (++jobs !== 1 || total.length < 5) throw new Error('job'); console.log('job', jobs); });
setTimeout(() => { if (jobs !== 1) throw new Error('timer'); console.log('timer', jobs); }, 1);
let after = 0;
for (let i = 0; i < many; i++) after += any(i % 5 === 4 ? 'x' : 1) === 'x' ? 10 : 1;
same('after', after, 112);
console.log(sum, large, missing, odd, at);
