// functions and classes declared in loops: new ones each iteration, usable everywhere in their block
const test = (want, make) => {
  const got = String(make());
  if (got !== want) throw new Error(make.name + ': got ' + got + ', want ' + want);
};

// only called
test('1,2,6', function recursive() {
  const out = [];
  for (let i = 1; i < 4; i++) {
    function fact(n) { return n < 2 ? 1 : n * fact(n - 1); }
    out.push(fact(i));
  }
  return out;
});
test('true,false,false,true', function mutual() {
  const out = [];
  for (let i = 0; i < 2; i++) {
    out.push(even(4 + i), odd(4 + i));
    function even(n) { return n === 0 || odd(n - 1); }
    function odd(n) { return n !== 0 && even(n - 1); }
  }
  return out;
});
test('20,20,21,21,22,22', function fromClosures() {
  const out = [], base = 10;
  for (let i = 0; i < 3; i++) {
    function plain(x) { return x * base; }
    const arrow = y => plain(y) + i;
    function conv(y) { return plain(y) + i; }
    out.push(arrow, conv);
  }
  return out.map(f => f(2));
});

// with variables of the loop, also only through another function
test('1,4,18', function variables() {
  const out = [];
  for (let i = 1; i < 4; i++) {
    function fact(n) { return n < 2 ? i : n * fact(n - 1); }
    out.push(fact(i));
  }
  return out;
});
test('22,22', function mutualVariables() {
  const out = [];
  for (let i = 0; i < 2; i++) {
    let depth = 0;
    function a(n) { depth++; if (n > 0) b(n - 1); }
    function b(n) { depth += 10; if (n > 0) a(n - 1); }
    a(3);
    out.push(depth);
  }
  return out;
});
test('23,25,27', function through() {
  const out = [];
  for (const x of [ 1, 2, 3 ]) {
    out.push(outer(10));
    function inner(k) { return k + x; }
    function middle(k) { return inner(k) * 2; }
    function outer(k) { return middle(k) + 1; }
  }
  return out;
});
test('6,4', function walks() {
  const out = [];
  for (const list of [ [ 1, [ 2, [ 3 ] ] ], [ [ 4 ] ] ]) {
    let sum = 0;
    function visit(x) { if (Array.isArray(x)) children(x); else sum += x; }
    function children(x) { x.forEach(visit); }
    visit(list);
    out.push(sum);
  }
  return out;
});

// kept, before and after the variables they read
test('1,2,5,10,9,18', function kept() {
  const out = [];
  for (let i = 0; i < 3; i++) {
    out.push(before);
    let x = i * 3;
    function before() { return x + i; }
    function after() { return before() * 2; }
    out.push(after);
    x++;
  }
  return out.map(f => f());
});
test('6,12,18', function keptRecursive() {
  const out = [];
  for (let i = 1; i < 4; i++) {
    function fact(n) { return n < 2 ? i : n * fact(n - 1); }
    out.push(fact);
  }
  return out.map(f => f(3));
});

// one function per iteration, whatever it reads
test('12', function identity() {
  const all = [];
  for (let i = 0; i < 3; i++) {
    function f() {}
    function g() { return g; }
    const h = function () {}, k = () => {};
    all.push(f, g, h, k);
    if (g() !== g || h === k) all.push('bad');
  }
  return new Set(all).size;
});
test('2,counted,0,12,counted,0', function properties() {
  const out = [];
  for (let i = 0; i < 2; i++) {
    function counted() { return ++counted.calls; }
    counted.calls = i * 10;
    counted();
    counted();
    out.push(counted.calls, counted.name, counted.length);
  }
  return out;
});
test('0,new0,false,f,1,new1,false,f', function written() {
  const out = [];
  for (let i = 0; i < 2; i++) {
    function f() { return i; }
    const old = f;
    f = () => 'new' + i;
    out.push(old(), f(), old === f, old.name);
  }
  return out;
});

// other kinds of functions
test('0,6,true,4,2-0,7,true,5', function kinds() {
  const out = [];
  for (let i = 1; i < 3; i++) {
    function* gen(n = i) { while (n-- > 0) yield n * i; }
    function Point(x) { this.x = x + i; }
    Point.prototype.get = function () { return this.x; };
    function count() { return arguments.length + i; }
    out.push([ ...gen() ].join('-'), new Point(5).get(), new Point(1) instanceof Point, count(1, 2, 3));
  }
  return out;
});

// in blocks of the loop
test('-1,1.5,6,2.5,9,three3,3.5', function blocks() {
  const out = [];
  for (const x of [ 1, 2, 3 ]) {
    if (x > 1) {
      const y = x * 2;
      out.push(f);
      function f() { return x + y; }
    } else {
      try {
        out.push(f);
        function f() { return -x; }
      } finally {}
    }
    switch (x) {
      case 3: {
        out.push(f);
        function f() { return 'three' + x; }
      }
    }
    while (true) {
      const z = x + 0.5;
      out.push(f);
      function f() { return z; }
      break;
    }
  }
  return out.map(f => f());
});

// classes that functions before them use
test('0,20,5,20,true,true,Item,1,21,6,21,true,true,Item', function classes() {
  const out = [];
  for (let i = 0; i < 2; i++) {
    const make = () => new Item(i);
    class Item {
      constructor(v) { this.v = v; }
      copy() { return new Item(this.v + 10); }
      static make() { return new this(i + 20); }
    }
    function other() { return new Item(i + 5); }
    out.push(make().v, make().copy().copy().v, other().v, Item.make().v, make() instanceof Item, other().copy() instanceof Item, Item.name);
  }
  return out;
});

const top = [];
for (const v of [ 'p', 'q' ]) {
  top.push(twice);
  const late = v + v;
  function twice() { return late; }
}
test('pp,qq', function global() { return top.map(f => f()); });

const waiting = [];
for (let i = 0; i < 3; i++) {
  async function later(n) { await null; return n === 0 ? i : later(n - 1); }
  waiting.push(later(i));
}
const results = await Promise.all(waiting);
test('0,1,2', function asyncs() { return results; });

console.log('ok');
