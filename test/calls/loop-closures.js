// functions made in loops keep the variables of their iteration, however many functions are between, and know each other
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const all = (list, expected, what) => eq(list.map(f => f()).join(), expected, what);

(() => {
  'use strict';

  {
    const kept = [];
    for (const x of [ 1, 2, 3 ]) {
      const a = { v: x };
      const f = () => { const g = () => a.v; const h = () => g(); const k = () => h(); return () => k(); };
      kept.push(f(), f);
    }
    eq(kept.map((f, i) => i % 2 ? f()() : f()).join(), '1,1,2,2,3,3', 'through functions');
  }

  {
    const kept = [];
    for (const a of [ 1, 2 ]) for (const b of [ 3, 4 ]) {
      const both = () => a * 10 + b;
      const f = () => { const g = () => both() + a; const h = () => g(); return () => h() + b; };
      kept.push(f());
    }
    all(kept, '17,19,28,30', 'two loops');
  }

  {
    const kept = [];
    for (let i = 1; i < 4; i++) {
      const even = n => n === 0 ? `even${i}` : odd(n - 1);
      const odd = n => n === 0 ? `odd${i}` : even(n - 1);
      kept.push(() => even(i));
    }
    all(kept, 'odd1,even2,odd3', 'constants that need each other');
  }

  {
    const kept = [];
    for (let i = 1; i < 4; i++) {
      function down(n) { return n === 0 ? i : down(n - 1); }
      function a(n) { return n ? b(n - 1) : 'a' + i; }
      function b(n) { return n ? a(n - 1) : 'b' + i; }
      kept.push(() => down(5), () => a(i), () => b(i));
      eq(down === down, true, 'one function');
      down.left = i;
      eq(down.left, i, 'its properties');
      eq(new Set([ down, a, b, down ]).size, 3, 'as keys');
    }
    all(kept, '1,b1,a1,2,a2,b2,3,b3,a3', 'functions that need each other');
  }

  {
    const kept = [];
    let n = 0;
    while (n < 3) {
      kept.push(get, () => get());
      const k = n++;
      if (k === 1) continue;
      let left = k;
      function get() { return `${k}${typeof deep(1)}${deep(0)}`; }
      function deep(more) { return more ? () => k : left++; }
    }
    eq(kept.length, 6, 'all of them');
    all([ kept[0], kept[1], kept[0], kept[4], kept[5] ], '0function0,0function1,0function2,2function2,2function3', 'used above it');
  }

  {
    const kept = [];
    for (let i = 0; i < 3; i++) {
      function Point(x) { this.x = x + i; }
      Point.prototype.sum = function () { return this.x + i; };
      const make = x => new Point(x);
      kept.push(() => make(10).sum() + (make(1) instanceof Point ? 100 : 0));
      eq(new Point(1).constructor, Point, 'constructor');
    }
    all(kept, '110,112,114', 'constructors');
  }

  {
    const kept = [];
    for (let i = 0; i < 3; i++) {
      function* count() { yield i; yield* i < 2 ? [ i * 10 ] : again(); }
      function* again() { yield 'again' + i; }
      class Counter { static all() { return [ ...count() ].join('/'); } first = i; get last() { return this.first + i; } }
      kept.push(() => Counter.all(), () => new Counter().last);
    }
    all(kept, '0/0,0,1/10,2,2/again2,4', 'generators and classes');
  }

  {
    const kept = [];
    for (let i = 0; i < 6; i++) {
      const more = () => ++i;
      function read() { return i; }
      if (i % 2) more();
      kept.push(read, more);
    }
    all(kept, '0,1,2,3,4,5,6,7', 'variables that change');
  }
})();

// what a function in a block is called after it, only without strict
(() => {
  const kept = [];
  for (let i = 1; i < 4; i++) {
    kept.push(last, () => last(1));
    const k = i * 2;
    function last(n) { return n === 1 ? `last${k}` : last(1) + i; }
  }
  all(kept, 'last21,last2,last42,last4,last63,last6', 'without strict');
  eq(last(), 'last63', 'after the loop');

  let made = 0;
  do {
    eq(typeof later, 'function', 'before its line');
    function later() { return made; }
  } while (++made < 2);
  eq(later(), 2, 'a variable of the function around the loop');
})();

console.log('ok');
