// functions called in loops that can't, or can't always, be read in place of their calls
const failed = [];
const is = (name, expected, ...values) => {
  const text = values.map(x => Object.is(x, -0) ? '-0' : String(x)).join(' ');
  if (text !== expected) failed.push(`${name}: ${text}, expected ${expected}`);
};
const caught = fn => { try { return fn(); } catch (e) { return `${e.name}: ${e.message}`; } };

// values that are no numbers
{
  const add = (a, b) => a + b, half = x => x / 2, neg = x => -x, pick = (a, b) => a > b ? a : b;
  const run = (list, x) => { let s = 0; for (let i = 0; i < list.length; i++) s = add(s, half(list[i])) + pick(neg(x), list[i]); return s; };
  is('values', '9 2.521.53 NaN 3 0 NaNa 13.5', run([ 1, 2, 3 ], 1), run([ 1, '2', 3 ], 1), run([ 1, , 3 ], 1), run([ 1, null, true ], '5'), run([ 0, -0 ], 0), run([ 'a' ], 1), run([ { valueOf: () => 4 }, 5 ], 1));
  const join = (list, x) => { let s = x; for (let i = 0; i < list.length; i++) s = add(s, list[i]); return s; };
  is('text', '6 123 123 3.53', join([ 1, 2, 3 ], 0), join([ 1, 2, 3 ], ''), join([ 1, '2', 3 ], 0), join([ 1.5, 2, [ 3 ] ], 0));
}

// a call is taken back when a later part of the iteration can't be done
{
  let seed = 1, calls = 0;
  const next = () => { seed = (seed * 1103 + 12345) & 0x7fffffff; calls++; return seed; };
  const log = [];
  const put = x => { log[log.length] = x; };
  const run = list => {
    let s = 0;
    for (let i = 0; i < list.length; i++) {
      s += next() % 10;
      put(s);
      s += list[i];
    }
    return s;
  };
  const list = Array.from({ length: 40 }, (_, i) => i % 9 === 8 ? String(i) : i);
  is('taken back', '70839810111612913414315616717018319020721222923224925626727028529230931032733234735836737038939 40 1240225729 40 8|17|24|27|32|39|50|57|70|7083|708398|708398101', run(list), calls, seed, log.length, log.slice(0, 12).join('|'));
}

// functions that throw, for some values
{
  const check = x => { if (x > 7) throw new RangeError('too much: ' + x); return x * 2; };
  let done = 0;
  const run = n => { let s = 0; for (let i = 0; i < n; i++) { s += check(i); done++; } return s; };
  is('throw', '20 RangeError: too much: 8 13', caught(() => run(5)), caught(() => run(20)), done);
  const part = x => x < 3 ? x : missing + x;
  const go = n => { let s = 0; for (let i = 0; i < n; i++) s += part(i); return s; };
  is('missing', '3 ReferenceError: missing is not defined', caught(() => go(3)), caught(() => go(5)));
}

// before a variable has its function
{
  const run = () => { let s = 0; for (let i = 0; i < 3; i++) s += early(i); return s; };
  is('early', 'TypeError', caught(run).replace(/:.*/, ''));
  var early = x => x + 1;
  is('late', '6', caught(run));
  const loop = () => { let s = 0; for (let i = 0; i < 3; i++) s += lexical(i); return s; };
  is('lexical', 'error', caught(loop).replace(/.*Error:.*/, 'error'));
  const lexical = x => x + 2;
  is('lexical', '9', caught(loop));
}

// replaced functions
{
  let f = x => x + 1;
  const run = () => { let s = 0; for (let i = 0; i < 4; i++) { s += f(i); if (i === 1) f = x => x * 100; } return s; };
  is('replaced', '503 600', run(), run());
}
function declared(x) { return x + 1; }
{
  const run = () => { let s = 0; for (let i = 0; i < 4; i++) s += declared(i); return s; };
  const first = run();
  declared = x => x * 10;
  is('declared', '10 60', first, run());
}

// recursion, arguments, this, more than one of a function
{
  const fact = n => n < 2 ? 1 : n * fact(n - 1), down = function me(n) { return n > 0 ? 1 + me(n - 1) : 0; };
  function count() { return arguments.length; }
  function first(a) { 'use strict'; arguments[0] = 9; return a; }
  function self() { return this === undefined || this === globalThis ? 1 : 2; }
  let s = 0;
  for (let i = 0; i < 8; i++) s += fact(i) + down(i) * 1000 + count(i, 1, 2) + first(i) + self();
  is('recursion', '33974', s);
  const tree = n => { let s = 1; for (let i = 0; i < n; i++) s += tree(i); return s; };
  is('own function', '256', tree(8));
}

// closures over variables of a loop or a block
{
  const kept = [];
  let s = 0;
  for (let k = 0; k < 4; k++) {
    const mul = x => x * k;
    kept.push(mul);
    if (k === 1) var old = x => x + k * 1000;
    for (let i = 0; i < 5; i++) s += mul(i) + (k > 0 ? old(i) : 0);
    k += 0;
  }
  is('closures', '15090 0|10|20|30', s, kept.map(f => f(10)).join('|'));
  const make = n => {
    let total = 0;
    const add = x => { total += x * n; return total; }, get = x => n + x;
    return m => { let s = 0; for (let i = 0; i < m; i++) s += add(i) + get(i); return s * 1000 + total; };
  };
  const a = make(2), b = make(3);
  is('counters', '34012 48018 31014 21018', a(4), b(4), a(2), b(1));
  for (let i = 0, f = x => x + i; i < 6; i++) s += f(i);
  is('head', '15105', s);
}

// objects handed over
{
  const dot = (a, b) => a.x * b.x + a.y * b.y, len = v => Math.sqrt(dot(v, v)), size = list => list.length, last = list => list[list.length - 1];
  const p = { x: 1.5, y: 2 }, q = { x: -1, y: 0.5 }, strange = { get x() { return 3; }, y: '4' }, list = [ 1, 2, 3 ];
  const run = (a, b) => { let s = 0; for (let i = 0; i < 6; i++) { s += dot(a, b) * i + len(a) + size(list) + last(list); } return s; };
  is('objects', '43.5 35.208203932499366 238.5 441 NaN TypeError', run(p, q), run(q, p), run(p, strange), run(strange, strange), run(p, { x: 1 }), caught(() => run(p, null)).replace(/:.*/, ''));
  let moved = 0;
  const move = (o, by) => { o.x += by; moved++; };
  for (let i = 0; i < 5; i++) { move(p, i); move(q, 1); }
  is('moved', '11.5 4 10', p.x, q.x, moved);
}

// -0 and big numbers
{
  const neg = x => -x, mul = (a, b) => a * b, id = x => x;
  let zero = 1, s = 0, big = 1;
  for (let i = 3; i >= 0; i--) { zero = neg(i); s += 1 / mul(id(i), -1) === -Infinity ? 1 : 0; big = mul(big, 1e6) + i; }
  is('zero', '-0 1 1.000003000002e+24', zero, s, big);
}

if (failed.length > 0) throw new Error(failed.join('\n'));
console.log('ok');
