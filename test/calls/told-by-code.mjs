// functions that unknown code also has, several of them at one call: they are told apart by their code
const said = [], say = (...a) => { said.push(a.join(' ')); };
const attempt = f => { try { return String(f()); } catch (e) { return e.name; } };
const zero = process.argv.length > 20 ? 1 : 0; // only known at run time

function plus(x) { return x.v + 1; }
function twice(x, y = 5) { return x.v * 2 + y; }
function strict(x) { 'use strict'; return this === undefined ? -x.v : x.v + this.v; }
const half = x => x.v / 2;
const adder = n => function (x) { return x.v + n; };
function counts(...all) { return all.length * 100 + arguments.length + all[0].v; }
function* steps(x) { yield x.v; yield x.v + 1; }
async function later(x) { return x.v; }
class Made { constructor(x) { this.v = x.v; } }
function Old(x) { if (!new.target) return 'no new'; this.v = x.v + 7; }
const a100 = adder(100 + zero), a200 = adder(200 + zero);
class A { constructor(x) { this.a = x; } who() { return 'A' + this.a; } }
class B { constructor(x) { this.b = x; } who() { return 'B' + this.b; } }
function C(x) { this.c = x; }
C.prototype.who = function () { return 'C' + this.c; };

const direct = n => { switch (n) { case 0: return plus; case 1: return twice; case 2: return strict; case 3: return half; case 4: return a100; case 5: return a200; default: return counts; } };
const odd = n => { switch (n) { case 0: return plus; case 1: return steps; case 2: return later; case 3: return Made; case 4: return Old; default: return half; } };
const mixed = n => { switch (n) { case 0: return plus; case 1: return undefined; case 2: return Math.abs; case 3: return { v: 1 }; case 4: return plus.bind(null, { v: 70 }); default: return half; } };
const parentOf = n => n === 0 ? A : n === 1 ? B : C;

const all = () => {
  const rest = [ { v: 3 }, 4, 5 ];
  for (let n = zero; n < 7; n++) {
    say('call', n, direct(n)({ v: n }), direct(n)({ v: n }, 1), direct(n)({ v: n }, 1, 2));
    say('spread', n, direct(n)(...rest), direct(n)(...rest.slice(0, 1)));
    say('this', n, direct(n).call({ v: 1000 }, { v: n }), direct(n).apply({ v: 2000 }, rest));
    say('callback', [ { v: 1 }, { v: 2 }, { v: 3 } ].map(direct(n)));
  }
  // what can't be called, only with new, or gives something else
  for (let n = zero; n < 6; n++) {
    say('odd', n, attempt(() => { const r = odd(n)({ v: 6 }); return typeof r === 'object' ? Object.prototype.toString.call(r) : r; }), attempt(() => new (odd(n))({ v: 8 }).v), attempt(() => odd(n)?.({ v: 2 }) === undefined));
    say('mixed', n, attempt(() => mixed(n)({ v: 6 })), attempt(() => new (mixed(n))({ v: 8 }).v), attempt(() => mixed(n)?.({ v: 2 }) === undefined));
  }
  for (let n = zero; n < 3; n++) {
    const o = { f: direct(n), v: 5 };
    say('method', n, o.f({ v: 50 }), o.f?.({ v: 51 }, 6));
    class Child extends parentOf(n) { constructor(x) { super(x * 2); this.own = x; } who() { return 'child of ' + super.who() + this.own; } }
    const c = new Child(n + 1);
    say('super', n, c.who(), c instanceof parentOf(n), Object.keys(c), new (parentOf(n))(4).who());
  }
  let now = plus;
  const swaps = x => { now = half; return x.v; };
  for (let n = zero; n < 3; n++) { now = n === 0 ? plus : n === 1 ? swaps : half; say('swap', now({ v: 9 }), now({ v: 9 })); }
};
// unknown code gets them after they were called and calls and changes them
all();
const shared = [ plus, twice, strict, half, a100, a200, counts, steps, later, Made, Old, A, B, C ];
globalThis[[ 'sha', 'red' ].join('')] = shared;
A.prototype[[ 'w', 'ho' ].join('')] = function () { return 'changed A' + this.a; };
all();
say(globalThis[[ 'sha', 'red' ].join('')].slice(0, 7).map(f => f({ v: 30 })));

