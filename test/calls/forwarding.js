// methods that hand on to another one of the same name, which are inlined into each other
const check = (got, want, what) => {
  if (!Object.is(got, want)) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};

function List(n) { this.n = n; }
List.prototype.size = function () { return this.n; };
List.prototype.sum = function (k) { return this.n + k; };
function Box(v) { this.v = v; }
Box.prototype.size = function () { return this.v.size(); };
Box.prototype.sum = function (k) { return this.v.sum(k) + (k === 1 ? this.v.sum() : 0); };

let total = 0;
for (let i = 0; i < 1000; i++) total += new Box(new List(i)).size();
check(total, 499500, 'one level');
check(new Box(new Box(new Box(new List(7)))).size(), 7, 'three levels');
check(new Box(new Box(new List(7))).sum(1), NaN, 'two argument counts');
check(new Box(new Box(new List(7))).sum(2), 9, 'two argument counts, no undefined');

let deep = new List(3);
for (let i = 0; i < 3000; i++) deep = new Box(deep);
check(deep.size(), 3, 'deep');

let message = '';
try { new Box(null).size(); } catch (e) { message = e.constructor.name; }
check(message, 'TypeError', 'null inside');
Box.prototype.size = function () { return -1; };
check(new Box(new List(5)).size(), -1, 'replaced');

// two methods that call each other under their names
const a = { ping(n) { return n === 0 ? 'a' : b.pong(n - 1); }, pong(n) { return n === 0 ? 'A' : b.ping(n - 1); } };
const b = { ping(n) { return n === 0 ? 'b' : a.pong(n - 1); }, pong(n) { return n === 0 ? 'B' : a.ping(n - 1); } };
check(a.ping(0) + a.ping(1) + a.ping(2) + a.ping(3) + b.pong(4) + b.pong(5), 'aBaBBa', 'each other');

// a tree with leaves
class Leaf { constructor(v) { this.v = v; } count() { return 1; } sum() { return this.v; } }
class Node { constructor(l, r) { this.l = l; this.r = r; } count() { return this.l.count() + this.r.count(); } sum() { return this.l.sum() + this.r.sum(); } }
const tree = n => n === 0 ? new Leaf(n + 1) : new Node(tree(n - 1), tree(n - 1));
check(tree(10).count(), 1024, 'count');
check(tree(10).sum(), 1024, 'sum');

// the same function under two names, both of which it calls
const both = function () { return this.next === null ? 1 : this.next.up() + this.next.down(); };
class C { constructor(next) { this.next = next; } }
class D { up() { return 10; } down() { return 20; } }
C.prototype.up = both;
C.prototype.down = both;
check(new C(new C(new D())).up(), 60, 'two names');
check(new C(new C(null)).down(), 2, 'two names, end');