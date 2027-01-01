// closures made in loops: each one keeps the variables of its own iteration
const test = (want, make) => {
  const fns = [];
  make(fns);
  const got = fns.map(f => String(f())).join();
  if (got !== want) throw new Error(make.name + ': got ' + got + ', want ' + want);
};
const call = f => f();

test('0,1,2', function counter(fns) { for (let i = 0; i < 3; i++) fns.push(() => i); });
test('3,6', function constants(fns) { for (const x of [ 1, 2 ]) { const y = x * 2; fns.push(() => x + y); } });
test('15,22', function patterns(fns) { for (const [ a, { b = a } ] of [ [ 1, { b: 5 } ], [ 2, {} ] ]) fns.push(() => a * 10 + b); });
test('a,b', function keys(fns) { for (const k in { a: 1, b: 2 }) fns.push(() => k); });
test('3,4,5', function whiles(fns) { let n = 0; while (n < 3) { const m = n++; fns.push(() => m + n); } });
test('0,1,10,11', function nested(fns) { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) fns.push(() => i * 10 + j); });
test('5,5,5', function vars(fns) { for (var i = 0; i < 3; i++) { var x = i; fns.push(() => i + x); } });
test('012345,123456', function parts(fns) { for (let a = 0, b = 1, c = 2, d = 3, e = 4, f = 5; a < 2; a++, b++, c++, d++, e++, f++) fns.push(() => [ a, b, c, d, e, f ].join('')); });
test('20,21,22', function around(fns) { let base = 1; for (let i = 0; i < 3; i++) fns.push(() => base * 10 + i); base = 2; });
test('changed,0,1', function shadowed(fns) { let i = 'outer'; fns.push(() => i); for (let i = 0; i < 2; i++) fns.push(() => i); i = 'changed'; });
test('2,3,1', function inClosure(fns) { const add = n => { for (let k = 0; k < n; k++) fns.push(() => k + n); }; add(2); add(1); });
test('10,0,1,11,0,1', function recursion(fns, n = 1) { for (let i = 0; i < 2; i++) { fns.push(() => i + n * 10); if (n > 0) recursion(fns, n - 1); } });

// written after the closure was made, or by the closure
test('11,12,13,12', function written(fns) { for (let i = 0; i < 3; i++) { let n = i; fns.push(() => ++n); n += 10; } fns.push(fns[0]); });
test('1,3,5,2', function counterWritten(fns) { for (let i = 0; i < 6; i++) { fns.push(() => i++); i++; } fns.push(fns[0]); });
test('0,5', function skipped(fns) { for (let i = 0; i < 3; i++) { fns.push(() => i); if (i === 1) i = 5; } });
test('-2015', function sum(fns) { let total = 0; for (let i = 0; i < 100; i++) { if (i % 10 === 0) [ 1 ].forEach(x => { total += i + x; }); total -= i / 2; } fns.push(() => total); });

// in every part of the loop's head
test('0,0', function first(fns) { for (let i = 0, f = () => i; i < 2; i++) fns.push(f); });
test('0,1,2,3', function condition(fns) { for (let i = 0; fns.push(() => i), i < 3; i++); });
test('1,2,3', function update(fns) { for (let i = 0; i < 3; fns.push(() => i), i++); });
test('1,2,3', function updated(fns) { for (let i = 0; i < 3; i++, fns.push(() => i)); });
test('1,3,3,4', function updateAndBody(fns) { for (let i = 0; i < 4; fns.push(() => i), i++) { fns.push(() => i); i++; } });

// through closures that don't use the variable themselves
test('0,1,2', function through(fns) { for (let i = 0; i < 3; i++) { const f = () => i; call(() => call(() => { fns.push(() => f()); })); } });
test('0,1,2', function throughWritten(fns) { for (let i = 0; i < 3; i++) { let n = 0; call(() => call(() => { n += i; })); fns.push(() => n); } });
test('6,12', function self(fns) { for (let i = 0; i < 2; i++) { const fact = n => n < 2 ? 1 + i : n * fact(n - 1); fns.push(() => fact(3)); } });
test('0,1', function named(fns) { for (let i = 0; i < 2; i++) fns.push(function f(n = 2) { return n === 0 ? i : f(n - 1); }); });

