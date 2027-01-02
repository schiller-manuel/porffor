// arithmetic on properties and elements nothing is known about: what is converted, in which order, and what it comes to
const check = (got, want, what) => {
  if (got !== want) throw new Error(`${what}:\n  got ${got}\n want ${want}`);
};
let log = [];
const say = (name, value) => ({ valueOf() { log.push(name); if (value instanceof Error) throw value; return value; } });
const parsed = text => JSON.parse(text);
const ops = {
  minus: (a, b) => a.v - b.v, plus: (a, b) => a.v + b.v, rest: (a, b) => a.v % b.v, power: (a, b) => a.v ** b.v, xor: (a, b) => a.v ^ b.v, far: (a, b) => a.v >>> b.v,
  less: (a, b) => a.v < b.v, most: (a, b) => a.v >= b.v, square: a => a.v ** 2, right: a => a.v - 1, left: (a, b) => 10 - b.v, text: a => a.v + 'x',
  mixed: (a, b) => (a.v - b.v) * (b.v - a.v) + a.v, same: a => a.v * a.v
};
const all = (a, b) => Object.keys(ops).map(k => {
  log = [];
  let r;
  try { r = ops[k](a, b); } catch (e) { r = e.name; }
  return (Object.is(r, -0) ? '-0' : typeof r === 'bigint' ? r + 'n' : String(r)) + (log.length ? '(' + log.join('') + ')' : '');
}).join(' ');
const pairs = [
  [ parsed('{ "v": 7 }'), parsed('{ "v": 2.5 }'), '4.5 9.5 2 129.64181424216494 5 1 false true 49 6 7.5 7x -13.25 49' ],
  [ parsed('{ "v": -0 }'), parsed('{ "v": 0 }'), '-0 0 NaN 1 0 0 false true 0 -1 10 0x -0 0' ],
  [ parsed('{ "v": "8" }'), parsed('{ "v": 3 }'), '5 83 2 512 11 1 false true 64 7 7 8x -258 64' ],
  [ parsed('{ "v": 4 }'), parsed('{ "v": null }'), '4 4 NaN 1 4 4 false true 16 3 10 4x -12 16' ],
  [ parsed('{}'), parsed('{ "v": 1 }'), 'NaN NaN NaN NaN 1 0 false false NaN NaN 9 undefinedx NaN NaN' ],
  [ { v: 6n }, { v: 4n }, '2n 10n 2n 1296n 2n TypeError false true TypeError TypeError TypeError 6x 2n 36n' ],
  [ { v: 6n }, { v: 4 }, 'TypeError TypeError TypeError TypeError TypeError TypeError false true TypeError TypeError 6 6x TypeError 36n' ],
  [ { v: say('a', 9) }, { v: say('b', 2) }, '7(ab) 11(ab) 1(ab) 81(ab) 11(ab) 2(ab) false(ab) true(ab) 81(a) 8(a) 8(b) 9x(a) -40(abbaa) 81(aa)' ],
  [ { v: say('a', new TypeError()) }, { v: say('b', 2) }, 'TypeError(a) TypeError(a) TypeError(a) TypeError(a) TypeError(a) TypeError(a) TypeError(a) TypeError(a) TypeError(a) TypeError(a) 8(b) TypeError(a) TypeError(a) TypeError(a)' ],
  [ { v: Symbol() }, { v: say('b', 2) }, 'TypeError TypeError(b) TypeError TypeError TypeError TypeError TypeError(b) TypeError(b) TypeError TypeError 8(b) TypeError TypeError TypeError' ],
  [ { v: 5 }, { v: Symbol() }, 'TypeError TypeError TypeError TypeError TypeError TypeError TypeError TypeError 25 4 TypeError 5x TypeError 25' ]
];
for (let r = 0; r < 3; r++) pairs.forEach(([ a, b, want ], i) => check(all(a, b), want, 'pair ' + i));

const sum = list => { let s = 0; for (const x of list) s += x; return s; };
const steps = o => { o.n += o.by; o.n *= 2; o.m -= o.by; o.list[0]++; o.list[1] -= o.list[0]; return JSON.stringify(o); };
const dist = (a, b) => { const x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); };
// what is left behind when a conversion throws in the middle of a loop
const tries = (a, b) => {
  let r = 0, seen = '';
  for (let i = 0; i < a.length; i++) {
    try { r += a[i] - b[i]; if (r > 100) throw r; seen += 'n'; }
    catch (e) { r = typeof e === 'number' ? -e : -1; seen += 'c'; }
    finally { r++; }
  }
  return seen + r;
};
for (let r = 0; r < 3; r++) {
  check(sum(parsed('[1, 2, 3.5, 0, -0]')), 6.5, 'sum');
  check(sum(parsed('[1, "2", 3]')), '123', 'sum with a text');
  check(sum(parsed('[1, null, 3, [4], 5]')), '445', 'sum with a list');
  check(steps(parsed('{ "n": 1, "by": 2, "m": "7", "list": [ 1, 2 ] }')), '{"n":6,"by":2,"m":5,"list":[2,0]}', 'steps');
  check(steps(parsed('{ "n": "1", "by": 2, "m": null, "list": [ "1", true ] }')), '{"n":24,"by":2,"m":-2,"list":[2,-1]}', 'steps with other values');
  check(dist(parsed('{ "x": 1, "y": 2 }'), parsed('{ "y": 6, "x": "4" }')), 5, 'distance');
  check(tries(parsed('[1, 2, 300, 4]'), parsed('[1, 5, 3, 4]')), 'nncn-294', 'too much');
  check(tries([ 1, Symbol(), 3 ], [ 1, 1, 1 ]), 'ncn3', 'symbols');
  check(tries([ 1, say('', 5), 3, say('', new Error()) ], [ 1, 1, 1, 1 ]), 'nnnc0', 'objects');
}
