// classes with a single object whose prototype has no constructor of its own: its methods, and what changes them later
import assert from 'node:assert';

function Old(v) { this.v = v; }
Old.prototype.add = function (x) { return this.v + x; };
Old.prototype.name = 'old';

const ways = {
  create() { function Young(v) { this.v = v; } Young.prototype = Object.create(Old.prototype); return Young; },
  made() { function Young(v) { this.v = v; } Young.prototype = new Old(5); return Young; },
  literal() { function Young(v) { this.v = v; } Young.prototype = { __proto__: Old.prototype }; return Young; },
  helper() {
    function Young(v) { this.v = v; }
    function F() {}
    F.prototype = Old.prototype;
    Young.prototype = new F();
    return Young;
  }
};
for (const way in ways) {
  const Young = ways[way]();
  Young.prototype.more = function (x) { return this.add(x) + 1; };
  const y = new Young(1), seen = [];
  const look = () => { let t = 0; for (let i = 0; i < 20; i++) t += y.more(i); seen.push(t); };
  look();
  Young.prototype.add = function (x) { return this.v - x; };
  look();
  y.add = () => 3;
  look();
  delete y.add;
  delete Young.prototype.add;
  look();
  Object.setPrototypeOf(Young.prototype, { add: () => 2 });
  look();
  Object.setPrototypeOf(y, { more: () => 7 });
  look();
  assert.deepStrictEqual(seen, [ 230, -150, 80, 230, 60, 140 ], way);
  assert.deepStrictEqual([ Object.keys(y), y.v, y.name ], [ [ 'v' ], 1, undefined ], way);
}

// a prototype of its own for every object, more of them than there are shapes
function object(o) {
  function F() {}
  F.prototype = o;
  return new F();
}
let sum = 0;
const kept = [];
for (let i = 0; i < 70000; i++) {
  const o = object({ i, get() { return this.i + this.own; } });
  o.own = i & 3;
  sum += o.get();
  if (i % 7000 === 0) kept.push(o);
}
assert.strictEqual(sum, 2450070000);
assert.deepStrictEqual(kept.map(o => `${o.i} ${o.own} ${o.get()} ${Object.keys(o)}`), [
  '0 0 0 own', '7000 0 7000 own', '14000 0 14000 own', '21000 0 21000 own', '28000 0 28000 own',
  '35000 0 35000 own', '42000 0 42000 own', '49000 0 49000 own', '56000 0 56000 own', '63000 0 63000 own'
]);

// and one that is no plain object
function List() { this.x = 1; }
List.prototype = [ 1, 2, 3 ];
function Fun() {}
Fun.prototype = Object.assign(() => 1, { twice: function (x) { return x * 2; } });
function Bare() { this.x = 2; }
Bare.prototype = Object.create(null, { twice: { value: function () { return this.x * 2; } } });
function None() { this.x = 3; }
None.prototype = 5;
assert.deepStrictEqual([ new List().length, new List()[1], new Fun().twice(4), new Bare().twice(), new None().x, new None() instanceof Object ], [ 3, 2, 8, 4, 3, true ]);
