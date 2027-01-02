// x ** 2 is x * x for everything that becomes a number, and fails like any other power for what doesn't
const text = x => Object.is(x, -0) ? '-0' : typeof x === 'object' && x !== null ? JSON.stringify(x) : String(x);
const check = (name, got, want) => {
  if (text(got) === text(want)) return;
  console.log(`${name}: ${text(got)}, not ${text(want)}`);
  process.exitCode = 1;
};
const thrown = f => { try { return f(); } catch (e) { return e.name; } };
const P = JSON.parse('[3, -4, 0.1, 1e200, 94906267, 65536, 3037000500, -1.5, 9, 0]');
const ints = P.map(x => x | 0);

const square = x => x ** 2;
const numbers = [ 0, -0, 1, -1, 0.1, -0.1, 1.1, 1e200, -1e200, 1e-200, 5e-324, 94906266, 94906267, -94906267, 2 ** 31, 2 ** 53, NaN, Infinity, -Infinity ];
for (const x of numbers) {
  check(`${text(x)} ** 2`, square(x), x * x);
  check(`Math.pow(${text(x)}, 2)`, Math.pow(x, 2), x * x);
}
check('-0 ** 2', square(P[9] * -1), 0);
check('0.1 ** 2', P[2] ** 2, 0.010000000000000002);
check('past 2 ** 53', ints[4] ** 2, 9007199515875289);
check('int32', ints[5] ** 2, 4294967296);
check('-int', (-ints[0]) ** 2, 9);

// what isn't a number
const values = JSON.parse('["12", "x", null, true, [ 7 ], [], {}, ""]');
values.push(undefined);
check('converted', values.map(x => text(x ** 2)).join(), '144,NaN,0,1,49,0,NaN,0,NaN');
check('Math.pow converts', values.map(x => text(Math.pow(x, 2))).join(), '144,NaN,0,1,49,0,NaN,0,NaN');

let calls = 0;
const counting = { valueOf() { calls++; return P[0]; } };
check('valueOf', counting ** 2, 9);
check('valueOf once', calls, 1);
check('Math.pow valueOf', Math.pow(counting, 2), 9);
check('Math.pow valueOf once', calls, 2);

const big = BigInt(P[0]);
check('BigInt', thrown(() => big ** 2), 'TypeError');
check('BigInt from valueOf', thrown(() => ({ valueOf: () => big }) ** 2), 'TypeError');
check('one of both', [ P[0], big ].map(x => thrown(() => x ** 2)).join(), '9,TypeError');
check('both BigInts', big ** 2n, 9n);
check('Math.pow of a BigInt', thrown(() => Math.pow(big, 2)), 'TypeError');
check('Symbol', thrown(() => Symbol() ** 2), 'TypeError');

// assignments, each target is found once
let v = P[1];
v **= 2;
check('variable', v, 16);
check('its value', v **= 2, 256);
const o = { n: P[7], get m() { calls++; return this.n; }, set m(x) { calls += 10; this.n = x; } };
o.n **= 2;
check('property', o.n, 2.25);
calls = 0;
o.m **= 2;
check('accessor', o.n, 5.0625);
check('accessor calls', calls, 11);
const list = [ P[0], P[1] ];
let at = 0;
list[at++] **= 2;
check('element', list, [ 9, -4 ]);
check('found once', at, 1);
let b = big;
check('BigInt variable', thrown(() => { b **= 2; }), 'TypeError');
check('it stays', b, 3n);

// with others
const sum = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return s; };
check('distance', sum([ P[0], P[1], P[2] ], [ P[7], P[0], P[1] ]), 20.25 + 49 + 4.1 * 4.1);
check('of integers', sum([ ints[0], ints[1], ints[5] ], [ ints[8], ints[0], -ints[5] ]), 36 + 49 + 131072 ** 2);
const grows = n => { let x = 3; const out = []; for (let i = 0; i < n; i++) { x **= 2; out.push(x); } return out; };
check('grows', grows(ints[8]).join(), '9,81,6561,43046721,1853020188851841,3.4336838202925124e+30,1.1790184577738583e+61,1.3900845237714473e+122,1.9323349832288915e+244');
const squares = n => { let s = 0; for (let i = -n; i < n; i++) s += i ** 2 + Math.pow(i, 2); return s; };
check('sum of squares', squares(ints[5] / 64 | 0), 1431656448);
check('order', ((v = P[0]) ** 2) + v, 12);
check('of a square', (P[0] ** 2) ** 2, 81);
check('right to left', 2 ** P[0] ** 2, 512);
check('minus', -(P[0] ** 2), -9);

// the square root
const root = x => x ** 0.5;
for (const x of numbers) {
  check(`${text(x)} ** 0.5`, root(x), x === -Infinity ? Infinity : Math.sqrt(x + 0));
  check(`Math.pow(${text(x)}, 0.5)`, Math.pow(x, 0.5), x === -Infinity ? Infinity : Math.sqrt(x + 0));
}
check('9 ** 0.5', P[8] ** 0.5, 3);
check('BigInt ** 0.5', thrown(() => big ** 0.5), 'TypeError');

// exponents that are only known when it runs
const powers = (x, n) => [ x ** n, Math.pow(x, n) ];
for (const n of [ 2, 0.5, 3, 0, -1 ]) for (const x of [ P[0], P[8], P[7] ]) {
  const [ a, b ] = powers(x, n);
  check(`${x} ** ${n}`, a, b);
}
check('to 0', NaN ** (P[9] | 0), 1);
check('1 to infinity', (P[0] - 2) ** Infinity, NaN);
