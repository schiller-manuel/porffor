// declared functions that are called and also used as values: calls and values have to mean the same function
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };

const wrap = (() => {
  let total = 0;
  const seen = [];
  function size(x) { total += x.length; return x.length; }
  function walk(node, depth) {
    if (node == null) return 0;
    seen.push(walk === other ? depth : -1);
    return 1 + walk(node.left, depth + 1) + walk(node.right, depth + 1);
  }
  function Thing(name) {
    if (new.target !== Thing) return new Thing(name + '!');
    this.name = name;
    Thing.made = (Thing.made ?? 0) + 1;
  }
  Thing.prototype.hi = function () { return 'hi ' + this.name; };
  function Plain(name) { this.name = name; }
  function maybe(flag) { return flag ? maybe : null; }
  function counts() { return counts.count = (counts.count ?? 0) + 1; }
  function changed() { return 'first'; }
  function* steps(n) { for (let i = 0; i < n; i++) yield i; if (n > 2) yield* steps(n - 2); }
  async function later(x) { return x > 2 ? later(x - 1) : x + typeof later; }
  function args() { return arguments.length + (arguments[0] === args ? 100 : 0); }
  function rest(first, ...others) { return others.length * 10 + (first === rest ? 1 : 0); }
  function defaults(a, b = a + 1, { c = b } = {}) { return defaults.length * 1000 + a * 100 + b * 10 + c; }
  const other = walk;
  return {
    sizes: list => size !== null && list.reduce((a, x) => a + size(x), 0), total: () => total,
    walk: x => walk(x, 0), walkAll: list => list.map(walk).concat(list.map(x => walk(x, 5))).join(), seen,
    thing: x => new Thing(x), called: x => Thing(x), Thing, plain: x => new Plain(x) instanceof Plain,
    maybe: x => maybe(x) === maybe, counts: () => [ counts(), counts(), counts.count ].join(),
    change() { const a = changed(); changed = () => 'second'; return a + changed(); },
    steps: n => [ ...steps(n) ].join() + typeof steps, later: () => later(5),
    args: () => args(args, 1, 2) + args(), rest: () => rest(rest, 1, 2, ...[ 3, 4 ]) + rest(rest, 1),
    defaults: () => [ defaults(1), defaults(1, 5), defaults(1, 2, { c: 9 }), typeof defaults ].join()
  };
})();
const tree = { left: { left: null, right: {} }, right: {} };
eq(wrap.sizes([ 'a', 'bcd', [ 1, 2 ] ]), 6, 'sum');
eq(wrap.total(), 6, 'captured by a function that is a value too');
eq(wrap.walk(tree), 4, 'recursion');
eq(wrap.walkAll([ tree, {} ]), '4,1,4,1', 'as a callback and called');
eq(wrap.seen.join(), '0,1,2,1,0,1,2,1,1,5,6,7,6,5', 'its own name inside');
eq(wrap.thing('x').hi(), 'hi x', 'new');
eq(wrap.called('y').hi(), 'hi y!', 'new.target of a call');
eq(wrap.thing('z') instanceof wrap.Thing, true, 'instanceof outside');
eq(wrap.Thing.made, 3, 'its properties');
eq(wrap.plain('p'), true, 'instanceof inside');
eq(wrap.maybe(true), true, 'returns itself');
eq(wrap.maybe(false), false, 'returns null');
eq(wrap.counts(), '1,2,2', 'properties of itself');
eq(wrap.change(), 'firstsecond', 'assigned later');
eq(wrap.steps(5), '0,1,2,3,4,0,1,2,0function', 'generator');
eq(wrap.args(), 103, 'arguments');
eq(wrap.rest(), 52, 'rest parameter');
eq(wrap.defaults(), '1122,1155,1129,function', 'defaults');
wrap.later().then(x => eq(x, '2function', 'async'));

// each one with the variables of its own call, also from deeper functions
function outer(a) {
  function show(x) { return x + a; }
  const use = [ show ];
  return { deep: y => (() => (() => show(y) + use[0](1))())(), own: () => { const a = 100; return show(1) + a; }, show };
}
const o1 = outer(10), o2 = outer(20);
eq(o1.deep(1), 22, 'first call');
eq(o2.deep(1), 42, 'second call');
eq(o1.own(), 111, 'another variable of that name at the call');
eq(o1.show === o2.show, false, 'a function for each call');

// one for each turn of a loop
(() => {
  'use strict';
  const all = [];
  for (let i = 0; i < 3; i++) {
    function each() { return i * 10; }
    function reader() { return each() + (each === all[0]?.each ? 0.5 : 0); }
    all.push({ each, reader });
  }
  eq(all.map(x => x.each() + ':' + x.reader()).join(), '0:0.5,10:10,20:20', 'loop');
})();

class A {
  constructor() {
    function helper() { return this === undefined; }
    this.f = helper;
    this.r = () => helper();
  }
}
eq(new A().r(), true, 'this of a call');
eq((0, new A().f)(), true, 'this of a value');
