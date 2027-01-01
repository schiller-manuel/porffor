// listeners get what nothing caught, may change it and what it holds, and may use the promise
class Item { constructor(n) { this.n = n; } get twice() { return this.n * 2; } }
class Problem extends Error { constructor(m, item) { super(m); this.item = item; } }
const seen = [], item = new Item(4), kept = new Problem('timer', item);
const tell = e => e instanceof Problem ? `${e.message} ${e.item.twice}${e.noted ?? ''}` : `item ${e.twice}`;
process.on('uncaughtException', (e, origin) => { seen.push(`${origin} ${tell(e)} ${e === kept}`); if (e.item) { e.item.n++; e.noted = '!'; } });
process.on('unhandledRejection', (why, p) => {
  seen.push(`unhandled ${tell(why)} ${p instanceof Promise}`);
  p.then(null, e => seen.push(`handled later ${tell(e)} ${e === why}`));
  if (why.item) why.item = new Item(100);
});
process.on('exit', () => {
  const wanted = [
    'uncaughtException top level 8 false', 'uncaughtException item 10 false', 'uncaughtException micro 10 false', 'caught seen 12',
    'unhandled rejected 12 true', 'unhandled item 18 true', 'unhandled seen 12 true', 'handled later rejected 200 true', 'handled later item 18 true', 'handled later seen 200 true',
    'uncaughtException timer 12 true', 'unhandled by timer 14 true', 'handled later by timer 200 true', 'after 7 ! 14'
  ];
  if (seen.join('\n') !== wanted.join('\n')) { console.log(seen.join('\n')); process.exitCode = 1; } else process.exitCode = 0;
});
setTimeout(() => { throw kept; }, 40);
setTimeout(() => { seen.push(`after ${kept.item.n} ${kept.noted} ${item.twice}`); }, 80);
queueMicrotask(() => { throw new Problem('micro', item); });
process.nextTick(() => { throw new Item(5); });
Promise.reject(new Problem('rejected', item));
(async () => { await null; throw new Item(9); })();
(async () => { try { await Promise.reject(new Problem('seen', item)); } catch (e) { seen.push(`caught ${tell(e)}`); throw e; } })();
new Promise((_, no) => setTimeout(no, 60, new Problem('by timer', item)));
throw new Problem('top level', item);
