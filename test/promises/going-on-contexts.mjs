// a function that changes its context after waiting doesn't change its caller's
import { AsyncLocalStorage } from 'node:async_hooks';
const store = new AsyncLocalStorage(), log = [], see = x => { log.push(`${x} ${store.getStore()}`); };
const enter = async x => { store.enterWith('at once ' + x); see(x); };
const enterLater = async x => { await null; store.enterWith('later ' + x); see(x); };
const leave = async x => { await null; store.disable(); see(x); };
const main = async name => {
  see(name + 1); await enterLater(name + 2); see(name + 3);
  await enter(name + 4); see(name + 5);
  await enterLater(name + 6); see(name + 7);
  await store.run('run', enterLater, name + 8); see(name + 9);
};
await main('a');
await store.run('B', main, 'b');
see('c');
store.run('D', main, 'd').then(() => see('then'));
await main('e');
see('f');

const got = log.join(', '), want = 'a1 undefined, a2 later a2, a3 undefined, a4 at once a4, a5 at once a4, a6 later a6, a7 at once a4, a8 later a8, a9 at once a4, b1 B, b2 later b2, b3 B, b4 at once b4, b5 at once b4, b6 later b6, b7 at once b4, b8 later b8, b9 at once b4, c undefined, d1 D, e1 undefined, d2 later d2, e2 later e2, d3 D, d4 at once d4, e3 undefined, e4 at once e4, d5 at once d4, e5 at once e4, d6 later d6, e6 later e6, d7 at once d4, e7 at once e4, d8 later d8, e8 later e8, d9 at once d4, e9 at once e4, then undefined, f undefined';
if (got !== want) throw new Error(`\ngot  ${got}\nwant ${want}`);
