// top-level await goes on without waiting too, and what it calls keeps its context
import { AsyncLocalStorage } from 'node:async_hooks';
const n = process.argv.length > 5 ? 2 : 1;
const log = [], say = x => { log.push(x); };
const now = async x => { say('n' + x); return x + 0.5; };
const bad = async x => { say('b' + x); throw new Error('e' + x); };
const waits = async x => { say('w' + x); await null; say('W' + x); return { x }; };

say(await now(n));
Promise.resolve().then(() => say('p1')).then(() => say('p2')).then(() => say('p3'));
say(await now(2));
say((await waits(3)).x);
try { await bad(4); } catch (e) { say(e.message); }
queueMicrotask(() => say('q'));
try { await bad(5); } catch (e) { say(e.message); }
for (let i = 6; i < 9; i++) { say(await now(i)); if (i === 7) Promise.resolve().then(() => say('in')); }
const p = now(9);
say('given');
say(await p);
say(await (n > 5 ? bad : now)(10));

const numbers = async function* (k) { for (let i = 0; i < k; i++) say('g' + (yield await now(i))); return 'end'; };
const both = async function* () { say(yield* numbers(1)); yield* numbers(2); };
for await (const x of both()) say(x);

const store = new AsyncLocalStorage();
const inside = async x => { say(`${x} ${store.getStore()}`); return x; };
const insideLater = async x => { await null; say(`${x} ${store.getStore()}`); return x; };
const main = async name => {
  await inside(name + 1); await insideLater(name + 2);
  await store.run('deep ' + name, () => inside(name + 3)); await inside(name + 4);
  await store.run('deep ' + name, insideLater, name + 5); await inside(name + 6);
};
await main('a');
await store.run('B', main, 'b');
await inside('c');
store.run('D', () => main('d'));
await main('e');

const got = log.join(', '), want = 'n1, 1.5, n2, p1, 2.5, w3, p2, W3, p3, 3, b4, e4, b5, q, e5, n6, 6.5, n7, 7.5, n8, in, 8.5, n9, given, 9.5, n10, 10.5, n0, 0.5, gundefined, end, n0, 0.5, gundefined, n1, 1.5, gundefined, a1 undefined, a2 undefined, a3 deep a, a4 undefined, a5 deep a, a6 undefined, b1 B, b2 B, b3 deep b, b4 B, b5 deep b, b6 B, c undefined, d1 D, e1 undefined, d2 D, e2 undefined, d3 deep d, e3 deep e, d4 D, e4 undefined, d5 deep d, e5 deep e, d6 D, e6 undefined';
if (got !== want) throw new Error(`\ngot  ${got}\nwant ${want}`);
