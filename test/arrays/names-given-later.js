// arrays that get properties by names only known at runtime, read by their own name
const said = [], log = (...x) => said.push(x.join(' '));
const names = ('size|length|2' + (process.argv[5] ?? '')).split('|');
{ // through a variable that only sometimes holds the array
  const f = n => {
    let p = { size: [ n, 4 ] };
    const r = [];
    for (const k of names) if (Object.hasOwn(n % 2 ? r : p, k === 'x')) log('has it');
    if (n % 2) p = r;
    for (const k of names) p[k] = n;
    log(p.size, r.size, r.length, 'size' in r, r.other);
  };
  for (const n of [ 1, 2, 7 ]) f(n);
}
{ // read first, written later
  const g = (list, to) => { const was = list.size; for (const k of names) to[k] = 5; return was + ' ' + list.size; };
  const a = [ 1, 2, 3 ], b = [ 4 ];
  log(g(a, {}), g(a, a), g(a, b), g(b, a), a.length, b.length);
}
{ // of two arrays
  const put = (to, k, v) => { to[k] = v; return to; };
  const a = put([ 3, 1, 2 ], names[0], 'one'), b = put([ 3 ], names[1], 0);
  log(a.size, b.size, a.length, b.length, Object.keys(a), Object.keys(b));
}

const want = [
  '1 1 3 true ',
  '2  0 false ',
  '7 7 7 true ',
  'undefined undefined undefined 5 5 5 5 5 5 5',
  'one  3 0 0,1,2,size '
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
