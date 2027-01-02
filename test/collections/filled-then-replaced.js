// collections made before the program replaces how they are filled hold what they were given, and none of it goes to the new functions
const said = [];
const say = (...x) => { said.push(x.join(' ')); };
const a = { a: 1 }, b = { b: 2 };
const set = new Set([ 1, 2 ]), other = new Set([ 2, 3 ]), map = new Map([ [ 1, 'one' ], [ 2, 'two' ] ]), weak = new WeakMap([ [ a, 1 ] ]), marked = new WeakSet([ a, b ]);
let count = 0;
const { add } = Set.prototype, { set: put } = Map.prototype;
Set.prototype.add = function (...rest) { count++; return add.apply(this, rest); };
Map.prototype.set = function (k, v) { count++; return put.call(this, k, v + '!'); };
WeakMap.prototype.set = () => { count++; };
WeakSet.prototype.add = () => { count++; };
say('filled', set.size, other.size, map.size, map.get(1), map.get(2), weak.get(a), weak.has(b), marked.has(a), marked.has(b), count);
say('difference', [ ...set.difference(other) ].join(), [ ...set.union(other) ].join(), [ ...set.intersection(other) ].join(), [ ...set.symmetricDifference(other) ].join(), count);
const later = new Set([ 5, 6, 6 ]), more = new Map([ [ 1, 'x' ] ]);
say('made later', later.size, more.get(1), count);
set.add(9);
map.set(3, 'three');
say('put in', set.has(9), map.get(3), count);
Set.prototype.add = add;
Map.prototype.set = put;
say('again', new Set([ 1 ]).size, new Map([ [ 1, 'x' ] ]).get(1), count);

const want = [
  'filled 2 2 2 one two 1 false true true 0',
  'difference 1 1,2,3 2 1,3 0',
  'made later 2 x! 4',
  'put in true three! 6',
  'again 1 x 6'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
