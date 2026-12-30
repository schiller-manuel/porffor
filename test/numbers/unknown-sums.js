// + over values nothing is known about: totals that begin as a number and turn into something else, texts that grow, sums passed on and given back
let failed = 0;
const is = (what, got, want) => { if (!Object.is(got, want)) { failed++; console.log(`${what}: ${typeof got} ${String(got).slice(0, 80)} instead of ${typeof want} ${String(want).slice(0, 80)}`); } };
const error = f => { try { return f(); } catch (e) { return e.constructor.name; } };
const data = JSON.parse('{"numbers":[3,1.5,-2],"texts":["a","b"],"late":[1,2,"x",3,4],"early":["x",1,2],"mixed":[1,true,null],"empty":[],"objects":[{"v":1},{"v":2},{"v":"z"}],"big":[9007199254740991,2],"zeros":[0,0]}');
const { numbers, texts, late, early, mixed, empty, objects } = data;

// the same total in every kind of loop
const totals = {
  index: a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; },
  of: a => { let s = 0; for (const x of a) s += x; return s; },
  reduce: a => a.reduce((s, x) => s + x, 0),
  each: a => { let s = 0; a.forEach(x => { s += x; }); return s; },
  before: a => { let s = 0; for (const x of a) s = s + x; return s; },
  while: a => { let s = 0, i = 0; while (i < a.length) s += a[i++]; return s; },
  recursive: a => { const f = i => i < 0 ? 0 : f(i - 1) + a[i]; return f(a.length - 1); },
  passed: a => { const add = (s, x) => s + x; let s = 0; for (const x of a) s = add(s, x); return s; },
  field: a => { const o = { s: 0 }; for (const x of a) o.s += x; return o.s; },
  element: a => { const r = [ 0 ]; for (const x of a) r[0] += x; return r[0]; },
  branches: a => { let s = 0; for (const x of a) { if (x === 'never') s = 'never'; else s += x; } return s; },
  two: a => { let s = 0, t = 0; for (const x of a) { s += x; t = s; } return t; },
  labels: a => { let s = 0; out: for (const x of a) { for (let i = 0; i < 2; i++) { if (i) continue out; s += x; } } return s; },
  tried: a => { let s = 0; for (const x of a) try { s += x; } finally { s = s; } return s; },
};
const total = (what, a, want) => { for (let r = 0; r < 3; r++) for (const name of Object.keys(totals)) is(`${what}, ${name}`, totals[name](a), want); };
total('numbers', numbers, 2.5);
total('late text', late, '3x34');
total('early text', early, '0x12');
total('texts', texts, '0ab');
total('mixed', mixed, 2);
total('nothing', empty, 0);
total('undefined', [ 1, undefined, 2 ], NaN);
total('undefined and a text', [ undefined, 'x' ], 'NaNx');
total('arrays', [ 1, [ 2, 3 ], {} ], '12,3[object Object]');
total('objects', [ 1, { valueOf: () => 5 }, { toString: () => '7' }, { [Symbol.toPrimitive]: hint => hint } ], '67default');
total('booleans', [ true, true ], 2);
total('wide text', [ 1, 'é', 'т', 2 ], '1éт2');
total('dates', [ new Date(NaN) ], '0Invalid Date');
total('zeros', data.zeros, 0);
total('infinite', [ Infinity, -Infinity ], NaN);
for (const name of Object.keys(totals)) {
  is(`BigInt, ${name}`, error(() => totals[name]([ 1, 2n ])), 'TypeError');
  is(`Symbol, ${name}`, error(() => totals[name]([ 1, Symbol('s') ])), 'TypeError');
  is(`thrown, ${name}`, error(() => totals[name]([ 1, { valueOf() { throw new RangeError('no'); } } ])), 'RangeError');
}

// totals that begin as something else
const from = (s, a) => { for (const x of a) s += x; return s; };
for (let r = 0; r < 2; r++) {
  is('from a text', from('', numbers), '31.5-2');
  is('from a BigInt', from(1n, [ 2n, 3n ]), 6n);
  is('from a BigInt to a text', from(1n, [ 2n, 'x', 3 ]), '3x3');
  is('from undefined', from(undefined, numbers), NaN);
  is('from null', from(null, numbers), 2.5);
  is('from an array', from([], numbers), '31.5-2');
  is('from minus zero', from(-0, []), -0);
  is('minus zeros', from(-0, [ -0, -0 ]), -0);
  is('from a number', from(10, objects.map(o => o.v)), '13z');
}

