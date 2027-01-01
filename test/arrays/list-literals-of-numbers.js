// new lists of whole numbers that may be larger than int32
const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got}, not ${want}`); };
const P = JSON.parse('{"half":0.5,"text":"w"}');
// nothing here is known before the program runs
const Z = process.argv.length - 2, N = Z + 40, big = Z + 2147483630, list = [];
for (let i = 0; i < N; i++) list.push((i * 7919) % 101);

{
  // whole numbers of any size, then no longer
  const rows = (n, f, g) => {
    const out = [];
    for (let i = 0; i < n; i++) out.push([ i, i * f, list[i] ]);
    let t = 0, s = '';
    for (const r of out) for (let j = 0; j < r.length; j++) t = (t * 3 + r[j]) % 1000003;
    for (const r of out) { r[0] = r[2] * g; r.push(r[1] + 1); }
    for (const r of out) { let u = 0; for (let j = 0; j < r.length; j++) u += r[j]; s += ` ${u}`; }
    return `${t}:${s}`;
  };
  same('int32', rows(Z + 9, 3, 2), '673225: 1 130 259 85 214 40 169 298 124');
  same('above int32', `${rows(Z + 9, big, 1)}, ${rows(Z + 9, 5, big)}, ${rows(Z + 9, -big * 4096, big)}`, '956657: 1 4294967343 8589934685 12884901825 17179869167 21474836307 25769803649 30064770991 34359738131, 288088: 1 88046828882 176093657763 47244639913 135291468794 6442450944 94489279825 182536108706 53687090856, -908436: 1 -17504139068088 -35008278136177 -52729313050997 -70233452119086 -87954487033906 -105458626101995 -122962765170084 -140683800084904');
}
{
  const some = (n, f) => { let t = 0, last = null; for (let i = 0; i < n; i++) { const p = [ i * f, i ], q = [ i, 7, i & 1 ? i : i * f, 1 ]; for (const x of p) t = t * 5 + x | 0; for (let j = 0; j < 4; j++) t = t * 3 + q[j] | 0; if (i === 6) last = q; } return `${t} ${last.join(' ')}`; };
  same('read at once', `${some(Z + 20, 2)}, ${some(Z + 20, big)}`, '810346668 6 7 12 1, 1665349788 6 7 12884901780 1');
  const wide = (n, f) => { let s = ''; for (let i = 0; i < n; i++) { const r = [ i, i * f, i * f, i, i * f, i * f, i * f, 5 ]; let t = 0; for (let j = 0; j < r.length; j++) t = (t * 7 + r[j]) % 65521; s += ` ${t}`; } return s; };
  same('many unknown', `${wide(Z + 5, 3)}, ${wide(Z + 5, big)}`, ' 5 51136 36746 22356 7966,  5 39660 13794 53449 27583');
}
{
  const halves = (n, f) => { const out = []; let t = 0; for (let i = 0; i < n; i++) { t += i * f; out.push({ t, by: [ t / 2, i ], name: P.text + i }); } return out.map(o => `${o.t}/${o.by.join('/')}/${o.name}`).join(' '); };
  same('doubles', `${halves(Z + 8, 3)}, ${halves(Z + 8, big)}, ${halves(Z + 8, P.half)}`, '0/0/0/w0 3/1.5/1/w1 9/4.5/2/w2 18/9/3/w3 30/15/4/w4 45/22.5/5/w5 63/31.5/6/w6 84/42/7/w7, 0/0/0/w0 2147483630/1073741815/1/w1 6442450890/3221225445/2/w2 12884901780/6442450890/3/w3 21474836300/10737418150/4/w4 32212254450/16106127225/5/w5 45097156230/22548578115/6/w6 60129541640/30064770820/7/w7, 0/0/0/w0 0.5/0.25/1/w1 1.5/0.75/2/w2 3/1.5/3/w3 5/2.5/4/w4 7.5/3.75/5/w5 10.5/5.25/6/w6 14/7/7/w7');
  const odd = n => { const out = []; for (let i = 0; i < n; i++) out.push([ i % 3 ? i : undefined, , i % 2 ? null : P.text, -0 * i ]); return out.map(r => `${r.length} ${1 in r} ${r.map(x => Object.is(x, -0) ? '-0' : String(x)).join('/')}`).join(' '); };
  same('missing ones', odd(Z + 5), '4 false undefined//w/-0 4 false 1//null/-0 4 false 2//w/-0 4 false undefined//null/-0 4 false 4//w/-0');
}

for (const x of failed) console.log(x);
if (failed.length) process.exit(1);
