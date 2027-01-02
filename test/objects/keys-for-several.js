// one key used with several objects, of every kind: a text of digits is the same property as the number
const said = [];
const say = (name, x) => said.push(name + ': ' + x);
const more = process.argv.length > 9, cut = k => typeof k === 'string' ? ('<' + k + '>').slice(1, -1) : k;
const symbol = Symbol('s');
const keys = [ '0', '1', '7', '12', '007', '-0', '1.5', '123456789', '2147483646', '2147483647', '4294967294', '4294967295', '12345678901', '1e3', '7 ', '', 'name', 'length', '2024-01-02', 'a long text with digits 12', '1é', '1€', 0, 1, 7, 12, 1.5, -1, 2147483647, symbol, true, null, undefined, 3n, { toString: () => '7' } ];
// an array takes as much room as its last index says, and arguments are one
const large = k => /^\d{9,11}$/.test(String(k));
let seen = [];
const see = (what, k) => { seen.push(what + ' ' + typeof k + ' ' + String(k)); };
const handler = {
  get(t, k) { see('get', k); return t[k]; }, set(t, k, v) { see('set', k); t[k] = v; return true; }, has(t, k) { see('has', k); return k in t; },
  deleteProperty(t, k) { see('delete', k); return delete t[k]; }, getOwnPropertyDescriptor(t, k) { see('own', k); return Reflect.getOwnPropertyDescriptor(t, k); }
};
const kinds = {
  shape: () => ({ a: 1, name: 'n' }),
  numbered: () => ({ 0: 'zero', 7: 'seven', 12: 'twelve' }),
  dictionary: () => { const o = Object.create(null); for (const k of keys) if (typeof k === 'string' && k !== '1' && !large(k)) o[cut(k)] = 'at ' + k; return o; },
  dense: () => { const o = {}; for (let i = 0; i < 20; i++) o[i] = i * 10; delete o[1]; return o; },
  list: () => [ 'zero', 'one', 'two', , 4, 5, 6 ],
  bytes: () => Uint8Array.of(1, 2, 3, 4, 5, 6, 7, 8, 9),
  text: () => 'some text',
  args: () => (function () { return arguments; })('first', 'second'),
  proxy: () => new Proxy({ 7: 'behind', name: 'hidden' }, handler),
  heir: () => Object.create({ 7: 'inherited', 12: 'too', get 0() { return 'got from ' + typeof this; }, set 1(v) { seen.push('set above ' + v); } }),
  asked: () => { let v = 1; return Object.defineProperty({}, '7', { get: () => v, set(x) { v = x + '!'; }, configurable: true }); },
  frozen: () => Object.freeze({ 7: 'fixed', name: 'fixed' }),
  number: () => 5
};
const text = x => typeof x === 'object' && x ? 'object' : typeof x === 'function' ? 'function' : typeof x + ' ' + String(x);
const uses = {
  reads: (a, b, k) => [ a[k], b[k] ],
  writes(a, b, k) { a[k] = 'new'; b[k] = 'other'; return [ a[k], b[k] ]; },
  moves(a, b, k) { b[k] = a[k]; const gone = delete a[k]; return [ gone, k in Object(a), k in Object(b), a[k], b[k] ]; },
  counts(a, b, k) { a[k] = (a[k] || 0) + 1; b[k] = (b[k] ?? 0) + a[k]; return [ a[k], b[k] ]; },
  owns(a, b, k) { return [ Object.hasOwn(a, k), Object.hasOwn(b, k), Object.prototype.hasOwnProperty.call(a, k), Object.prototype.hasOwnProperty.call(b, k) ]; },
  // none of the two comes before the other
  either(a, b, k, n) { if (n % 2) a[k] = n; else b[k] = -n; return [ a[k], b[k] ]; },
  // the first one isn't always reached
  seldom(a, b, k, n) { let x = 0; if (n % 3 === 0) x = a[k]; return [ x, b[k], a[k] ]; },
  swaps(a, b, k) { [ a[k], b[k] ] = [ b[k], a[k] ]; return [ a[k], b[k] ]; },
  // the key itself changes in between
  another(a, b, k, n) { const x = [ a[k], b[k] ]; if (typeof k === 'string') k += n % 2 ? '1' : ''; x.push(a[k], b[k]); k = n; x.push(b[k], a[k]); return x; },
  loops(a, b, k, n) { const x = []; for (let i = 0; i < 3; i++) { if (i === n % 3) continue; x.push(a[k]); b[k] = i; x.push(b[k]); if (i && typeof k === 'string') k = k.slice(1); } return x; },
  tries(a, b, k) { const x = []; try { x.push(a[k].length.length); } catch (e) { x.push(e.name, b[k]); } finally { x.push(a[k], b[k]); } return x; },
  strict(a, b, k) { 'use strict'; const x = []; for (const o of [ a, b ]) { try { o[k] = 'strict'; x.push(o[k], b[k]); delete o[k]; x.push(a[k]); } catch (e) { x.push(e.name); } } return x; },
  nested(a, b, k) { const inner = o => [ o[k], a[k] ]; return [ ...inner(a), ...inner(b), b[k] ]; },
  // surely a text
  texts(a, b, k, n) { const t = String(k), x = [ a[t], t in Object(b) ]; if (n % 2) a[t] = n; b[t] = a[t]; delete a[t]; x.push(a[t], b[t]); return x; },
  copies(a, b) { let n = 0; for (const k in b) { if (a[k] === undefined) n++; a[k] = b[k]; if (n % 3 === 2) delete b[k]; } return [ n, Object.keys(Object(a)).length, Object.keys(Object(b)).length ]; },
  *lists(a, b) { for (const k of Object.keys(Object(b))) { yield a[k]; a[k] = k; yield b[k]; yield a[k]; } },
  *gives(a, b, k) { yield a[k]; yield b[k]; b[k] = yield 'then'; yield b[k]; yield a[k]; }
};
const sum = list => { let h = 7; for (const x of list) for (let i = 0; i < x.length; i++) h = Math.imul(h, 31) + x.charCodeAt(i) | 0; return (h >>> 0).toString(36); };
const show = (more, use, first) => {
  const all = [], out = [];
  let n = 0;
  for (const second in kinds) for (const key of keys) {
    if (/list|args/.test(first + second) && (large(key) || key === 'length')) continue;
    if (/copies|lists/.test(use) && first + second === 'argsdictionary') continue;
    // not about keys: when a loop asks a proxy for them
    if (use === 'copies' && /proxy(args)?$/.test(first + second)) continue;
    const a = kinds[first](), b = second === 'args' ? a : kinds[second](), k = cut(key);
    let x;
    seen = [];
    n++;
    try { x = [ ...uses[use](a, b, k, n) ]; } catch (e) { x = [ 'error ' + e.name ]; }
    const line = first + ' ' + second + ' ' + text(key) + ': ' + x.map(text).join() + ' | ' + seen.join() + ' | ' + [ a, b ].map(o => typeof o === 'object' ? Object.keys(o).sort().map(k => k + ' ' + text(o[k])).join() : o).join(' / ');
    if (more) console.log(use + ' ' + line);
    all.push(line);
  }
  return sum(all);
};
for (const use in uses) say(use, Object.keys(kinds).map(first => show(more, use, first)).join(' '));
// numbers first, so the fast version of a loop is left between the two
const total = (a, b, list) => { let sum = 0; for (let i = 0; i < list.length; i++) { const k = list[i]; sum += a[k]; sum = sum * 2 + b[k]; if (k in a) sum += 1; } return sum; };
const named = (a, b) => { let sum = 0; for (const k of Object.keys(a)) { sum += a[k]; sum = sum * 2 + b[k]; if (k in b) sum += a[k]; } return sum; };
const some = (a, b, list) => { let n = 0; for (const k of list) { const x = a[k]; if (typeof x === 'number' && x > b[k]) n += x - b[k]; else if (b[k] === undefined) n++; } return n; };
{
  const list = [ '3', '4', 'x', '5', 6, '3' ].map(cut), a = { 3: 1, 4: 2, 5: 3, 6: 4, x: 5 }, b = { 3: 6, 4: 7, 5: 8, 6: 9, x: 10 }, c = { 3: 1, 4: 'text', 5: 3, 6: 2.5, x: null }, d = [ 1, 2, 3, 4, 5, 6, 7 ];
  say('totals', [ total(a, b, list), total(a, c, list), total(c, a, list), total(d, a, list), total(c, c, list), some(a, b, list), some(b, a, list), some(b, c, list), some(c, d, list), some(d, c, list), named(a, b), named(b, a), named(a, c), named(c, a), named(a, d), named(d, a) ].join());
}
// waits in between
const waits = async (a, b, k) => { const x = a[k]; await 0; b[k] = x; await 0; return [ a[k], b[k], k in a ]; };
(async () => {
  for (const first in kinds) for (const k of [ '7', '12', 'name', 7, '007' ]) {
    const b = kinds.dense();
    say('waits ' + first + ' ' + text(k), (await waits(Object(kinds[first]()), b, cut(k))).map(text).join() + ' ' + Object.keys(b).length);
  }
  finish();
})();

