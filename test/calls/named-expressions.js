// function expressions that call themselves by name, also from functions inside them
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(`${what}: ${String(a)} instead of ${String(b)}`); };

const makeWalk = () => {
  const own = { run: (name, x) => name + x };
  const holder = {};
  holder.walk = function walk(o, language) {
    if (typeof o === 'string') return o;
    if (Array.isArray(o)) {
      let s = '';
      o.forEach(function (e) { s += walk(e, language); });
      return s;
    }
    return own.run('wrap', o.x + language);
  };
  return holder.walk;
};
eq(makeWalk()([ 'a', { x: 1 }, [ { x: 2 }, 'b' ] ], 'js'), 'awrap1jswrap2jsb', 'from a callback');

// no variables of its own, and two functions deep
const deep = (() => {
  const add = [ (a, b) => a + b, null ][Date.now() > 0 ? 0 : 1];
  return function sum(n) {
    return n === 0 ? 0 : add(n, (() => (() => sum(n - 1))())());
  };
})();
eq(deep(10), 55, 'from arrows in arrows');

const plain = (() => {
  let calls = 0;
  return [ function count(list) {
    calls++;
    return list.length === 0 ? calls : [ 0 ].map(() => count(list.slice(1)))[0];
  }, () => calls ];
})();
eq(plain[0]([ 1, 2, 3 ]), 4, 'writes of what is around it');
eq(plain[1](), 4, 'seen outside');

// each turn of a loop has its own variables
const list = [];
for (let i = 0; i < 3; i++) {
  const k = i * 10;
  list.push(function down(n) {
    if (n === 0) return k + i;
    return [ n ].map(x => down(x - 1))[0] + 1;
  });
}
eq(list.map(f => f(2)).join(), '2,13,24', 'made in a loop');

const outer = (() => {
  const names = [];
  return function visit(node, depth) {
    names.push(depth + node.name);
    const inner = function each(i) {
      if (i === node.children.length) return;
      visit(node.children[i], depth + 1);
      (() => each(i + 1))();
    };
    inner(0);
    return names;
  };
})();
const tree = { name: 'a', children: [ { name: 'b', children: [ { name: 'c', children: [] } ] }, { name: 'd', children: [] } ] };
eq(outer(tree, 0).join(), '0a,1b,2c,1d', 'two that call each other');

const maker = (() => {
  const tag = [ 'made', '' ][Date.now() > 0 ? 0 : 1];
  return function Node(depth) {
    this.tag = tag + depth;
    this.children = depth > 0 ? [ 1, 2 ].map(() => new Node(depth - 1)) : [];
  };
})();
const made = new maker(2);
eq(made.children[1].children[0].tag, 'made0', 'new from a callback');
eq(made.children[1].children[0] instanceof maker, true, 'the same constructor');

const target = (tag => function Leaf(n) {
  this.tag = tag;
  this.target = new.target;
  this.next = n > 0 ? (() => new Leaf(n - 1))() : null;
})('leaf');
eq(new target(2).next.next.target, target, 'new.target of one made in an arrow');
eq(new target(2).next.next.tag, 'leaf', 'and what is around it');

const asValue = (() => {
  const seen = [];
  return function flat(x) {
    if (!Array.isArray(x)) { seen.push(x); return seen; }
    x.forEach(e => { flat(e); });
    x.length && [ x[0] ].map(flat);
    return seen;
  };
})();
eq(asValue([ 1, [ 2 ] ]).join(), '1,2,2,1', 'called and passed on');

// from itself and from a function in it
const copier = (() => {
  const own = {
    type: x => Array.isArray(x) ? 'list' : typeof x,
    copy: function copy(x, depth) {
      switch (own.type(x)) {
        case 'object': {
          const out = {};
          for (const key in x) out[key] = copy(x[key], depth + 1);
          return out;
        }
        case 'list': return x.map(e => copy(e, depth + 1));
      }
      return x + depth;
    }
  };
  return own;
})();
eq(JSON.stringify(copier.copy({ a: 1, b: { c: [ 2, { d: 3 } ] } }, 0)), '{"a":2,"b":{"c":[5,{"d":7}]}}', 'from itself and from a callback');
const fromLoop = [];
for (let i = 0; i < 3; i++) fromLoop.push(function sum(n) {
  const more = () => sum(n - 2);
  return n <= 0 ? i : n % 2 ? sum(n - 1) + i : more() + 1;
});
eq(fromLoop.map(f => f(5)).join(), '2,4,6', 'the same in a loop');

const gen = (() => {
  const base = [ 5, 0 ][Date.now() > 0 ? 0 : 1];
  return function* walk(n) {
    yield base + n;
    const rest = () => walk(n - 1);
    if (n > 0) yield* rest();
  };
})();
eq([ ...gen(3) ].join(), '8,7,6,5', 'a generator');

