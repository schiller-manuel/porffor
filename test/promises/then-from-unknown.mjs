// then, taken from a promise nothing is known about, for one that is known
class Item { constructor(n) { this.n = n; } get twice() { return this.n * 2; } }
class Problem extends Error { constructor(m, item) { super(m); this.item = item; } }
const box = JSON.parse('{"list":[]}');
box.p = Promise.resolve(1);
const { then } = box.p, mine = Promise.reject(new Problem('two', new Item(2)));
const got = await then.call(mine, null, e => e.message + ' ' + e.item.twice);
if (got !== 'two 4') throw new Error(got);
