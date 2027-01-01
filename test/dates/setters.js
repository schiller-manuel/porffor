// setters look at the date first, then convert what they are given
const n = process.argv.length; // 2, only known when it runs
let failed = 0, log = '';
const check = (name, got, want) => {
  if (Object.is(got, want)) return;
  failed++;
  console.log(`${name}: got ${got}, expected ${want}`);
};
const thrown = f => { try { return String(f()); } catch (e) { return e.name; } };

const date = new Date(n), broken = new Date(NaN);
const clearing = { valueOf() { log += 'c'; date.setTime(NaN); return 1; } };
const fixing = { valueOf() { log += 'f'; broken.setTime(n); return 3; } };
const never = { valueOf() { log += 'never'; return 1; } };
check('month', date.setUTCMonth(clearing), 2678400000 + n);
check('month after', date.getTime(), 2678400000 + n);
check('hours', date.setUTCHours(clearing, clearing, 7, 8), 2682067008);
check('hours after', date.getTime(), 2682067008);
check('no date', broken.setUTCDate(fixing), NaN);
check('no date after', broken.getTime(), n);
broken.setTime(NaN);
check('no minutes', broken.setMinutes(fixing, fixing), NaN);
check('no minutes after', broken.getTime(), n);
check('conversions', log, 'cccfff');

log = '';
for (const x of [ {}, [], n, 'x', null, undefined, new Map(), Date.prototype ]) for (const name of [ 'setTime', 'setDate', 'setUTCHours', 'setFullYear' ]) check(`${name} of ${x === null ? x : typeof x}`, thrown(() => Date.prototype[name].call(x, never)), 'TypeError');
check('nothing converted', log, '');
for (const x of [ BigInt(n), Symbol('x') ]) {
  check('time ' + typeof x, thrown(() => date.setTime(x)), 'TypeError');
  check('hours ' + typeof x, thrown(() => date.setHours(1, x)), 'TypeError');
}
check('throws', thrown(() => date.setMonth({ valueOf() { throw new RangeError('no'); } }, never)), 'RangeError');
check('unchanged', date.getTime() + log, '2682067008');

class Amount { constructor(x) { this.x = x; } valueOf() { return this.x; } }
let sum = 0;
for (let i = 1; i < n + 3; i++) sum += date.setTime(new Amount(i)) + date.setUTCDate(new Amount(i));
check('amounts', sum + new Amount(1), 4 * 5 + 86400000 * 6 + 1);

if (failed) throw new Error(`${failed} failed`);
console.log('ok');
