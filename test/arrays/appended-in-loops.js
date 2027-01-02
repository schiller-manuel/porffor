// storing right behind the last element in a loop makes a list one longer where it is
const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got}, not ${want}`); };
const P = JSON.parse('{"few":[3,1,4,1,5,9,2,6],"big":2147483630,"half":0.5,"text":"w"}');
// nothing here is known before the program runs
const Z = process.argv.length - 2, N = Z + 40, one = P.few[1], list = [];
for (let i = 0; i < N; i++) list[i] = (i * 7919) % 101;

{
  const fill = (n, f, r) => { for (let i = 0; i < n; i++) r[i] = list[i % N] * f + i; let s = 0; for (let i = 0; i < r.length; i++) s += r[i]; return `${r.length} ${s}: ${r.join(' ')}`; };
  same('whole numbers', fill(N, 3, []), '40 6729: 0 124 248 69 193 14 138 262 83 207 28 152 276 97 221 42 166 290 111 235 56 180 304 125 249 70 194 318 139 263 84 208 332 153 277 98 222 43 167 291');
  same('sums above int32', fill(N, P.big | 0, [ 1, 2 ]), '40 4258460039070: 0 88046828831 176093657662 47244639863 135291468694 6442450895 94489279726 182536108557 53687090758 141733919589 12884901790 100931730621 188978559452 60129541653 148176370484 19327352685 107374181516 195421010347 66571992548 154618821379 25769803580 113816632411 201863461242 73014443443 161061272274 32212254475 120259083306 208305912137 79456894338 167503723169 38654705370 126701534201 214748363032 85899345233 173946174064 45097156265 133143985096 4294967297 92341796128 180388624959');
  same('few', [ 0, 1, 2, 3, 7, 8, 9, 10, 11, 12, 13 ].map(n => fill(n + Z, 2, [ 4, 5, 6 ])).join(', '), '3 15: 4 5 6, 3 11: 0 5 6, 3 89: 0 83 6, 3 249: 0 83 166, 7 531: 0 83 166 47 130 11 94, 8 708: 0 83 166 47 130 11 94 177, 9 766: 0 83 166 47 130 11 94 177 58, 10 907: 0 83 166 47 130 11 94 177 58 141, 11 929: 0 83 166 47 130 11 94 177 58 141 22, 12 1034: 0 83 166 47 130 11 94 177 58 141 22 105, 13 1222: 0 83 166 47 130 11 94 177 58 141 22 105 188');
}
{
  const fill = (n, f) => { const r = []; for (let i = 0; i < n; i++) r[i] = i & 1 ? i * f : i; let s = 0; for (let i = 0; i < n; i++) s += r[i]; return `${r.length} ${s}: ${r.join(' ')}`; };
  same('doubles', `${fill(N, P.half)}, ${fill(Z + 5, 3)}`, '40 580: 0 0.5 2 1.5 4 2.5 6 3.5 8 4.5 10 5.5 12 6.5 14 7.5 16 8.5 18 9.5 20 10.5 22 11.5 24 12.5 26 13.5 28 14.5 30 15.5 32 16.5 34 17.5 36 18.5 38 19.5, 5 18: 0 3 2 9 4');
}
{
  const r = [], tests = [], mixed = [], word = `${P.text}`;
  for (let i = 0; i < N; i++) { r[i] = word + i; tests[i] = i % 3 === 0; mixed[i] = i % 4 === 0 ? i : i % 4 === 1 ? word : i % 4 === 2 ? null : undefined; }
  same('texts', `${r.length}: ${r.join(' ')}`, '40: w0 w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 w13 w14 w15 w16 w17 w18 w19 w20 w21 w22 w23 w24 w25 w26 w27 w28 w29 w30 w31 w32 w33 w34 w35 w36 w37 w38 w39');
  same('booleans', `${tests.length}: ${tests.join(' ')}`, '40: true false false true false false true false false true false false true false false true false false true false false true false false true false false true false false true false false true false false true false false true');
  same('mixed', `${mixed.length}: ${mixed.join(' ')}, ${3 in mixed} ${N in mixed}`, '40: 0 w   4 w   8 w   12 w   16 w   20 w   24 w   28 w   32 w   36 w  , true false');
}
{
  const r = [];
  let t = 0;
  for (let i = Z; i < 3000; i++) { r[i] = { v: i, next: i ? r[i - 1] : null, name: 'n' + i }; t += r[i].v; }
  for (let i = 0; i < r.length; i++) { const x = r[i]; t += x.v + x.name.length + (x.next ? x.next.v : 0); }
  same('objects', `${t} ${r.length} ${r[2999].next.next.name}`, '13506391 3000 n2997');
}
{
  // how often a number is halved or tripled until it gets to 1
  const steps = (n, seen) => { let most = 0; for (let i = 1; i < n; i++) { let x = i, t = 0; while (x !== 1 && x >= i) { x = x % 2 === 0 ? x / 2 : x * 3 + 1; t++; } seen[i] = t + (x < i ? seen[x] : 0); if (seen[i] > seen[most]) most = i; } return `${most} ${seen[most]} ${seen.length} ${seen.slice(-5).join(' ')}`; };
  same('a table of answers', `${steps(Z + 900, [ Z ])}, ${steps(Z + 20, [ Z ])}`, '871 178 900 98 23 67 116 116, 18 20 20 17 4 12 20 20');
}
{
  const both = (a, b, n, f) => { let t = 0; for (let i = 0; i < n; i++) { a[i] = i * f; t += b.length * 3 + (b[i] ?? -1); b[b.length] = t & 15; t += a.length + a[a.length - 1]; } return `${t} ${a.length} ${b.length}: ${a.join(' ')} | ${b.join(' ')}`; };
  const a = [ 1, Z ], b = [ Z ], c = [];
  same('two lists', both(a, b, Z + 20, 3), '1562 20 21: 0 3 6 9 12 15 18 21 24 27 30 33 36 39 42 45 48 51 54 57 | 0 3 14 10 9 14 15 8 1 10 3 12 5 14 7 0 9 2 11 4 13');
  same('the same twice', `${both(c, c, Z + 20, 1e9)}, ${both(a, a, Z + 60, 2)}`, '190000000981 21 21: 0 1000000000 2000000000 3000000000 4000000000 5000000000 6000000000 7000000000 8000000000 9000000000 10000000000 11000000000 12000000000 13000000000 14000000000 15000000000 16000000000 17000000000 18000000000 19000000000 8 | 0 1000000000 2000000000 3000000000 4000000000 5000000000 6000000000 7000000000 8000000000 9000000000 10000000000 11000000000 12000000000 13000000000 14000000000 15000000000 16000000000 17000000000 18000000000 19000000000 8, 15908 80 80: 0 2 4 6 8 10 12 14 16 18 20 22 24 26 28 30 32 34 36 38 40 42 44 46 48 50 52 54 56 58 60 62 64 66 68 70 72 74 76 78 80 82 84 86 88 90 92 94 96 98 100 102 104 106 108 110 112 114 116 118 4 14 8 2 12 6 0 10 4 14 8 2 12 6 0 10 4 14 8 2 | 0 2 4 6 8 10 12 14 16 18 20 22 24 26 28 30 32 34 36 38 40 42 44 46 48 50 52 54 56 58 60 62 64 66 68 70 72 74 76 78 80 82 84 86 88 90 92 94 96 98 100 102 104 106 108 110 112 114 116 118 4 14 8 2 12 6 0 10 4 14 8 2 12 6 0 10 4 14 8 2');
}
{
  const turns = (a, b, n, f) => { let t = 0; for (let i = 0; i < n; i++) { a[a.length] = i * f; t += a[a.length - 1] + b.length; const x = a; a = b; b = x; } return `${t} ${a.join(' ')} | ${b.join(' ')}`; };
  same('by turns', `${turns([], [ 1 ], Z + 31, 2)}, ${turns([ 7, 8 ], [], Z + 12, 3e9)}`, '1186 1 2 6 10 14 18 22 26 30 34 38 42 46 50 54 58 | 0 4 8 12 16 20 24 28 32 36 40 44 48 52 56 60, 198000000048 7 8 0 6000000000 12000000000 18000000000 24000000000 30000000000 | 3000000000 9000000000 15000000000 21000000000 27000000000 33000000000');
}
{
  const gaps = (r, n, by) => { let t = 0; for (let i = 0; i < n; i++) { r[i * by] = i; if (i * by + 1 in r) t++; t += r.length + (r[i * by - 1] ?? 100); } let s = ''; for (let i = 0; i < r.length; i++) s += i in r ? r[i] : '-'; return `${t} ${r.length} ${s}`; };
  same('not the next', `${gaps([], Z + 12, 1)}, ${gaps([ 5, 6, 7 ], Z + 12, 2)}, ${gaps([], Z + 5, 9)}`, '233 12 01234567891011, 1253 23 061-2-3-4-5-6-7-8-9-10-11, 595 37 0--------1--------2--------3--------4');
}
{
  const down = (n, f) => { const r = []; for (let i = n - 1; i >= 0; i--) r[i] = i * f; for (let i = n - 1; i >= -2; i--) r[n - i - 1] += 1; return `${r.length}: ${r.join(' ')}`; };
  same('from the last', `${down(Z + 9, 2)}, ${down(Z + 1, 5)}`, '11: 1 3 5 7 9 11 13 15 17 NaN NaN, 3: 1 NaN NaN');
}
{
  const odd = (r, n, f) => { for (let i = 0; i < n; i++) { const k = i * f; r[k] = i + 1; r[k - 1] = i; r[-k] = 7; } return `${r.length}: ${r.join(' ')}, ${Object.keys(r).join(' ')}`; };
  same('not an index', `${odd([], Z + 4, 1)}, ${odd([], Z + 4, P.half)}, ${odd([ 9 ], Z + 2, 3)}`, '4: 1 2 3 4, 0 1 2 3 -1 -2 -3, 2: 2 3, 0 1 -1 0.5 -0.5 1.5 -1.5, 4: 7  1 2, 0 2 3 -1 -3');
}
{
  const rows = (n, f) => { const all = []; for (let y = 0; y < n; y++) { const row = []; for (let x = 0; x <= y; x++) row[x] = x === 0 || x === y ? 1 : all[y - 1][x - 1] + all[y - 1][x]; all[y] = row; } let t = 0; for (let y = 0; y < n; y++) t += all[y][y >> 1] * f; return `${t}: ${all[n - 1].join(' ')}`; };
  same('rows of rows', `${rows(Z + 12, 1)}, ${rows(N, 3)}`, '988: 1 11 55 165 330 462 462 330 165 55 11 1, 420809507598: 1 39 741 9139 82251 575757 3262623 15380937 61523748 211915132 635745396 1676056044 3910797436 8122425444 15084504396 25140840660 37711260990 51021117810 62359143990 68923264410 68923264410 62359143990 51021117810 37711260990 25140840660 15084504396 8122425444 3910797436 1676056044 635745396 211915132 61523748 15380937 3262623 575757 82251 9139 741 39 1');
}
{
  const both = (r, n, f) => { let t = 0; for (let i = 0; i < n; i++) { r[r.length] = i * f; if (i % 3 === 2) { r.pop(); t += r[r.length - 1]; } if (i % 5 === 4) r.push(t, i); if (i % 7 === 6) { t ^= r.shift(); r[r.length] = t; } if (i % 11 === 10) r.length -= 2; t = t + r.length | 0; } return `${t} ${r.length}: ${r.join(' ')}`; };
  same('with the others', `${both([], N, 3)}, ${both([ 1, 2, 3 ], N, 1e9)}`, '2797 37: 4 18 27 21 27 71 36 39 187 386 14 45 48 54 57 512 19 66 72 703 24 75 81 861 84 996 29 99 102 1233 34 1242 108 111 117 2760 39, 1584254532 40: 3000000000 4000000000 1000000020 4 6000000000 1000000043 7000000000 9000000000 -589934517 12000000000 13000000000 -1179868978 -2359737941 14 15000000000 16000000000 18000000000 19000000000 755360264 19 22000000000 24000000000 1280523916 24 25000000000 27000000000 510720220 28000000000 28510720277 29 33000000000 34000000000 -618821708 34 -528003660 36000000000 37000000000 39000000000 1584254492 39');
}
{
  const some = (r, n) => { let t = ''; try { for (let i = 0; i < n; i++) { if (i === 6) r = one === 1 ? undefined : r; r[i] = i * 2; t += r.length; } } catch (e) { t += e.name; } return t; };
  same('none at some time', `${some([], Z + 5)} ${some([], Z + 9)} ${some([ 1, 2, 3 ], Z + 9)}`, '12345 123456TypeError 333456TypeError');
}
{
  const r = [];
  let t = 0;
  for (let i = Z; i < 40; i++) { const text = r.length > 30 ? 'long' : 'l'; r[i] = `${text}${i}`; for (let j = 0; j <= i; j += 7) t += r[j].length; }
  same('texts made in between', `${t} ${r.length} ${r.slice(-3).join(' ')}`, '347 40 long37 long38 long39');
}
{
  // all whole up to one that isn't, and looked at as whole numbers
  const ints = (n, big) => { const r = []; let t = 0; for (let i = 0; i < n; i++) { r[i] = i === n - 3 ? big : i; for (let j = i; j >= 0 && j > i - 4; j--) t = (t * 3 + r[j]) % 1000003; } return `${t} ${r.slice(-4).join(' ')}`; };
  same('one that is no small integer', `${ints(Z + 20, 7)} ${ints(Z + 30, 4e9)} ${ints(Z + 9, 2.5)}`, '189452 16 7 18 19 351426 26 4000000000 28 29 433336.5 5 2.5 7 8');
}
{
  const scaled = (n, f) => { const r = []; for (let i = 0; i < n; i++) r.push((i + 1) * f); return r; };
  const more = (r, n) => { let t = 0; for (let i = r.length; i < n; i++) { r[i] = i & 15; for (let j = i; j >= 0 && j > i - 6; j--) t = (t * 3 + r[j]) % 1000003; } return `${t} ${r.length} ${r.slice(-3).join(' ')}`; };
  same('whole after others', `${more(scaled(Z + 5, 2), 30)}, ${more(scaled(Z + 4, 3e9), 30)}, ${more(scaled(Z + 7, 5e14), 9)}`, '460195 30 11 12 13, 130582 30 11 12 13, 728270 9 3500000000000000 7 8');
}
{
  const r = [];
  let t = 0;
  for (let i = Z; i < 2000; i++) { r[r.length] = { v: i, text: `${i} is` }; if (i % 3) { const x = r.pop(); t += x.v + x.text.length; } }
  for (let i = 0; i < r.length; i++) t += r[i].v - r[i].text.length;
  same('objects in the place of others', `${t} ${r.length}`, '2003296 667');
}
{
  const put = (r, v) => { r[r.length] = v; return r.length; }, r = [], names = [ 'a', 'b', 'c' ];
  let t = 0;
  for (let i = Z; i < 90; i++) t += put(r, names[i % 3]);
  same('by a function', `${t} ${r.length} ${r.join('')}`, '4095 90 abcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabcabc');
}

for (const x of failed) console.log(x);
if (failed.length) process.exit(1);
