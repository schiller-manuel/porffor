// for in over arrays that get names while the program runs: the indices, then these names.
const said = [], say = (...a) => { said.push(a.map(String).join(' ')); };
const later = x => process.argv.length > 99 ? null : x;

function shifted(l) { const r = []; for (const k in l) r[k + 1] = 5; let s = ''; for (const k in r) s += k + ':' + r[k] + ' '; return s + r.length; }
say(shifted([ 'a', 'b', 'c' ]), shifted([ 'a' ]), shifted([]));

function texts(names) { const r = [ 1, 2 ]; for (let i = 0; i < names.length; i++) r[names[i]] = i; let s = ''; for (const k in r) s += k + ':' + r[k] + ' '; return s + r.length; }
say(texts([ 'b', '4', 'a', '01' ]), texts([ 'x' + later(1) ]), texts([]));

function numbers(list) { const r = []; for (const x of list) r[x] = 'v' + x; let s = ''; for (const k in r) s += k + ' '; return s + r.length; }
say(numbers([ 2, 0.5, 0, -1, 4294967295, NaN ]), numbers([ 3, 1 ]), numbers([ later(1) / 4 ]));

{ // the loop is there before the name
  const r = [ later(7), 8 ];
  for (let n = 0; n < 3; n++) { let s = ''; for (const k in r) s += k + ':' + r[k] + ' '; say(s + r.length); if (n) r['n' + later(n)] = n; else r[later(3)] = 9; }
}
{ // names of a list of lists, each of its own
  const rows = [ [ 1.5 ], [ 2.5, 3.5 ], [] ];
  rows.forEach((row, i) => { row['row' + later(i)] = i / 2; });
  for (const row of rows) { let s = ''; for (const k in row) s += typeof k + k + '=' + row[k] + ' '; say(s + row.length); }
}
{ // deleted and given again
  const r = [ 'p', 'q' ], name = 'na' + later('me');
  let s = '';
  r[name] = 'n'; for (const k in r) s += k + ' ';
  delete r[name]; for (const k in r) s += k + ' ';
  r[name] = 'm'; r.length = 1; for (const k in r) { s += k + r[k] + ' '; delete r[name]; }
  say(s + r.length);
}
{ // a name for each that the loop itself goes over, not visited
  const r = [ 1, 2, 3 ];
  let s = '';
  for (const k in r) { r['of' + k] = r[k] * 2; s += k + ' '; }
  for (const k in r) s += k + r[k] + ' ';
  say(s + r.length);
}

const want = [
  '11:5 21:5 01:5 22 01:5 0 0',
  '0:1 1:2 4:1 b:0 a:2 01:3 5 0:1 1:2 x1:0 2 0:1 1:2 2',
  '0 2 0.5 -1 4294967295 NaN 3 1 3 4 0.25 0',
  '0:7 1:8 2',
  '0:7 1:8 3:9 4',
  '0:7 1:8 3:9 n1:1 4',
  'string0=1.5 stringrow0=0 1',
  'string0=2.5 string1=3.5 stringrow1=0.5 2',
  'stringrow2=1 0',
  '0 1 name 0 1 0p 1',
  '0 1 2 01 12 23 of02 of14 of26 3'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
