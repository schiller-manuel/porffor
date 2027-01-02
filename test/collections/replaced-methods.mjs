// what new Map, new Set and Map.groupBy make while methods of them are replaced
const said = [], say = (...a) => { let s = ''; for (let i = 0; i < a.length; i++) s += (i ? ' ' : '') + String(a[i]); said[said.length] = s; };
const people = [];
for (let i = 0; i < 12; i++) people.push({ id: i });
const { get, set } = Map.prototype, { add } = Set.prototype;
let calls = 0;
Map.prototype.get = function (k) { calls++; return get.call(this, k); };
say('get', Map.groupBy(people, p => p.id % 2).size, calls);
Map.prototype.get = get;
say('get again', Map.groupBy(people, p => p.id % 3).size, calls);
Map.prototype.set = function (k, v) { calls++; return set.call(this, k, v); };
say('set', Map.groupBy(people, p => p.id % 2).size, calls, new Map(people.map(p => [ p.id, p ])).size, calls);
Map.prototype.set = Map.prototype.has;
say('has as set', Map.groupBy(people, p => p.id % 2).size, new Map(people.map(p => [ p.id, p ])).size);
Map.prototype.set = set;
Set.prototype.add = function (x) { calls++; return add.call(this, x); };
say('add', new Set(people).size, calls, new Set([ 1, 2, 2 ]).size, calls);
Set.prototype.add = Set.prototype.delete;
say('delete as add', new Set(people).size, new Set([ 1, 2, 2 ]).size);
Set.prototype.add = add;
say('back', new Set(people).size, new Map(people.map(p => [ p, 1 ])).size, calls);

const want = [
  'get 2 0',
  'get again 3 0',
  'set 2 0 12 12',
  'has as set 2 0',
  'add 12 24 2 27',
  'delete as add 0 0',
  'back 12 12 27'
];
for (let i = 0; i < want.length; i++) if (said[i] !== want[i]) throw new Error(`line ${i + 1}: ${said[i]} instead of ${want[i]}`);
