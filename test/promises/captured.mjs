const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Item { constructor(n) { this.n = n; } get twice() { return this.n * 2; } }
class Problem extends Error { constructor(m, item) { super(m); this.item = item; } }
const seen = [];
process.setUncaughtExceptionCaptureCallback(e => { seen.push(e); say('captured', e instanceof TypeError || e.message, e.item?.twice); if (e.item) e.item.n += 1; });
const item = new Item(1);
setTimeout(() => { throw new Problem('one', item); }, 1);
setTimeout(() => { null.x; }, 2);
setTimeout(() => { Promise.reject(new Problem('two', item)); }, 3);
setTimeout(() => { say(seen.length, seen[0].item === item, item.twice, seen[1] instanceof TypeError); }, 20);

const want = [
  'captured one 2',
  'captured true undefined',
  'captured two 4',
  '3 true 6 true'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
