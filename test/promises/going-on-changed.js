// await looks at a promise's constructor: once the program changed it, that has to show
const n = process.argv.length > 5 ? 2 : 1;
const log = [], say = x => { log.push(x); };
const now = async x => x + 1, waits = async x => { await null; return x; };
const main = async () => {
  say(await now(n));
  if (n < 5) Promise.prototype.constructor = class Other { constructor(run) { say('other'); run(() => {}, () => {}); } };
  say(await now(n + 1)); say(await waits(n)); say('changed');
  Object.defineProperty(Promise.prototype, 'constructor', { get() { say('asked'); return Promise; }, configurable: true });
  say(await now(n + 2)); say(await waits(n + 3));
};
Promise.resolve().then(() => say('p1')).then(() => say('p2')).then(() => say('p3')).then(() => say('p4'));
main().then(() => say('end'));
setTimeout(() => {
  const got = log.join(' '), want = 'p1 2 p2 p3 p4 3 1 changed asked 4 asked 4 end';
  if (got !== want) throw new Error(`\ngot  ${got}\nwant ${want}`);
}, 5);
