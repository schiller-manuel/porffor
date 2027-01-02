// what a program adds to functions it only calls becomes variables too
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};

function Color(r) { this.r = r; Color.made++; }
Color.made = 0;
Color.BLACK = new Color(0);
Color.mix = function (a, b) { return new Color(a.r + b.r); };
Color.prototype.half = function () { return new Color(this.r / 2); };
Color.prototype.isBlack = function () { return this === Color.BLACK || this.r === Color.BLACK.r; };
same('as a class', [ Color.mix(new Color(4), new Color(6)).half().r, Color.BLACK.r, Color.made, Color.BLACK.isBlack(), new Color(0) instanceof Color ], [ 5, 0, 5, true, true ]);
same('its own', [ Color.name, Color.length, typeof Color, typeof Color.prototype, Color.other === undefined ], [ 'Color', 1, 'function', 'object', true ]);

// used before it gets them
same('early', [ count(), count(), count.calls ], [ 1, 2, 2 ]);
function count() { return count.calls = (count.calls ?? 0) + 1; }
count.calls = 10;
count.limit = 11;
same('later', [ count() === count.limit, count.calls ], [ true, 11 ]);

// methods, nested objects, replaced
function Tree() { this.left = this.right = null; }
Tree.options = { depth: 2 };
Tree.build = depth => {
  const tree = new Tree();
  if (depth > 0) { tree.left = Tree.build(depth - 1); tree.right = Tree.build(depth - 1); }
  return tree;
};
Tree.count = function (tree) { return tree === null ? 0 : 1 + Tree.count(tree.left) + Tree.count(tree.right); };
same('recursive', Tree.count(Tree.build(Tree.options.depth)), 7);
Tree.options.depth = 3;
Tree.build = (build => depth => build(depth - 1))(Tree.build);
same('replaced', Tree.count(new Tree()) + Tree.options.depth, 4);

// this in them is the function
function Self() {}
Self.n = 2;
Self.f = function () { return this.n + this.length; };
same('this', Self.f(), 2);

// these go somewhere: the function is one object for all
function handler(x) { return handler.seen = x; }
handler.seen = 0;
[ 1, 2 ].forEach(handler);
same('passed on', handler.seen, 2);
function listed() {}
listed.a = 1;
listed.b = 2;
same('listed', Object.keys(listed), [ 'a', 'b' ]);
function named() {}
named.a = 1;
const other = named;
other.a = 5;
same('second name', named.a, 5);
function changed() { return 1; }
changed.a = 1;
changed = function () { return 2; };
same('another function', [ changed(), changed.a === undefined ], [ 2, true ]);
function erased() {}
erased.a = 1;
delete erased.a;
same('deleted', erased.a === undefined, true);
function Parent() {}
Parent.a = 1;
Parent.make = function () { return new this(); };
same('new this', Parent.make() instanceof Parent, true);
function twice() { return 1; }
twice.a = 'first';
function twice() { return 2; }
same('declared twice', [ twice(), twice.a ], [ 2, 'first' ]);
function shadow() { const shadow = { a: 'inner' }; return shadow.a; }
shadow.a = 'outer';
same('shadowed', [ shadow(), shadow.a ], [ 'inner', 'outer' ]);
function names() {}
names.names = 1;
names.displayName = 'text';
names.toString = () => 'own';
same('odd names', [ names.names, names.displayName, `${names.toString()}` ], [ 1, 'text', 'own' ]);

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
