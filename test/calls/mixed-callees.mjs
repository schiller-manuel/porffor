// what is called can be a function or not
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const make = n => n === 0 ? { x: 1 } : n === 1 ? Promise.resolve(2) : n === 2 ? v => (v.seen = 1, v) : n === 3 ? class A { constructor(v) { this.v = v; } } : n === 4 ? function () { return this; }.bind({ b: 1 }) : n === 5 ? Math.max : n === 6 ? new Proxy(v => v, {}) : n === 7 ? new Map : undefined;
const arg = { k: 1 }; globalThis['a' + 'ny'] = arg;
for (let n = 0; n < 9; n++) { const f = make(n); let r; try { r = f(arg); r = typeof r + JSON.stringify(r); } catch (e) { r = e.name; } let q; try { q = new f(arg); q = typeof q + JSON.stringify(q); } catch (e) { q = e.name; } say(n, r, q, JSON.stringify(arg)); }

const want = [
  '0 TypeError TypeError {"k":1}',
  '1 TypeError TypeError {"k":1}',
  '2 object{"k":1,"seen":1} TypeError {"k":1,"seen":1}',
  '3 TypeError object{"v":{"k":1,"seen":1}} {"k":1,"seen":1}',
  '4 object{"b":1} object{} {"k":1,"seen":1}',
  '5 numbernull TypeError {"k":1,"seen":1}',
  '6 object{"k":1,"seen":1} TypeError {"k":1,"seen":1}',
  '7 TypeError TypeError {"k":1,"seen":1}',
  '8 TypeError TypeError {"k":1,"seen":1}'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
