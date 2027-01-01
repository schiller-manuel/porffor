// then by a name known at runtime only
class Item { constructor(n) { this.n = n; } get twice() { return this.n * 2; } }
class Problem extends Error { constructor(m, item) { super(m); this.item = item; } }
const run = process.argv.length > 0;
const mine = Promise.reject(new Problem('two', new Item(2)));
const got = await Reflect.apply(Reflect.get(mine, run ? 'then' : 'x'), mine, [ null, e => e.message + ' ' + e.item.twice ]);
if (got !== 'two 4') throw new Error(got);
