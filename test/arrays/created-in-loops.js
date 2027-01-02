// loops that create objects, lists and functions while they read and change lists
const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got}, not ${want}`); };
// nothing here is known before the program runs
const Z = process.argv.length - 2, N = Z + 40, list = [];
for (let i = 0; i < N; i++) list.push((i * 7919) % 101);

{
  const recs = (a, b, n) => { const out = []; let t = 0; for (let i = 0; i < n; i++) { const o = { v: a[i % a.length], w: i }; t += b[(i * 3) % b.length] + o.v; out.push(o); if (i % 7 === 3) b.push(i); } return `${t} ${b.length}: ${out.map(o => o.v * 100 + o.w).join(' ')}`; };
  const a = list.slice(0, 12), b = list.slice(5, 9);
  same('objects', recs(a, b, Z + 30), '1993 8: 0 4101 8202 2203 6304 305 4406 8507 2508 6609 610 4711 12 4113 8214 2215 6316 317 4418 8519 2520 6621 622 4723 24 4125 8226 2227 6328 329');
  same('the same list twice', recs(a, a, Z + 30), '2142 16: 0 4101 8202 2203 6304 305 4406 8507 2508 6609 610 4711 312 1013 14 4115 8216 2217 2218 6319 320 4421 8522 2523 6624 6625 626 4727 328 1029');
}
{
  // others of the same size are made by what the loop calls and by loops in it
  const more = (n, last) => { let t = last; for (let i = 0; i < n; i++) t = { v: i, next: t }; return t; };
  const mix = n => {
    const a = [], b = [], c = []; let t = null;
    for (let i = 0; i < n; i++) { a.push({ v: i, w: i * 2 }); if (i % 3 === 0) t = more(i & 3, t); b.push([ i, i + 1 ]); for (let j = 0; j < (i & 3); j++) { c.push({ v: j, w: i }); if (j === 1) b.push([ j, i ]); } }
    let s = ''; for (let z = 0; t && z < 50; t = t.next, z++) s += t.v;
    return `${s} ${a.map(x => x.v + x.w).join(' ')} | ${b.map(x => x[0] * 100 + x[1]).join(' ')} | ${c.map(x => x.v * 100 + x.w).join(' ')}`;
  };
  same('one size', mix(Z + 17), '210010210 0 3 6 9 12 15 18 21 24 27 30 33 36 39 42 45 48 | 1 102 203 102 304 103 405 506 607 106 708 107 809 910 1011 110 1112 111 1213 1314 1415 114 1516 115 1617 | 1 2 102 3 103 203 5 6 106 7 107 207 9 10 110 11 111 211 13 14 114 15 115 215');
  // and texts and lists that grow take some
  const texts = (n, r) => {
    const out = [], far = []; let u = '';
    for (let i = 0; i < n; i++) {
      const o = { v: i, w: i + 1 }, s = 't' + i, t = 'some letters ' + i, p = { a: i, b: 1, c: 2, d: 3, e: i * 2 };
      u += s; out.push(o, { v: s.length, w: t.length }); r.push(i);
      far.push({ a: p.e, b: u.length, c: i, d: 4, e: 5 }, p);
      if (i % 5 === 1) { const l = []; for (let j = 0; j < i; j++) l.push(j * 3); out.push({ v: l.length, w: l[i - 1] }); }
      out.push({ v: ('quite a few more letters than that ' + i).length, w: -i });
    }
    return `${u} ${r.length}: ${out.map(o => o.v * 100 + o.w).join(' ')} | ${far.map(o => o.a + o.b * 10 + o.c + o.d * 100 + o.e).join(' ')}`;
  };
  same('between texts', texts(Z + 14, [ 5 ]), 't0t1t2t3t4t5t6t7t8t9t10t11t12t13 15: 1 214 3600 102 214 100 3599 203 214 3598 304 214 3597 405 214 3596 506 214 3595 607 214 615 3594 708 214 3593 809 214 3592 910 214 3591 1011 315 3690 1112 315 1130 3689 1213 315 3688 1314 315 3687 | 425 312 448 315 471 318 494 321 517 324 540 327 563 330 586 333 609 336 632 339 665 342 698 345 731 348 764 351');
}
{
  const range = (n, f) => { const r = []; for (let i = 0; i < n; i++) r.push(i * f & 1023); return r; };
  const sum = n => { let last = null, t = 0; for (let k = 0; k < 4; k++) { const from = range(n, k + 3); for (let i = 0; i < from.length; i++) last = { v: from[i], k, of: i & 127 ? last : null }; for (let o = last; o; o = o.of) t = (t * 31 + o.v + o.k) | 0; } return t; };
  same('only the loop has the list, while garbage is collected', String(sum(Z + 400000)), '1163075456');
}
{
  const fns = n => { const out = []; let h = 0; for (let i = 0; i < n; i++) { let k = list[i]; out.push(() => k += i); h += out[i >> 1](); } return `${h}: ${out.map(f => f()).join(' ')}`; };
  same('functions', fns(Z + 15), '665: 0 44 88 31 75 18 62 99 33 75 16 58 100 41 83');
  const nested = n => { const out = []; for (let i = 0; i < n; i++) for (let j = i; j < n; j++) { const at = { i, j }; out.push(x => at.i * 100 + at.j * 10 + (at.i += x)); } let s = ''; for (const f of out) s += ` ${f(1)}${f(2)}`; return s; };
  same('functions of two loops', nested(Z + 4), ' 1103 11113 21123 31133 112214 122224 132234 223325 233335 334436');
}
{
  const leave = (n, at, how) => {
    const out = [];
    try {
      outer: for (let i = 1; i < n; i++) {
        const row = [];
        for (let j = 1; j < n; j++) { row.push({ i, j }); if (i * j !== at) continue; if (how === 0) break outer; if (how === 1) throw [ i, j ]; if (how === 2) return `returned ${out.length} ${row.length}`; if (how === 3) continue outer; break; }
        out.push(row);
      }
    } catch (e) { return `thrown ${e.join()} ${out.length}`; }
    return `${out.length}: ${out.map(r => r.length + '/' + r[r.length - 1].j).join(' ')}`;
  };
  same('ways out', [ 0, 1, 2, 3, 4 ].map(how => leave(Z + 7, 12, how)).join(', '), '1: 6/6, thrown 2,6 1, returned 1 6, 2: 6/6 6/6, 6: 6/6 6/6 4/4 3/3 6/6 2/2');
  const fails = (rows, n) => { const out = []; let t = 0; for (let i = 0; i < n; i++) { try { const o = { v: i, w: rows[i].length }; out.push(o); t += o.w; } catch (e) { out.push({ v: -i, w: 0 }); t += e instanceof TypeError ? 100 : 1000; } } return `${t} ${out.map(o => o.v + o.w).join(' ')}`; };
  same('caught in the loop', fails([ [ 1 ], [], null, [ 1, 2 ], undefined, [ 3 ] ], Z + 8), '404 1 1 -2 5 -4 6 -6 -7');
}
{
  // too large for the small blocks
  const large = n => { const out = []; for (let i = 0; i < n; i++) out.push({ a0: i, a1: i + .5, a2: i, a3: i, a4: i * .5, a5: i, a6: i, a7: i, a8: i * .25, a9: i, b0: i, b1: i, b2: i, b3: i * 1.5, b4: i, b5: i, b6: i, b7: i * 2.5, b8: i, b9: i, c0: i + .5, c1: i + .5, c2: i + .5, c3: i + .5, c4: i + .5, c5: i + .5, c6: i + .5, c7: i + .5, c8: i + .5, c9: i + .5, d0: i + .5, d1: i + .5, d2: i + .5, d3: [ i, i, i, i, i, i, i, i, i, i, i, i, i, i, i, i, i, i, i, i, i, i ] }); let t = 0; for (const o of out) { for (const k in o) if (k !== 'd3') t += o[k]; for (const x of o.d3) t += x; } return t; };
  same('large', String(large(Z + 50)), '68643.75');
}
{
  const fixed = n => { const out = []; for (let i = 0; i < n; i++) out.push([ 1, 2, 3 ]); return `${out[0] !== out[1]} ${out.map(r => r[0] + r[1] * r[2]).join(' ')}`; };
  same('always the same elements', fixed(Z + 5), 'true 7 7 7 7 7');
  const empty = n => { const out = []; for (let i = 0; i < n; i++) { out.push([]); if (i & 1) out[i >> 1].push(i, { i }); } return out.map(r => r.length + (r[0] ?? '-')).join(' '); };
  same('empty ones', empty(Z + 12), '3 5 7 9 11 13 0- 0- 0- 0- 0- 0-');
  const swaps = (a, n) => { let x = 1, y = 2; for (let i = 0; i < n; i++) { [ x, y ] = [ y, x + a[i] ]; [ a[i], a[n - i] ] = [ a[n - i], a[i] ]; } return `${x} ${y} ${a.join(' ')}`; };
  same('swaps', swaps(list.slice(0, 20), Z + 19), '433 432 72 41 82 22 63 3 44 85 25 66 6 47 88 28 69 9 50 91 31 0');
}
{
  const grid = (w, h) => { const out = []; for (let y = 0; y < h; y++) { const row = []; for (let x = 0; x < w; x++) row.push({ x, y, near: x ? row[x - 1] : null, above: y ? out[y - 1][x] : null }); out.push(row); } let t = 0; for (const row of out) for (const c of row) t = (t * 31 + c.x + c.y * 7 + (c.near ? c.near.x : 50) + (c.above ? c.above.y : 90)) % 1000003; return t; };
  same('a grid', String(grid(Z + 13, Z + 11)), '596589');
  const inner = (few, n) => { const out = []; for (let i = 0; i < n; i++) out.push(few.map(x => ({ x, i })), few.filter(x => x > i).map(x => [ x, i ])); return out.map(r => r.map(o => o.x === undefined ? o.join('-') : o.x * o.i).join('/')).join(' '); };
  same('with callbacks', inner(list.slice(1, 5), Z + 6), '0/0/0/0 41-0/82-0/22-0/63-0 41/82/22/63 41-1/82-1/22-1/63-1 82/164/44/126 41-2/82-2/22-2/63-2 123/246/66/189 41-3/82-3/22-3/63-3 164/328/88/252 41-4/82-4/22-4/63-4 205/410/110/315 41-5/82-5/22-5/63-5');
}
{
  const reg = n => { const out = []; for (let i = 0; i < n; i++) { const r = /w(\d)/g; if (i & 1) r.lastIndex = 2; out.push(r.test(`w${i % 10}w${i % 7}`) ? r.lastIndex : -1); } return out.join(' '); };
  same('regular expressions', reg(Z + 9), '2 4 2 4 2 4 2 4 2');
}

for (const x of failed) console.log(x);
if (failed.length) process.exit(1);