const want = [
  'call 0 1 1 1',
  'spread 0 4 4',
  'this 0 1 4',
  'callback 2,3,4',
  'call 1 7 3 3',
  'spread 1 10 11',
  'this 1 7 10',
  'callback 2,5,8',
  'call 2 -2 -2 -2',
  'spread 2 -3 -3',
  'this 2 1002 2003',
  'callback -1,-2,-3',
  'call 3 1.5 1.5 1.5',
  'spread 3 1.5 1.5',
  'this 3 1.5 1.5',
  'callback 0.5,1,1.5',
  'call 4 104 104 104',
  'spread 4 103 103',
  'this 4 104 103',
  'callback 101,102,103',
  'call 5 205 205 205',
  'spread 5 203 203',
  'this 5 205 203',
  'callback 201,202,203',
  'call 6 107 208 309',
  'spread 6 306 104',
  'this 6 107 306',
  'callback 304,305,306',
  'odd 0 7 undefined false',
  'mixed 0 7 undefined false',
  'odd 1 [object Generator] TypeError false',
  'mixed 1 TypeError TypeError true',
  'odd 2 [object Promise] TypeError false',
  'mixed 2 NaN TypeError false',
  'odd 3 TypeError 8 TypeError',
  'mixed 3 TypeError TypeError TypeError',
  'odd 4 no new 15 false',
  'mixed 4 71 undefined false',
  'odd 5 3 TypeError false',
  'mixed 5 3 TypeError false',
  'method 0 51 52',
  'super 0 child of A21 true a,own A4',
  'method 1 105 108',
  'super 1 child of B42 true b,own B4',
  'method 2 55 56',
  'super 2 child of C63 true c,own C4',
  'swap 10 10',
  'swap 9 4.5',
  'swap 4.5 4.5',
  'call 0 1 1 1',
  'spread 0 4 4',
  'this 0 1 4',
  'callback 2,3,4',
  'call 1 7 3 3',
  'spread 1 10 11',
  'this 1 7 10',
  'callback 2,5,8',
  'call 2 -2 -2 -2',
  'spread 2 -3 -3',
  'this 2 1002 2003',
  'callback -1,-2,-3',
  'call 3 1.5 1.5 1.5',
  'spread 3 1.5 1.5',
  'this 3 1.5 1.5',
  'callback 0.5,1,1.5',
  'call 4 104 104 104',
  'spread 4 103 103',
  'this 4 104 103',
  'callback 101,102,103',
  'call 5 205 205 205',
  'spread 5 203 203',
  'this 5 205 203',
  'callback 201,202,203',
  'call 6 107 208 309',
  'spread 6 306 104',
  'this 6 107 306',
  'callback 304,305,306',
  'odd 0 7 undefined false',
  'mixed 0 7 undefined false',
  'odd 1 [object Generator] TypeError false',
  'mixed 1 TypeError TypeError true',
  'odd 2 [object Promise] TypeError false',
  'mixed 2 NaN TypeError false',
  'odd 3 TypeError 8 TypeError',
  'mixed 3 TypeError TypeError TypeError',
  'odd 4 no new 15 false',
  'mixed 4 71 undefined false',
  'odd 5 3 TypeError false',
  'mixed 5 3 TypeError false',
  'method 0 51 52',
  'super 0 child of changed A21 true a,own changed A4',
  'method 1 105 108',
  'super 1 child of B42 true b,own B4',
  'method 2 55 56',
  'super 2 child of C63 true c,own C4',
  'swap 10 10',
  'swap 9 4.5',
  'swap 4.5 4.5',
  '31,65,-30,15,130,230,131'
];
if (said.length !== want.length) throw new Error(`${said.length} lines instead of ${want.length}`);
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
