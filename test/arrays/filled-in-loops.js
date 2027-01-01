// lists that a loop fills, of every length around those their first block has room for
const some = JSON.parse('[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]');
const most = some.length * 4;
let bad = 0;
const is = (name, got, want) => { if (got !== want) { bad++; console.log(`${name}: ${got}, not ${want}`); } };
const junk = [];
const waste = i => { junk[i & 7] = { i, text: 'x' + i, list: [ i, i + 1 ] }; };

function ints(n) { const r = []; for (let i = 0; i < n; i++) r.push(i * 3); return r; }
function halves(n) { const r = []; for (let i = 0; i < n; i++) { r.push(i / 2); waste(i); } return r; }
function texts(n) { const r = []; for (let i = 0; i < n; i++) { r.push('t' + i); waste(i); } return r; }
function objects(n) { const r = []; for (let i = 0; i < n; i++) { r.push({ i }); waste(i); } return r; }
function mixed(n) { const r = []; for (let i = 0; i < n; i++) { r.push(i % 3 ? i % 3 > 1 ? 't' + i : undefined : i); waste(i); } return r; }
function started(n) { const r = [ -1, -2, -3 ]; for (let i = 0; i < n; i++) r.push(i); return r; }
function twoEach(n) { const r = []; for (let i = 0; i < n; i++) r.push(i, { i }); return r; }
function rows(n) { const all = []; for (let i = 0; i < n; i++) { const row = []; for (let k = 0; k < i; k++) { row.push(k); waste(k); } all.push(row); } return all; }
function twoWays(n) { const even = [], odd = []; for (let i = 0; i < n; i++) (i & 1 ? odd : even).push('n' + i); return even.join() + '|' + odd.join(); }
function again(n) { const r = []; for (let k = 0; k < 3; k++) { r.length = 0; for (let i = 0; i < n + k; i++) r.push(i + k); } return r; }
function upAndDown(n) { const r = []; let sum = 0; for (let i = 0; i < n; i++) { r.push(i); r.push(i + 1); sum += r.pop(); } return sum + ':' + r.length; }
function later(n) { const r = []; for (let i = 0; i < n; i++) r.push({ i }); r[n + 2] = { i: -1 }; return r.length + ':' + Object.keys(r).length + ':' + (n in r); }
function* counted(n) { for (let i = 0; i < n; i++) yield i; }
function spread(n) { const r = []; for (let i = 0; i < 3; i++) r.push(...counted(n)); return r; }

for (let n = 0; n <= most; n++) {
  const all = Array.from({ length: n }, (_, i) => i), text = f => all.map(f).join();
  is('ints ' + n, ints(n).join(), text(i => i * 3));
  is('halves ' + n, halves(n).join(), text(i => i / 2));
  is('texts ' + n, texts(n).join(), text(i => 't' + i));
  is('objects ' + n, objects(n).map(x => x.i).join(), text(i => i));
  is('mixed ' + n, mixed(n).join(), text(i => [ i, '', 't' + i ][i % 3]));
  is('started ' + n, started(n).join(), [ -1, -2, -3 ].concat(all).join());
  is('twoEach ' + n, twoEach(n).map(x => x.i ?? x).join(), text(i => i + ',' + i));
  is('rows ' + n, rows(n).map(x => x.length + ':' + x.join('')).join(), text(i => i + ':' + all.slice(0, i).join('')));
  is('twoWays ' + n, twoWays(n), all.filter(i => !(i & 1)).map(i => 'n' + i).join() + '|' + all.filter(i => i & 1).map(i => 'n' + i).join());
  is('again ' + n, again(n).join(), [ ...all, n, n + 1 ].map(i => i + 2).join());
  is('upAndDown ' + n, upAndDown(n), n * (n + 1) / 2 + ':' + n);
  is('later ' + n, later(n), n + 3 + ':' + (n + 1) + ':false');
  is('spread ' + n, spread(n).join(), [ ...all, ...all, ...all ].join());
  is('filter ' + n, all.filter(i => i % 3).length, n - Math.ceil(n / 3));
  is('filter objects ' + n, objects(n).filter(x => { waste(x.i); return x.i % 4; }).map(x => x.i).join(), all.filter(i => i % 4).join());
  is('filter mixed ' + n, mixed(n).filter(x => x !== undefined).join(), all.filter(i => i % 3 !== 1).map(i => i % 3 ? 't' + i : i).join());
  is('flatMap ' + n, all.flatMap(i => i & 1 ? [ i, i ] : i).join(), text(i => i & 1 ? i + ',' + i : i));
  is('flat ' + n, all.map(i => [ 'f' + i ]).flat().join(), text(i => 'f' + i));
}
if (bad) throw new Error(bad + ' wrong');
console.log('ok');