function finish() {
  const want = [
    'reads: 1m1iixc vl399t wmtt2f y8nys2 5upbxl 1x6rz7q 58x00s 1u3tkvk dcy1ak q0n2mt kwt4s5 620lq5 2004jo',
    'writes: 1sour76 1ra3a2z 1ixkhwv 1byvtrq dt0ms4 1e2cj3v p2lfkn 1xfgw23 byc6pb 1jchnr1 1fq9op3 1q9ta1e 18dij9',
    'moves: 8j9r1h kdyenz pltzxa scuy4w 1m19a9t 1hckj5w 1r0dy71 1p0zb26 1cjgtqq 1axxcwi n3ticv 16u2rbm 1v02zrx',
    'counts: ufbtc9 iuwo75 cxicri onrijg 1itvo8s 16u0gg5 rgi2ip f1f3d3 eb9ber 14nv9v0 11xsc3s 14mo532 1mksh2x',
    'owns: kvohg2 7v7sar 19rq0jh 2d3vm4 ay36no 16f2de4 1777o8i 4ey0xx e493jh 1y1n6fh 1pd3hmn zs56lj q88qkm',
    'either: oy1c6o 1ofjp9d fkqp4i ey0tn 1m6br9n 1vzh3lb 10mrlnd 1oaiiru m8olw hlsyuh 11nnnz0 1s3a7um 149vapp',
    'seldom: sqtjb2 z099mf cyjvfa mdyp1s t05y7t 1tyt82s 1xdladn tfocli p8trab 560pjj jiuf6m hdpn9z fsh2mt',
    'swaps: 1bbbilv tchue5 niigv0 x9wkyu 102fk1y 19utfdo 1j6gu3o nrwokp v77xgr 1ptdxli 1o9l92i u01jln v8d2n8',
    'another: 1dri8xp 4d6c0c nu0u10 38cnsz 1gnbafe 1geq7wt 12rhax7 1j54ore s4y6vw 13xxr21 7kp415 109xcg4 1kpvuiu',
    'loops: yt1b56 1q4qe35 1ikcv16 1yaxunp o72lc7 xr5789 ldcgns 1cnbvtq 1xr6odd og5qwa lq7rc 1a0hvh2 1bczx58',
    'tries: 18oj8g4 1bin0g1 1plmfla 1twkohp 6513gd sbp8z3 1kjnpfw 1bym3wo wh58zw 9k75bz swtla4 o3a7xe bvtyzp',
    'strict: 14oytxg 3krapl 177njhb ul04am 1urpvgw n25h58 96wcf2 oixv01 1drg5b3 95fyxx jkjbut 14b499o 15qwnvc',
    'nested: lrqthh 8f0ewd l1nkvg 1rppqug zv4qww rzy1nq 17m9jhf 1nc95mb swbf7 1hqeegw 1vpbakf 1rgaazh bxd3js',
    'texts: 1txwtg8 1mzo5q6 gr27lz sxx1ic 1ilib3e 1cvtbqk 1wcpqdv qd6prv 8nd9tr a3f4wb fvlmgr 1dxt6bd fnbt50',
    'copies: 15vb9lg 1up0dbw 1wfgfg7 aug0p4 1pcsw5m 1aweiay 19nmy9o 3bwc48 uh04og 1hl5ozb di8afi wd79j y774gh',
    'lists: 1ooskls bwg3gc 1wm3slg c11ln4 1rhwxhh fenhtu goawc9 1i06cwf vnhv7i 1vj8eho 7b1ipr nvcfe4 rcxrzb',
    'gives: 1m7azmi 1o4svrt 179bdbj r7bvsy o1428i 1533krq zvhu8s sirfn7 3ocz1e 17j2cht 5xo8d7 tvh7sl vg7obc',
    'totals: 753,NaN,NaN,NaN,NaN,0,30,31.5,1,13.5,383,693,NaN,NaN,NaN,NaN',
    'waits shape string 7: undefined undefined,undefined undefined,boolean false 19',
    'waits shape string 12: undefined undefined,undefined undefined,boolean false 19',
    'waits shape string name: string n,string n,boolean true 20',
    'waits shape number 7: undefined undefined,undefined undefined,boolean false 19',
    'waits shape string 007: undefined undefined,undefined undefined,boolean false 20',
    'waits numbered string 7: string seven,string seven,boolean true 19',
    'waits numbered string 12: string twelve,string twelve,boolean true 19',
    'waits numbered string name: undefined undefined,undefined undefined,boolean false 20',
    'waits numbered number 7: string seven,string seven,boolean true 19',
    'waits numbered string 007: undefined undefined,undefined undefined,boolean false 20',
    'waits dictionary string 7: string at 7,string at 7,boolean true 19',
    'waits dictionary string 12: string at 12,string at 12,boolean true 19',
    'waits dictionary string name: string at name,string at name,boolean true 20',
    'waits dictionary number 7: string at 7,string at 7,boolean true 19',
    'waits dictionary string 007: string at 007,string at 007,boolean true 20',
    'waits dense string 7: number 70,number 70,boolean true 19',
    'waits dense string 12: number 120,number 120,boolean true 19',
    'waits dense string name: undefined undefined,undefined undefined,boolean false 20',
    'waits dense number 7: number 70,number 70,boolean true 19',
    'waits dense string 007: undefined undefined,undefined undefined,boolean false 20',
    'waits list string 7: undefined undefined,undefined undefined,boolean false 19',
    'waits list string 12: undefined undefined,undefined undefined,boolean false 19',
    'waits list string name: undefined undefined,undefined undefined,boolean false 20',
    'waits list number 7: undefined undefined,undefined undefined,boolean false 19',
    'waits list string 007: undefined undefined,undefined undefined,boolean false 20',
    'waits bytes string 7: number 8,number 8,boolean true 19',
    'waits bytes string 12: undefined undefined,undefined undefined,boolean false 19',
    'waits bytes string name: undefined undefined,undefined undefined,boolean false 20',
    'waits bytes number 7: number 8,number 8,boolean true 19',
    'waits bytes string 007: undefined undefined,undefined undefined,boolean false 20',
    'waits text string 7: string x,string x,boolean true 19',
    'waits text string 12: undefined undefined,undefined undefined,boolean false 19',
    'waits text string name: undefined undefined,undefined undefined,boolean false 20',
    'waits text number 7: string x,string x,boolean true 19',
    'waits text string 007: undefined undefined,undefined undefined,boolean false 20',
    'waits args string 7: undefined undefined,undefined undefined,boolean false 19',
    'waits args string 12: undefined undefined,undefined undefined,boolean false 19',
    'waits args string name: undefined undefined,undefined undefined,boolean false 20',
    'waits args number 7: undefined undefined,undefined undefined,boolean false 19',
    'waits args string 007: undefined undefined,undefined undefined,boolean false 20',
    'waits proxy string 7: string behind,string behind,boolean true 19',
    'waits proxy string 12: undefined undefined,undefined undefined,boolean false 19',
    'waits proxy string name: string hidden,string hidden,boolean true 20',
    'waits proxy number 7: string behind,string behind,boolean true 19',
    'waits proxy string 007: undefined undefined,undefined undefined,boolean false 20',
    'waits heir string 7: string inherited,string inherited,boolean true 19',
    'waits heir string 12: string too,string too,boolean true 19',
    'waits heir string name: undefined undefined,undefined undefined,boolean false 20',
    'waits heir number 7: string inherited,string inherited,boolean true 19',
    'waits heir string 007: undefined undefined,undefined undefined,boolean false 20',
    'waits asked string 7: number 1,number 1,boolean true 19',
    'waits asked string 12: undefined undefined,undefined undefined,boolean false 19',
    'waits asked string name: undefined undefined,undefined undefined,boolean false 20',
    'waits asked number 7: number 1,number 1,boolean true 19',
    'waits asked string 007: undefined undefined,undefined undefined,boolean false 20',
    'waits frozen string 7: string fixed,string fixed,boolean true 19',
    'waits frozen string 12: undefined undefined,undefined undefined,boolean false 19',
    'waits frozen string name: string fixed,string fixed,boolean true 20',
    'waits frozen number 7: string fixed,string fixed,boolean true 19',
    'waits frozen string 007: undefined undefined,undefined undefined,boolean false 20',
    'waits number string 7: undefined undefined,undefined undefined,boolean false 19',
    'waits number string 12: undefined undefined,undefined undefined,boolean false 19',
    'waits number string name: undefined undefined,undefined undefined,boolean false 20',
    'waits number number 7: undefined undefined,undefined undefined,boolean false 19',
    'waits number string 007: undefined undefined,undefined undefined,boolean false 20'
  ];
  let wrong = 0;
  for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
  if (wrong) throw new Error(wrong + ' wrong');
}