// functions that only closures call
test('4,8', function called(fns) { for (const x of [ 1, 3 ]) { const next = x => x + 1, twice = function (x) { return x * 2; }; call(() => fns.push(() => twice(next(x)))); } });
test('2,3', function callsAnother(fns) { for (let i = 0; i < 2; i++) { const one = x => x + 1; const both = x => one(x) + 1; fns.push(() => both(i)); } });

// made before the variable's declaration ran
test('0,1,2', function early(fns) { for (let i = 0; i < 3; i++) { fns.push(() => x); let x = i; } });
test('0-1-5,1-2-10', function earlyConstants(fns) { for (let i = 0; i < 2; i++) { const get = () => [ a, b, C.n ].join('-'); fns.push(get); const a = i, b = a + 1; class C { static n = b * 5; } } });
test('3,13,23', function earlyWritten(fns) { for (let i = 0; i < 3; i++) { const inc = () => ++x; fns.push(inc); let x = i * 10; inc(); x++; } });
test('102,104', function earlyPattern(fns) { for (let i = 0; i < 2; i++) { fns.push(() => p + q + r); const { p, q: [ q ], ...rest } = { p: i, q: [ i + 1 ], z: 1 }; let r = rest.z; r += 100; } });
test('undefined,set', function earlyEmpty(fns) { for (let i = 0; i < 2; i++) { fns.push(() => x); let x; if (i) x = 'set'; } });
test('0,0,1,3', function earlyBlocks(fns) { for (let i = 0; i < 2; i++) switch (i) { case 0: case 1: { fns.push(() => x); let x = i; { fns.push(() => x + y); let y = i * 2; } } } });
test('5,6', function earlyClosures(fns) { for (let i = 0; i < 2; i++) { const a = () => b(3), b = function (x) { return x + c + i; }; let c = 1; fns.push(a); c++; } });

// in classes
test('0,7', function fields(fns) { for (let i = 0; i < 2; i++) { class A { x = i; static y = i * 2; #z = i * 3; get() { return this.x + A.y + this.#z + i; } } fns.push(() => new A().get()); } });
test('0,0,1,1', function fieldClosures(fns) { for (let i = 0; i < 2; i++) { class B { get = () => i; } fns.push(new B().get, new (class { f = () => () => i; })().f()); } });
test('0,0,5,6', function staticParts(fns) { for (let i = 0; i < 2; i++) { const base = i * 5; class A { static #p = base; static get() { return A.#p + i; } static { fns.push(() => base); } } fns.push(() => A.get()); } });
test('0,1', function classExpressions(fns) { for (let i = 0; i < 2; i++) { const make = () => class { v = (() => i)(); }; fns.push(() => new (make())().v); } });
test('0,2', function accessors(fns) { for (let i = 0; i < 2; i++) { const o = { get v() { return i; }, m() { return this.v + i; } }; fns.push(() => o.m()); } });

// next to loops over typed arrays, which keep their variables as machine numbers
test('1000,2024,3048,4072', function rarely(fns) { const a = new Float64Array(8); for (let i = 0; i < 5000; i++) { a[i & 7] += i * 0.5; if ((i & 1023) === 1000) fns.push(() => i); } });
test('1999,4047', function rarelyWritten(fns) { const a = new Int32Array(8); for (let i = 0; i < 5000; i++) { let t = i * 3; a[i & 7] += t; if ((i & 2047) === 2000) { fns.push(() => t + i); t = -1; } } });

// functions that stop in the loop
const list = [];
const make = function* () { for (let i = 0; i < 2; i++) { yield () => x; let x = i; const got = yield () => i + 1; x += got; } }();
for (let r = make.next(); !r.done; r = make.next(7)) list.push(r.value);
test('7,1,8,2', function generators(fns) { fns.push(...list); });

const top = [];
for (const x of [ 1, 3 ]) { const next = x => x + 1; call(() => top.push(() => next(x))); }
for (let i = 0, step = 2; i < 6; i += step) { const c = i * i; let d = c; top.push(() => i + c + d, () => late); d++; let late = i; late += 1; }
{ let inner = 1; top.push(() => inner); inner = 5; }
test('2,4,1,1,11,3,37,5,5', function global(fns) { fns.push(...top); });

const later = [];
for (let i = 0; i < 2; i++) { later.push(() => x); await null; let x = i; await null; later.push(() => i); x += 3; }
test('3,0,4,1', function awaits(fns) { fns.push(...later); });

console.log('ok');
