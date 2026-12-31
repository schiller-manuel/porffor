// sets and maps made from others call the add and set a program has put in place of the language's own
const { add } = Set.prototype, { set } = Map.prototype;
Set.prototype.add = function (x) { return add.call(this, x * 2); };
Map.prototype.set = function (k, v) { return set.call(this, k * 2, v + 1); };

const first = new Set(), second = new Map();
for (const x of JSON.parse('[1,2,3]')) { first.add(x); second.set(x, x); }
const got = [ first, new Set(first), new Set(new Set(first)), second, new Map(second), new Map(new Map(second)) ].map(x => [ ...x ].join(' ')).join('|');
const want = '2 4 6|4 8 12|8 16 24|2,2 4,3 6,4|4,3 8,4 12,5|8,4 16,5 24,6';
if (got !== want) throw new Error(`got ${got}, want ${want}`);
console.log('ok');