// an empty name
const o = { '': function (x) { let k = x; const add = () => ++k; return () => add(); } };
const add = o[''](1);
eq(add() + add(), 5, 'named by an empty key');
class Empty { ''(x) { return () => x; } static ''(x) { return () => x + x; } }
eq(new Empty()['']('a')() + Empty['']('b')(), 'abb', 'methods named by an empty key');

// the name is the function itself, not another one of the same code
const same = function self(first) { return first ? self(false) === self : self; };
eq(same(true), true, 'the same in itself');
eq(same(false), same, 'the same outside');
const again = (tag => function self() { return tag && [ 1 ].map(() => self)[0]; })('tag');
eq(again(), again, 'the same from a callback');

// in object literals, classes and default values
const literal = lang => ({
  deep: { down: function down(x) { const at = y => down(y); return x > 0 ? at(x - 1) : lang; } },
  put: function put(x) { return typeof x === 'number' ? x + lang : (() => put(x.n))(); },
  self: function self() { return [ lang ].map(() => self)[0]; }
});
const three = literal(3), seven = literal(7);
eq([ three.deep.down(2), seven.deep.down(2), three.put({ n: 1 }), seven.put({ n: { n: 1 } }) ].join(), '3,7,4,8', 'in a literal');
eq(three.self(), three.self, 'the same in a literal');
const util = {
  type: x => Array.isArray(x) ? 'list' : typeof x,
  clone: function copy(x) {
    let made;
    switch (util.type(x)) {
      case 'object':
        made = {};
        for (const key in x) made[key] = copy(x[key]);
        return made;
      case 'list':
        made = [];
        x.forEach(function (v, i) { made[i] = copy(v); });
        return made;
      default: return x;
    }
  }
};
eq(JSON.stringify(util.clone({ a: [ 1, { b: [ 2, 'c' ] } ] })), '{"a":[1,{"b":[2,"c"]}]}', 'in a literal, with a switch');
const base = [ 3, 0 ][Date.now() > 0 ? 0 : 1];
class Holder {
  deep = function deep(x) { return Array.isArray(x) ? x.map(y => deep(y)) : x + base; };
  static flat = function flat(x) { return Array.isArray(x) ? x.flatMap(y => flat(y)) : [ x ]; };
}
eq(new Holder().deep([ 1, [ 2 ] ]).join(), '4,5', 'a class field');
eq(Holder.flat([ 1, [ 2, [ 3 ] ] ]).join(), '1,2,3', 'a static field');
const byDefault = (x, f = function twice(n) { return n > 2 ? n : [ n ].map(y => twice(y + x))[0]; }) => f(0);
eq(byDefault(2), 4, 'a default value');

// more and fewer arguments, this, kinds of values
const gather = function self(a, b, ...rest) { return a === undefined ? 'none' : b === undefined ? self(...a) : [ a, b, rest.length, self() ].join(); };
eq(gather([ 1, 2, 3, 4 ]), '1,2,2,none', 'spread and rest');
const given = function self() { return arguments.length > 1 ? self(1) + arguments.length * 10 : arguments.length; };
eq(given(1, 2, 3), 31, 'arguments');
const receiver = { f: function self(first) { 'use strict'; return first ? self(false) : this; } };
eq(receiver.f(true), undefined, 'no this');
eq(receiver.f(false), receiver, 'this');
const mixed = function self(x) { return typeof x === 'number' ? (x > 3 ? x : self(x + 1)) : x + self(1); };
eq(mixed(0), 4, 'numbers');
eq(mixed('a'), 'a4', 'numbers and texts');

// the name can't be changed, but other things can have it
const kept = function fixed(n) { try { fixed = 5; } catch {} return n > 0 ? fixed(n - 1) : typeof fixed; };
eq(kept(2), 'function', 'assigned');
const parameter = function taken(taken) { return taken(1); };
eq(parameter(x => x + 1), 2, 'a parameter');
const written = function num(num) { num = num + 1; return () => num * 2; };
eq(written(1)(), 4, 'a parameter that is written to');
const variable = function inner(n) { var inner = m => m * 2; return inner(n); };
eq(variable(4), 8, 'a variable');
const block = function b(n) { { const b = m => m + 1; if (n > 0) return b(n); } return 0; };
eq(block(4), 5, 'a constant in a block');
let first = function self(n) { return n > 0 ? self(n - 1) : 'first'; };
const before = first;
first = () => 'second';
eq(before(2), 'first', 'its variable has another value');

const late = (start => async function wait(n) { await null; return (await Promise.all([ 0 ].map(() => n > 0 ? wait(n - 1) : start)))[0] + 1; })(10);
Promise.all([ late(3), late(0) ]).then(x => { eq(x.join(), '14,11', 'async'); console.log('ok'); });