// fields, sums of sums, given back and passed on
is('fields', objects.reduce((s, o) => s + o.v, 0), '3z');
is('fields twice', objects.map(o => o.v + o.v).join(), '2,4,zz');
is('three', objects.map((o, i) => o.v + i + o.v).join(), '2,5,z2z');
is('with a text', objects.map(o => 'v' + o.v + '!').join(), 'v1!,v2!,vz!');
is('added to a number', objects.map(o => 1 + o.v).join(), '2,3,1z');
is('in order', (() => { const log = []; const o = n => ({ valueOf() { log.push(n); return n; } }); const [ a, b, c ] = [ o(1), o(2), o(3) ]; const s = a + b + c; return log.join() + s; })(), '1,2,36');
const pair = (a, b) => a + b, thrice = (a, b) => pair(pair(a, b), pair(b, a));
for (const [ a, b, want ] of [ [ 1, 2, 6 ], [ 'x', 1, 'x11x' ], [ 1, 'x', '1xx1' ], [ 1n, 2n, 6n ], [ null, true, 2 ], [ [], 1, '11' ], [ 0.1, 0.2, 0.1 + 0.2 + (0.2 + 0.1) ] ]) is('passed on', thrice(a, b), want);
const maybe = (a, b, c) => { let r = c ? a : 0; if (b) r += b; return r; };
is('either', [ maybe(1, 2, true), maybe('x', 2, true), maybe(1, 0, false), maybe(1, 'y', false), maybe([ 1 ], 'y', 1) ].join('|'), '3|x2|0|0y|1y');
const fib = n => n < 2 ? n : fib(n - 1) + fib(n - 2);
is('fib', data.numbers.map(n => fib(n * 4)).join(), '144,8,-8');
const walk = t => t === null ? 0 : walk(t.l) + t.v + walk(t.r);
is('tree', walk(JSON.parse('{"v":1,"l":{"v":2,"l":null,"r":null},"r":{"v":3,"l":{"v":4,"l":null,"r":null},"r":null}}')), 10);
is('tree with a text', walk(JSON.parse('{"v":1,"l":{"v":"x","l":null,"r":null},"r":null}')), '0x010');
is('kept', (() => { const all = []; let s = 0; for (const x of late) { s += x; all.push(s); } return all.map(x => typeof x + x).join(); })(), 'number1,number3,string3x,string3x3,string3x34');
is('compared', (() => { let s = 0, n = 0; for (const x of late) { s += x; if (s === '3x') n++; if (s > 2) n += 10; } return n; })(), 11);
is('captured', (() => { let s = 0; const add = x => { s += x; }, get = () => s; late.forEach(add); const first = get(); add('!'); return `${first} ${get()}`; })(), '3x34 3x34!');
is('captured and set', (() => { let s = 0; const set = x => { s = x; }, add = x => { s += x; }; add(1); set('text'); add(1); add('é'); set(5); add(1); return s; })(), 6);
is('captured from a text', (() => { let s = ''; const add = x => { s += x; }; for (const x of late) add(x); s += '.'; return s; })(), '12x34.');

// long texts that begin as a number, or stay one half of the time
const long = JSON.parse(`[${Array.from({ length: 20000 }, (_, i) => i % 1000 === 999 ? '"part of the text"' : i % 10)}]`);
let want = '';
{ let n = 0, i = 0; for (; typeof long[i] === 'number'; i++) n += long[i]; const parts = [ n ]; for (; i < long.length; i++) parts.push(long[i]); want = parts.join(''); }
for (const name of Object.keys(totals)) if (name !== 'recursive') is(`long, ${name}`, totals[name](long), want);
for (let r = 0; r < 40; r++) { // every other time a number
  let s = 0;
  for (let i = 0; i < 3000; i++) s += r % 2 ? i % 3 : long[i % 10] + '';
  if (r % 2 ? s !== 3000 : s.length !== 3001 || !s.startsWith('00123456789012')) { is('changing kinds', s, r); break; }
}
if (failed) throw new Error(`${failed} wrong`);
