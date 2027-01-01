// a promise in an object nothing is known about keeps its reason
class Item { constructor(n) { this.n = n; } get twice() { return this.n * 2; } }
class Problem extends Error { constructor(m, item) { super(m); this.item = item; } }
const box = JSON.parse('{"list":[]}');
box.p = Promise.reject(new Problem('one', new Item(1)));
const { then } = box.p;
const got = await then.call(box.p, null, e => e.message + ' ' + e.item.twice);
if (got !== 'one 2') throw new Error(got);
