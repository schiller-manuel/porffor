// for in over arrays: only indices that are there, also when the loop takes some away, and the names of a match.
const said = [], say = (...a) => { said.push(a.map(String).join(' ')); };
const later = x => process.argv.length > 99 ? null : x;
const keys = (a, does = () => {}) => { let s = ''; for (const k in a) { does(k); s += k + ' '; } return s + a.length; };

{ const a = []; a[later(3)] = 1; a[later(5)] = 2; let s = ''; for (const k in a) s += typeof k + k + ' '; say(s, a.length); }
{ const a = [ 1, , 3, later(4) ]; let s = ''; for (const k in a) s += k; say(s); }
{ const a = [ later(1), 2, 3, 4 ]; let s = ''; for (const k in a) { a.length = 2; s += later(k); } say(s, a.length); }
{ const a = [ later(1.5), 2.5, 3.5 ]; let s = ''; for (const k in a) { a.pop(); s += later(k); } say(s, a.length); }
{ const a = [ 'a', later('b'), 'c' ]; let s = ''; for (const k in a) { a.shift(); s += later(k); } say(s, a.join()); }
{ const a = [ { n: later(1) }, { n: 2 }, { n: 3 } ]; let s = ''; for (const k in a) { if (k === '0') a.splice(1, 1); s += k + (a[k]?.n ?? '-'); } say(s, a.length); }
{ const a = [ true, later(false), true ]; let s = ''; for (const k in a) { a.push(true); s += k; } say(s, a.length); }
{ const a = [ undefined, later(1), 2 ]; let s = ''; for (const k in a) s += k; a.length = later(1); a[later(3)] = 4; for (const k in a) s += k; say(s); }
{
  const a = [ 'x', 'y', later('z') ], o = { p: later(1), q: 2 };
  let s = '';
  for (const v of [ a, o ]) for (const k in v) { if (v === a) a.length = later(1); s += k; }
  say(s);
}
{ const a = [ later(1), 2, 3 ], b = [ 'a', later('b') ]; let s = ''; for (const v of [ a, b, null, later('cd') ]) for (const k in v) { if (v === a) a.length = 2; s += k + ' '; } say(s); }
{ const a = [ later(1), 2 ]; let s = ''; for (const k in a) for (const l in a) { if (k + l === '01') a.pop(); s += k + l + ' '; } say(s); }
say(keys([ 1, 2, 3 ]), keys([ , 1 ]), keys('abc'));
const some = [ 1, 2, 3 ];
say(keys(some, () => { delete some[later(1)]; }), 1 in some);
{
  const cut = [ 1, 2, 3, 4 ], short = [ 1, 2, 3, 4 ], shorten = () => { short.length = later(1); };
  let s = '';
  for (const k in cut) { cut.length = 2; s += k; }
  for (const k in short) { shorten(); s += k; }
  say(s);
}
{ // a match has names as well
  const text = later('ab'), m = /(b)(x)?/.exec(text);
  let s = '';
  for (const k in m) s += k + ':' + m[k] + ' ';
  for (const k in text.match(/b|(c)/)) s += k + ' ';
  for (const k in text.match(/\w/g)) s += k + ' ';
  for (const k in /(c)/.exec(text)) s += k;
  say(s + m.length);
}

const want = [
  'string3 string5  6',
  '023',
  '01 2',
  '01 1',
  '01 c',
  '0113 2',
  '012 6',
  '01203',
  '0pq',
  '0 1 0 1 0 1 ',
  '00 01 ',
  '0 1 2 3 1 2 0 1 2 3',
  '0 2 3 false',
  '010',
  '0:b 1:b 2:undefined index:1 input:ab groups:undefined 0 1 index input groups 0 1 3'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
