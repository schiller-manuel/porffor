// loops that make lists longer or shorter keep how many elements they have and where those are
const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got}, not ${want}`); };
const P = JSON.parse('{"few":[3,1,4,1,5,9,2,6],"big":2147483630,"huge":9007199254740980,"half":0.5,"text":"w"}');
const N = process.argv.length + 38, one = P.few[1], list = [];
for (let i = 0; i < N; i++) list.push((i * 7919) % 101);
const ends = r => `${r.length}: ${r.slice(0, 3).join()} … ${r.slice(-3).join()}`;

{
  const r = [];
  for (let i = 0; i < N; i++) r.push(i * 3);
  let s = 0;
  for (let i = 0; i < r.length; i++) s += r[i];
  same('whole numbers', `${r.length}: ${r.join(' ')}, ${s}`, '40: 0 3 6 9 12 15 18 21 24 27 30 33 36 39 42 45 48 51 54 57 60 63 66 69 72 75 78 81 84 87 90 93 96 99 102 105 108 111 114 117, 2340');
}
{
  const r = [], big = P.big | 0;
  for (let i = 0; i < N; i++) r.push(big + i);
  same('sums above int32', `${r.length}: ${r.join(' ')}`, '40: 2147483630 2147483631 2147483632 2147483633 2147483634 2147483635 2147483636 2147483637 2147483638 2147483639 2147483640 2147483641 2147483642 2147483643 2147483644 2147483645 2147483646 2147483647 2147483648 2147483649 2147483650 2147483651 2147483652 2147483653 2147483654 2147483655 2147483656 2147483657 2147483658 2147483659 2147483660 2147483661 2147483662 2147483663 2147483664 2147483665 2147483666 2147483667 2147483668 2147483669');
}
{
  const r = [];
  let s = P.huge | 0;
  for (let i = 0; i < N; i++) { s += list[i] * 1e14; r.push(s); }
  same('sums above 2 ** 53', `${r.length}: ${r.join(' ')}`, '40: -12 4099999999999988 12299999999999988 14499999999999988 20799999999999988 21099999999999988 25499999999999988 33999999999999988 36499999999999980 43099999999999980 43699999999999980 48399999999999980 57199999999999980 59999999999999980 66899999999999980 67799999999999980 72799999999999980 81899999999999980 84999999999999980 92199999999999980 93399999999999980 98699999999999980 108099999999999980 111499999999999980 118999999999999980 120499999999999980 126099999999999980 135799999999999980 139499999999999980 147300000000000000 149100000000000000 155000000000000000 165000000000000000 169000000000000000 177100000000000000 179200000000000000 185400000000000000 185600000000000000 189900000000000000 198300000000000000');
}
{
  const r = [];
  let s = 0;
  for (let i = 0; i < N; i++) { s += list[i]; r.push(s, -s, s * 1e9 - 7); }
  same('sums and products', `${r.length}: ${r.join(' ')}`, '120: 0 0 -7 41 -41 40999999993 123 -123 122999999993 145 -145 144999999993 208 -208 207999999993 211 -211 210999999993 255 -255 254999999993 340 -340 339999999993 365 -365 364999999993 431 -431 430999999993 437 -437 436999999993 484 -484 483999999993 572 -572 571999999993 600 -600 599999999993 669 -669 668999999993 678 -678 677999999993 728 -728 727999999993 819 -819 818999999993 850 -850 849999999993 922 -922 921999999993 934 -934 933999999993 987 -987 986999999993 1081 -1081 1080999999993 1115 -1115 1114999999993 1190 -1190 1189999999993 1205 -1205 1204999999993 1261 -1261 1260999999993 1358 -1358 1357999999993 1395 -1395 1394999999993 1473 -1473 1472999999993 1491 -1491 1490999999993 1550 -1550 1549999999993 1650 -1650 1649999999993 1690 -1690 1689999999993 1771 -1771 1770999999993 1792 -1792 1791999999993 1854 -1854 1853999999993 1856 -1856 1855999999993 1899 -1899 1898999999993 1983 -1983 1982999999993');
}
{
  const r = [], half = +P.half;
  for (let i = 0; i < N; i++) r.push(i & 1 ? i * half : i);
  same('doubles and whole numbers', `${r.length}: ${r.join(' ')}`, '40: 0 0.5 2 1.5 4 2.5 6 3.5 8 4.5 10 5.5 12 6.5 14 7.5 16 8.5 18 9.5 20 10.5 22 11.5 24 12.5 26 13.5 28 14.5 30 15.5 32 16.5 34 17.5 36 18.5 38 19.5');
}
{
  const r = [];
  for (let i = 0; i < N; i++) r.push(list[i] === 0 ? -0 : 0 / list[i]);
  same('-0', `${r.length}: ${r.filter(x => Object.is(x, -0)).length}`, '40: 1');
}
{
  const texts = [], tests = [], mixed = [], word = `${P.text}`;
  for (let i = 0; i < N; i++) { texts.push(word + i); tests.push(i % 3 === 0); mixed.push(i % 4 === 0 ? i : i % 4 === 1 ? word : i % 4 === 2 ? null : undefined); }
  same('texts', `${texts.length}: ${texts.join(' ')}`, '40: w0 w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 w13 w14 w15 w16 w17 w18 w19 w20 w21 w22 w23 w24 w25 w26 w27 w28 w29 w30 w31 w32 w33 w34 w35 w36 w37 w38 w39');
  same('booleans', `${tests.length}: ${tests.join(' ')}`, '40: true false false true false false true false false true false false true false false true false false true false false true false false true false false true false false true false false true false false true false false true');
  same('mixed', `${mixed.length}: ${mixed.join(' ')}`, '40: 0 w   4 w   8 w   12 w   16 w   20 w   24 w   28 w   32 w   36 w  ');
}
{
  const r = [];
  let t = 0;
  for (let i = 0; i < N; i++) t = t * 3 % 1009 + r.push(i, -i) + r.push();
  same('the new length', `${t} ${ends(r)}`, '746 80: 0,0,1 … -38,39,-39');
}
{
  const r = [ 1 ];
  for (let i = 0; i < r.length && r.length < 60; i++) r.push(r[i] + r.length, r[i] - i);
  same('the list gone over', `${r.length}: ${r.join(' ')}`, '61: 1 2 1 5 1 6 -1 12 2 10 -3 17 1 12 -7 27 5 19 -6 29 1 18 -13 40 6 26 -11 39 -1 22 -21 58 12 38 -11 54 2 31 -24 68 10 42 -19 61 -3 32 -35 87 17 55 -18 77 1 42 -37 94 12 56 -29 81 -7');
}
{
  const r = [ 5 ], q = one === 1 ? r : [];
  let t = 0;
  for (let i = 0; i < N; i++) { r.push(i); t += q.length; q.push(-i); t += r.length * 2 + r[r.length - 1]; }
  same('two names', `${t} ${ends(r)} ${ends(q)}`, '4220 81: 5,0,0 … -38,39,-39 81: 5,0,0 … -38,39,-39');
}
{
  const a = [], b = [];
  let t = 0;
  for (let i = 0; i < N; i++) { const c = list[i] & 1 ? a : b; c.push(list[i]); t += a.length * 3 + b.length; if (b.length > 5) t += b[5]; }
  same('one of two', `${t} ${a.join(' ')} | ${b.join(' ')}`, '1794 41 63 3 85 25 47 69 9 91 31 53 75 15 97 37 59 81 21 43 | 0 82 22 44 66 6 88 28 50 72 12 94 34 56 78 18 100 40 62 2 84');
}
{
  const rows = [ [], [ 1 ], [ 1, 2 ] ];
  let t = 0;
  for (let i = 0; i < N; i++) { rows[i % 3].push(i); const row = rows[list[i] % 3]; t += row.length; if (row.length) t += row[row.length - 1]; }
  same('rows', `${t} ${rows.map(r => r.join(' ')).join(' | ')}`, '1049 0 3 6 9 12 15 18 21 24 27 30 33 36 39 | 1 1 4 7 10 13 16 19 22 25 28 31 34 37 | 1 2 2 5 8 11 14 17 20 23 26 29 32 35 38');
}
{
  const rows = [];
  for (let i = 0; i < 12; i++) { const row = []; for (let k = 0; k < i; k++) { row.push(k * i); if (rows.length) rows[rows.length - 1].push(-k); } rows.push(row); }
  same('rows in rows', `${rows.map(r => r.join(' ')).join(' | ')}`, '0 | 0 0 -1 | 0 2 0 -1 -2 | 0 3 6 0 -1 -2 -3 | 0 4 8 12 0 -1 -2 -3 -4 | 0 5 10 15 20 0 -1 -2 -3 -4 -5 | 0 6 12 18 24 30 0 -1 -2 -3 -4 -5 -6 | 0 7 14 21 28 35 42 0 -1 -2 -3 -4 -5 -6 -7 | 0 8 16 24 32 40 48 56 0 -1 -2 -3 -4 -5 -6 -7 -8 | 0 9 18 27 36 45 54 63 72 0 -1 -2 -3 -4 -5 -6 -7 -8 -9 | 0 10 20 30 40 50 60 70 80 90 0 -1 -2 -3 -4 -5 -6 -7 -8 -9 -10 | 0 11 22 33 44 55 66 77 88 99 110');
}
{
  const r = list.slice(), gone = [];
  let t = 0;
  while (r.length > 2) { const x = r.pop(); t = (t * 5 + x) % 10007; gone.push(x); if (x % 5 === 0) r.pop(); }
  r.pop(); r.pop();
  const none = [];
  for (let i = 0; i < 3; i++) none.push(r.pop());
  same('pop', `${t} ${gone.join(' ')} | ${none.join()} ${none.length} ${r.length}`, '2028 84 43 2 62 21 81 40 59 18 78 37 97 56 15 34 94 53 12 72 31 91 50 69 28 88 47 6 66 25 44 3 63 22 82 | ,, 3 0');
}
{
  const open = [ 0 ], seen = [];
  for (let i = 0; i < N; i++) seen.push(0);
  let t = 0, most = 0;
  while (open.length) {
    const x = open.pop();
    if (seen[x]) continue;
    seen[x] = ++t;
    for (let k = 1; k < 4; k++) { const y = (x * k + 7) % N; if (!seen[y]) open.push(y); }
    if (open.length > most) most = open.length;
  }
  same('a stack', `${t} ${most} ${seen.join(' ')}`, '40 37 1 34 24 19 14 37 22 2 30 7 35 4 18 21 6 17 20 25 26 15 32 27 38 11 16 23 40 29 3 5 28 31 10 39 8 9 12 36 33 13');
}
{
  const q = [ 1 ];
  let t = 0, n = 0;
  while (q.length) { const x = q.shift(); t = (t * 3 + x + q.length) % 10007; n++; if (x < 60) q.push(x * 2, x * 2 + 1); }
  for (let i = 0; i < 3; i++) t += q.shift() === undefined ? 1 : 1000;
  same('a queue', `${t} ${n} ${q.length}`, '9039 119 0');
}
{
  const q = [ 1 ];
  let t = 0;
  for (let h = 0; h < q.length; h++) { const x = q[h]; t += x; if (x < 60) { q.push(x * 2); q.push(x * 2 + 1); } }
  same('a queue that stays', `${t} ${ends(q)}`, '7140 119: 1,2,3 … 117,118,119');
}
{
  const r = [];
  let t = 0;
  for (let i = 0; i < N; i++) { r.push(i); r.push(i + 1); if (i % 5 === 4) r.length = i; t += r.length; if (i % 7 === 6) r.length += 2; }
  same('length', `${t} ${r.length}: ${r.join(' ')} ${5 in r} ${r.length - 1 in r}`, '884 39: 0 1 1 2 5 6 6 7  10 11 11 12 12 15 16 16 17 17 20 21   21 25 26 26 27 27 30 31 31 32 32   35 36 36 true true');
}
{
  const r = [ 1, 2, 3 ], q = [ 9, 8, 7, 6, 5, 4 ];
  let t = 0, n = 0;
  for (const x of r) { t += x; if (r.length < 50) r.push(x + 3); }
  for (const x of q) { t = t * 2 + x; n++; if (x & 1) q.pop(); }
  same('for of', `${t} ${n} ${ends(r)} ${q.join(' ')}`, '20524 4 50: 1,2,3 … 48,49,50 9 8 7 6');
}
{
  const r = [];
  let s = P.big | 0, t = 0;
  for (let i = 0; i < N; i++) { r.push(i); s += i; t += r[i] + r.length; r.push(s | 0); r.pop(); }
  same('a sum that gets too large on the way', `${s} ${t} ${r.join(' ')}`, '2147484410 1600 0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39');
}
{
  let r = null, n = 0;
  for (let i = 0; i < N; i++) { if (i === 5) r = [ -1 ]; if (r) r.push(i); if (i === 30) r = null; n += r ? r.length : 1; }
  same('not there all the time', `${n}`, '365');
  let text = '';
  try { const no = n < 0 ? [ 1 ] : null; for (let i = 0; i < 3; i++) no.push(i); } catch (e) { text = e.constructor.name; }
  same('never there', text, 'TypeError');
}
{
  const r = [];
  let t = 0;
  for (let i = 0; i < N; i++) { r.push(i); if (i % 6 === 5) r[r.length + 2] = -i; t += (i in r ? 1 : 100) + (r.length - 2 in r ? 1 : 1000); r.push(r[r.length - 3] ?? 7); }
  same('holes', `${t} ${r.length}: ${r.join(' ')}`, '7469 98: 0 7 1 0 2 1 3 2 4 3 5   -5 7 6 -5 7 6 8 7 9 8 10 9 11   -11 7 12 -11 13 12 14 13 15 14 16 15 17   -17 7 18 -17 19 18 20 19 21 20 22 21 23   -23 7 24 -23 25 24 26 25 27 26 28 27 29   -29 7 30 -29 31 30 32 31 33 32 34 33 35   -35 7 36 -35 37 36 38 37 39 38');
}
{
  const r = [], q = [];
  let t = 0;
  for (let i = 0; i < N; i++) {
    r.push(i % 3 ? i : 'x' + i);
    q.push(i % 4 ? [ i ] : i);
    if (typeof r[r.length - 1] === 'string') t += 100;
    if (Array.isArray(q[i])) { r.push(q.length); t += q[i].length + r.length; }
  }
  same('what they are', `${t} ${q.length} ${ends(r)}`, '2525 40 70: x0,1,2 … 39,x39,40');
}
{
  const r = [];
  for (let i = 0; i < 30; i++) { r.push(i, i + 1, i + 2); r.shift(); if (i & 1) r.shift(); }
  let t = 0;
  for (let i = 0; i < N; i++) { t += r[i % r.length]; r.push(t & 255); if (i % 3 === 0) t += r.shift(); }
  same('from the front', `${t} ${r.length}: ${r.join(' ')}`, '1691 71: 21 20 21 22 21 22 23 22 23 24 23 24 25 24 25 26 25 26 27 26 27 28 27 28 29 28 29 30 29 30 31 15 47 63 80 113 131 150 186 206 225 6 26 47 85 107 130 171 195 218 4 28 53 96 122 149 195 223 250 41 69 98 146 176 207 18 81 161 55 205 135');
}
{
  // enough of them for the collector to run in between
  const nodes = [], kept = [];
  let s = 0;
  for (let i = 0; i < 150000; i++) { nodes.push({ v: i, before: i % 1000 ? nodes[nodes.length - 1] : null, t: 'n' + (i & 63) }); if (i % 1000 === 999) { kept.push(nodes[nodes.length - 1]); nodes.length = 0; } }
  for (let i = 0; i < kept.length; i++) { let n = 0; for (let x = kept[i]; x; x = x.before) { n++; s = (s * 3 + x.v + x.t.length) % 1000003; } s += n; }
  same('objects', `${kept.length} ${s}`, '150 475425');
}
{
  const r = [];
  for (let i = 0; i < 8; i++) { let t = 0; for (let k = 0; k < r.length; k++) t += r[k]; r.unshift(t + 1); r.splice(1, 0, i); for (let k = 0; k < 2; k++) r.push(r.length + k); }
  same('other methods around', `${r.length}: ${r.join(' ')}`, '32: 1970 7 955 6 452 5 205 4 86 3 31 2 8 1 1 0 2 4 6 8 10 12 14 16 18 20 22 24 26 28 30 32');
}
{
  const r = [], limit = N >> 2;
  const add = x => { if (r.length >= limit) return false; r.push(x); return true; };
  let n = 0;
  for (let i = 0; i < N; i++) { if (add(list[i])) n++; if (i % 9 === 8) r.pop(); }
  same('in a function', `${n} ${r.join(' ')}`, '14 0 41 82 22 63 3 44 85 66 62');
}
{
  const r = [];
  for (let i = 0; i < N; i++) { const x = list[i]; let at = r.length; r.push(x); while (at > 0 && r[at - 1] > x) { r[at] = r[at - 1]; at--; } r[at] = x; }
  same('put in order', r.join(' '), '0 2 3 6 9 12 15 18 21 22 25 28 31 34 37 40 41 43 44 47 50 53 56 59 62 63 66 69 72 75 78 81 82 84 85 88 91 94 97 100');
}
{
  const r = [ 0 ];
  let t = 0;
  for (let i = 0; i < N; i++) { const n = r.length; r.push(i); r.push(n); t += n * 2 + r.length - r[n + 1]; }
  same('a length from before', `${t} ${ends(r)}`, '3280 81: 0,0,1 … 77,39,79');
}
{
  const scaled = (l, by) => { const r = []; for (let i = 0; i < l.length; i++) r.push(l[i] * by); return r; };
  const more = (r, l, by) => { for (let i = 1; i < 5; i++) r.push(l[i] * by); };
  const total = l => { let s = 0; for (let i = 0; i < l.length; i++) s = (s * 3 + l[i]) % 9973; return s; };
  const last = (l, by) => { let t = 0; for (let i = 0; i < 24; i++) { t = (t * 3 + l[l.length - 1]) % 9973; l.pop(); l.push(i % 5 ? i : i * by); } return t; };
  const cut = (l, from) => { let t = 0, gone = 0; for (let i = 0; i < l.length; i++) { if (i >= from) l.pop(); const x = l[i]; if (x === undefined) gone++; else t += x; } return `${t} ${gone}`; };
  const small = scaled(list, 3), large = scaled(list, 1e8);
  same('products', `${small.join(' ')}, ${large.join(' ')}`, '0 123 246 66 189 9 132 255 75 198 18 141 264 84 207 27 150 273 93 216 36 159 282 102 225 45 168 291 111 234 54 177 300 120 243 63 186 6 129 252, 0 4100000000 8200000000 2200000000 6300000000 300000000 4400000000 8500000000 2500000000 6600000000 600000000 4700000000 8800000000 2800000000 6900000000 900000000 5000000000 9100000000 3100000000 7200000000 1200000000 5300000000 9400000000 3400000000 7500000000 1500000000 5600000000 9700000000 3700000000 7800000000 1800000000 5900000000 10000000000 4000000000 8100000000 2100000000 6200000000 200000000 4300000000 8400000000');
  const a = total(small), b = total(large);
  more(small, list, 7);
  const c = total(small);
  more(small, list, 1e9);
  same('products after others', `${a} ${b} ${c} ${total(small)} ${small.slice(-6).join(' ')}`, '9795 6611 9373 686 154 441 41000000000 82000000000 22000000000 63000000000');
  const reach = (a, l) => { let t = 0; for (let k = 0; k < 3; k++) { let n = 0; while (n < a.length) n++; if (n < l.length) { a.push(n); a.push(n); for (let i = 0; i < a.length; i++) t += l[i] ?? 1000; } } return t; };
  same('longer than it was', [ 3, 4, 5, 6 ].map(n => reach(scaled(list.slice(0, 3), 2), scaled(list.slice(0, n), 3))).join(' '), '0 1435 624 2257');
  const own = scaled(list, 3);
  same('the last one changed', `${last(own, 3)} ${last(own, 1e9)} ${last(small, 3)} ${own.length}: ${own.slice(-3).join(' ')}`, '5020 588 3651 40: 6 129 23');
  same('shortened before it is read', [ 18, 19, 20, 21 ].map(n => cut(scaled(list, 2), n)).join(', '), '2790 0, 2790 1, 2946 0, 2946 1');
}

for (const x of failed) console.log(x);
if (failed.length) process.exit(1);
