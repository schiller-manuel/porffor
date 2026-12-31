// Map.groupBy while Map.prototype.get is another function: it doesn't use it, and gets the items as they are
const said = [], say = (...a) => { let s = ''; for (let i = 0; i < a.length; i++) s += (i ? ' ' : '') + String(a[i]); said[said.length] = s; };
const people = [];
for (let i = 0; i < 12; i++) people.push({ id: i });
const { get } = Map.prototype;
let calls = 0;
Map.prototype.get = function (k) { calls++; return get.call(this, k); };
say(Map.groupBy(people, p => p.id % 2).size + ' ' + calls);
Map.prototype.get = get;
say(Map.groupBy(people, p => p.id % 2).size + ' ' + calls);

const want = [
  '2 0',
  '2 0'
];
for (let i = 0; i < want.length; i++) if (said[i] !== want[i]) throw new Error(`line ${i + 1}: ${said[i]} instead of ${want[i]}`);
