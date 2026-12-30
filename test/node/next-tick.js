// what each callback is given, however many there are, before promise jobs and timers
const seen = [];
class Job { constructor(n) { this.n = n; } }
process.nextTick(() => seen.push('none'));
process.nextTick(a => seen.push(typeof a, a.n), new Job(4));
process.nextTick(function (a, b) { seen.push(arguments.length, a, b, this === undefined || this === globalThis); }, 1, 'two');
process.nextTick(function (...all) { seen.push(all.length, all.join('-')); }, 1, 'two', 3, null);
process.nextTick(function () { seen.push(arguments.length); }, undefined);
process.nextTick((a, b, c) => { seen.push(a, b, c); process.nextTick(x => seen.push('inner', x), 'y'); }, 1, 2, 3);
Promise.resolve().then(() => seen.push('job'));
try { process.nextTick(5); } catch (e) { seen.push(e.code); }

setTimeout((...x) => {
  seen.push(...x);
  const got = seen.join(' '), want = 'ERR_INVALID_ARG_TYPE none object 4 2 1 two true 4 1-two-3- 1 1 2 3 inner y job a b';
  if (got !== want) throw new Error(`${got}\ninstead of\n${want}`);
}, 1, 'a', 'b');
