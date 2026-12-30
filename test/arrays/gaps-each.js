// one question about elements of several lists: each has its own gaps
const said = [], log = (...x) => said.push(x.join(' '));
const later = 'a,b'.concat(process.argv[5] ?? '').split(','), n = later.length + 5;
{ // numbers
  const show = v => { let s = v.length + ':'; for (let i = 0; i < v.length; i++) s += ' ' + (i in v ? v[i] : 'gap'); return s; };
  const make = k => { const q = [ 1, 2, 3 ]; let h; for (h = 0; h < 9; h += k) q[h + 1]++; return q; };
  log(show([ 4, 5, 6 ]), show(make(n)), show(make(3)), show([ 7 ]));
}
{ // texts
  const show = v => { let s = v.length + ':'; for (let i = 0; i < v.length; i++) s += ' ' + (i in v ? v[i] : 'gap'); return s; };
  const make = k => { const q = [ 'a', 'b' ]; q[k] = 'c'; return q; };
  log(show([ 'x', 'y' ]), show(make(n)), show(make(1)), show([ 'z' ]));
}
{ // objects
  const show = v => { let s = v.length + ':'; for (let i = 0; i < v.length; i++) s += ' ' + (i in v ? v[i].x : 'gap'); return s; };
  const make = k => { const q = [ { x: 1 }, { x: 2 } ]; q[k] = { x: 3 }; return q; };
  log(show([ { x: 1 } ]), show(make(n)), show(make(1)), show([]));
}
{ // doubles, one list with names
  const has = (v, i) => i in v, c = [ 1.5, 2.5 ], d = [ 1.5, 2.5 ]; d[n] = 3.5; d[later.length > 7 ? 'y' : 1] = 9;
  log(has(c, 1), has(c, n), has(d, n), has(d, n - 1), has(d, 1), has(d, 2), has(c, 2));
}
{ // literals
  const has = (v, i) => i in v;
  log(has(new Array(4), 1), has([ undefined ], 0), has([ 1 ], 0), has([ , 1 ], 0), has([ 'a' ], 0), has([ , 'a' ], 0), has([ , {} ], 0), has([ {} ], 0));
}
{ // booleans and null
  const has = (v, i) => i in v, a = [ true, false ], b = [ true, false ], c = [ null, null ]; a[n] = true; c[n] = null;
  log([ a, b, c ].map(x => [ 0, 1, 2, n - 1, n, n + 1 ].map(i => +has(x, i)).join('')).join());
}
{ // bigints and symbols
  const has = (v, i) => i in v, a = [ 1n, 2n ], b = [ 1n ], c = [ Symbol.iterator ]; a[n] = 3n; c[n] = Symbol.iterator;
  log([ a, b, c ].map(x => [ 0, 1, 2, n - 1, n, n + 1 ].map(i => +has(x, i)).join('')).join());
}
{ // removed ones
  const has = (v, i) => i in v, a = [ 1, 2, 3 ], b = [ 1, 2, 3 ], c = [ 1, 2, 3 ]; delete a[1]; b.pop(); c.length = 1; c.length = 3;
  log([ a, b, c ].map(x => [ 0, 1, 2, 3 ].map(i => +has(x, i)).join('')).join());
}

const want = [
  '3: 4 5 6 9: 1 3 3 gap gap gap gap gap NaN 8: 1 3 3 gap NaN gap gap NaN 1: 7',
  '2: x y 8: a b gap gap gap gap gap c 2: a c 1: z',
  '1: 1 8: 1 2 gap gap gap gap gap 3 2: 1 3 0:',
  'true false true false true false false',
  'false true true false true false false true',
  '110010,110000,110010',
  '110010,100000,100010',
  '1010,1100,1000'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
