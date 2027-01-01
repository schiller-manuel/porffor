// variables that loops over unknown values carry from round to round as numbers, until one of them gets something else
const parsed = x => JSON.parse(JSON.stringify(x)), hidden = parsed({});
const unknown = x => { hidden[process.argv[1]] = x; return hidden[process.argv[1]]; };
const show = x => Array.isArray(x) ? `[${x.map(show).join(' ')}]` : Object.is(x, -0) ? '-0' : typeof x === 'number' ? String(Math.round(x * 1e6) / 1e6) : typeof x === 'string' ? `'${x.length > 24 ? x.slice(0, 8) + '…' + x.slice(-8) + x.length : x}'` : typeof x === 'bigint' ? x + 'n' : String(x);

const rows = (...more) => {
  const all = parsed(Array.from({ length: 24 }, (_, i) => ({ v: i * 7 % 11 / 4, w: i % 6 - 2, k: i % 5 })));
  for (const [ at, x ] of more) all[at] = x;
  return all;
};
const data = [
  rows(),
  rows([ 9, { v: 'x', w: 1, k: 0 } ]),
  rows([ 11, { v: '12', w: '3', k: 3 } ], [ 12, { v: true, w: false, k: 2 } ]),
  rows([ 3, { v: null, w: null, k: 1 } ]),
  rows([ 17, { w: 1, k: 2 } ], [ 18, {} ]),
  rows([ 8, { v: NaN, w: NaN, k: 0 } ]),
  rows([ 20, { v: Infinity, w: -Infinity, k: 0 } ]),
  rows().map(x => ({ v: -0, w: -0, k: x.k })),
  rows([ 13, { v: { valueOf: () => 3 }, w: { valueOf: () => '4' }, k: 1 } ]),
  rows([ 10, { v: [ 7 ], w: [], k: 4 } ]),
  rows([ 6, { v: 5n, w: 2n, k: 3 } ]),
  rows([ 14, { get v() { return 4; }, get w() { return '5'; }, k: 2 } ]),
  rows().map((x, i) => i > 12 ? { a: 1, k: x.k, w: x.w, v: x.v } : x),
  rows([ 0, { v: 'first', w: 'f', k: 2 } ]),
  rows().slice(0, 1),
];

const loops = {
  sum: (rows, s) => { for (const x of rows) s += x.v; return s; },
  most: (rows, m) => { for (const x of rows) if (x.v > m) m = x.v; return m; },
  // w is never asked for as a number
  beside: (rows, m) => { let w = 0; for (const x of rows) if (x.v >= m) { m = x.v; w = x.w; } return [ m, w ]; },
  steps: (rows, p) => { let d = 0; for (let i = 0; i < rows.length; i++) { const { v } = rows[i]; if (i % 3) d += v - p; p = v; } return [ d, p ]; },
  swapped: (rows, a) => { let b = 1; for (const x of rows) { const t = a; a = b; b = t * .5 + x.v; } return [ a, b ]; },
  turns: (rows, s) => { for (const x of rows) s = x.k % 2 ? s + x.v : s - x.w; return s; },
  some: (rows, s) => { for (const x of rows) { if (x.k === 1) continue; s += x.v; if (s > 20) break; } return s; },
  until: (rows, s) => { for (let i = 0; ; i++) { if (i >= rows.length) return s; s += rows[i].v; if (rows[i].k === 4 && s > 12) return [ i, s ]; } },
  nested: (rows, s) => { let best = 0; for (let i = 0; i < 4; i++) { let t = 0; for (const x of rows) t += x.v; s += t; if (t > best) best = t; } return [ s, best ]; },
  // what was read before another loop comes back after it
  later: (rows, s) => { let n = 0; for (let i = 0; i < rows.length; i++) { const { v, w } = rows[i]; for (let j = i; j < i + 3 && j < rows.length; j++) if (rows[j].v > s) s = rows[j].v; else n += rows[j].w; if (i & 1) { s = v; n = n + w; } } return [ s, n ]; },
  within: (rows, s) => { for (let i = 0; i < rows.length; i++) { s = s * .5 + rows[i].v; for (let j = 0; j < 3; j++) if (rows[j].k !== 1) s += rows[j].w; } return s; },
  told: (rows, s) => { const l = [], o = { s }; let t = '', n = 0; for (const x of rows) { s += x.v; l.push(s); t += s; if (typeof s === 'number') n++; if (s) o.s = s; } return [ l.length, l.at(-1), t, n, o.s ]; },
};

const results = {};
for (const name in loops) {
  results[name] = data.map((rows, i) => [ 0, unknown(i), ...i % 5 ? [] : [ unknown('s'), undefined, unknown(null), -0 ] ].map(start => {
    try { return show(loops[name](rows, start)); } catch (e) { return e.constructor.name; }
  }).join(' ')).join('; ');
}

// by way of an index that comes from the list itself
const chain = (l, i, n) => { let s = 0; while (n--) { s += i; i = l[i]; } return show([ i, s ]); };
const places = parsed([ 3, 4, 0, 1, 2 ]);
results.chain = [ chain(places, 0, 30), chain(places, unknown(2), 31), chain(parsed([ 3, '4', 0, 1, 2 ]), 0, 30), chain(parsed([ 3, 9, 0, 1, 2 ]), 0, 9), chain(parsed([ 3, 1.5, 0, 1, 2 ]), 0, 9), chain(places, unknown('1'), 12) ].join('; ');

// one after the other, as long as there is another
const linked = (x, s) => { let n = 0, last = 0; for (; x; x = x.next) { s += x.v; if (x.v > last) n++; last = x.v; } return show([ s, n, last ]); };
const list = (...v) => parsed(v.reduceRight((next, v) => ({ v, next }), null));
results.linked = [ linked(list(1, 2, 3, 2, 5, 4, 6, 7), 0), linked(list(1, 2, 3, '2', 5, 4, 6, 7), 0), linked(list(1, null, 3, 2, 5), unknown(.5)), linked(list(), 0), linked(list(1, 2, 3), unknown('')) ].join('; ');

const wanted = {
  sum: '29.25 29.25 \'s01.750.…52101.7570\' NaN 29.25 29.25; \'10.75x10…52101.7544\' \'11.75x10…52101.7544\'; \'13.7512t…52101.7543\' \'15.7512t…52101.7543\'; 26.75 29.75; NaN NaN; NaN NaN \'s01.750.…52101.7569\' NaN NaN NaN; Infinity Infinity; 0 7; 31.5 39.5; \'12.75701…52101.7543\' \'21.75701…52101.7543\'; TypeError TypeError \'s01.750.…52101.7567\' TypeError TypeError TypeError; 30.75 41.75; 29.25 41.25; \'0first1.…52101.7574\' \'13first1…52101.7575\'; 0 14',
  most: '2.5 2.5 \'s\' undefined 2.5 2.5; 2.5 2.5; \'12\' \'12\'; 2.5 3; 2.5 4; 2.5 5 \'s\' undefined 2.5 2.5; Infinity Infinity; 0 7; [object Object] 8; [7] 9; 5n 10 \'s\' undefined 5n 5n; 4 11; 2.5 12; 2.5 13; 0 14',
  beside: '[2.5 0] [2.5 0] [\'s\' 0] [undefined 0] [2.5 0] [2.5 0]; [2.5 0] [2.5 0]; [\'12\' \'3\'] [\'12\' \'3\']; [2.5 0] [3 0]; [2.5 0] [4 0]; [2.5 0] [5 0] [\'s\' 0] [undefined 0] [2.5 0] [2.5 0]; [Infinity -Infinity] [Infinity -Infinity]; [-0 -0] [7 0]; [[object Object] [object Object]] [8 0]; [[7] []] [9 0]; [5n 2n] [10 0] [\'s\' 0] [undefined 0] [5n 2n] [5n 2n]; [4 \'5\'] [11 0]; [2.5 0] [12 0]; [2.5 0] [13 0]; [0 -2] [14 0]',
  steps: '[-2.25 1.75] [-2.25 1.75] [-2.25 1.75] [-2.25 1.75] [-2.25 1.75] [-2.25 1.75]; [NaN 1.75] [NaN 1.75]; [10.5 1.75] [10.5 1.75]; [0.25 1.75] [0.25 1.75]; [NaN 1.75] [NaN 1.75]; [NaN 1.75] [NaN 1.75] [NaN 1.75] [NaN 1.75] [NaN 1.75] [NaN 1.75]; [Infinity 1.75] [Infinity 1.75]; [0 -0] [0 -0]; [-2.25 1.75] [-2.25 1.75]; [-2.25 1.75] [-2.25 1.75]; TypeError TypeError TypeError TypeError TypeError TypeError; [-0.75 1.75] [-0.75 1.75]; [-2.25 1.75] [-2.25 1.75]; [NaN 1.75] [NaN 1.75]; [0 0] [0 0]',
  swapped: '[1.615967 2.735962] [1.615967 2.735962] [NaN 2.735962] [NaN 2.735962] [1.615967 2.735962] [1.615967 2.735962]; [1.615967 NaN] [1.616211 NaN]; [1.592529 2.735962] [1.593018 2.735962]; [1.615967 2.733521] [1.616699 2.733521]; [NaN NaN] [NaN NaN]; [NaN 2.735962] [NaN 2.735962] [NaN 2.735962] [NaN 2.735962] [NaN 2.735962] [NaN 2.735962]; [Infinity 2.735962] [Infinity 2.735962]; [0 0.000244] [0.001709 0.000244]; [1.615967 2.806274] [1.61792 2.806274]; [1.600342 2.735962] [1.60254 2.735962]; TypeError TypeError TypeError TypeError TypeError TypeError; [1.709717 2.735962] [1.712402 2.735962]; [1.615967 2.735962] [1.618896 2.735962]; [NaN 2.735962] [NaN 2.735962]; [1 0] [1 7]',
  turns: '4 4 NaN NaN 4 4; 4 5; 2.0012 4.0012; 1.5 4.5; NaN NaN; NaN NaN NaN NaN NaN NaN; Infinity Infinity; 0 7; 6.25 14.25; 6 15; TypeError TypeError TypeError TypeError TypeError TypeError; -1 10; 4 16; NaN NaN; 2 16',
  some: '22 22 \'s00.752.…25201.7557\' NaN 22 22; \'6.75x11.…25201.7538\' \'7.75x11.…25201.7538\'; \'9.7512tr…25201.7538\' \'11.7512t…25201.7539\'; 21.25 20.25; NaN 20.25; NaN NaN \'s00.752.…25201.7556\' NaN NaN NaN; Infinity 20.75; 0 7; 21.25 22; \'8.7571.7…25201.7537\' \'17.7571.…25201.7538\'; TypeError TypeError \'s00.752.…25201.7558\' TypeError TypeError TypeError; 21.25 20.75; 22 20.75; \'0first0.…25201.7561\' \'13first0…25201.7562\'; 0 14',
  until: '[9 12.75] [9 12.75] \'s01.750.…52101.7570\' NaN [9 12.75] [9 12.75]; \'10.75x10…52101.7544\' \'11.75x10…52101.7544\'; [9 12.75] [9 14.75]; [14 16.25] [9 13.25]; [9 12.75] [9 16.75]; NaN NaN \'s01.750.…52101.7569\' NaN NaN NaN; [9 12.75] [4 12.5]; 0 7; [9 12.75] [4 14.5]; [9 12.75] [4 15.5]; TypeError [4 16.5] \'s01.750.…52101.7567\' TypeError TypeError TypeError; [9 12.75] [4 17.5]; [9 12.75] [4 18.5]; \'0first1.…52101.7574\' \'13first1…52101.7575\'; 0 14',
  nested: '[117 29.25] [117 29.25] [\'s29.2529.2529.2529.25\' 29.25] [NaN 29.25] [117 29.25] [117 29.25]; [\'010.75x1…52101.75177\' 0] [\'110.75x1…52101.75177\' 0]; [\'013.7512…52101.75173\' 0] [\'213.7512…52101.75173\' 0]; [107 26.75] [110 26.75]; [NaN 0] [NaN 0]; [NaN 0] [NaN 0] [\'sNaNNaNNaNNaN\' 0] [NaN 0] [NaN 0] [NaN 0]; [Infinity Infinity] [Infinity Infinity]; [0 0] [7 0]; [126 31.5] [134 31.5]; [\'012.7570…52101.75173\' 0] [\'912.7570…52101.75173\' 0]; TypeError TypeError TypeError TypeError TypeError TypeError; [123 30.75] [134 30.75]; [117 29.25] [129 29.25]; [\'00first1…52101.75297\' 0] [\'130first…52101.75298\' 0]; [0 0] [14 0]',
  later: '[1.75 49] [1.75 49] [1.75 49] [1.75 49] [1.75 49] [1.75 49]; [1.75 50] [1.75 50]; [1.75 \'173false…2123123360\'] [1.75 \'163false…2123123360\']; [1.75 47] [1.75 46]; [1.75 NaN] [1.75 NaN]; [1.75 NaN] [1.75 NaN] [1.75 NaN] [1.75 NaN] [1.75 NaN] [1.75 NaN]; [1.75 -Infinity] [1.75 -Infinity]; [-0 0] [-0 0]; [1.75 \'25401401…2123123342\'] [1.75 \'25401401…2123123342\']; [1.75 \'10313-23…2123123356\'] [1.75 \'10313-23…2123123356\']; TypeError TypeError TypeError TypeError TypeError TypeError; [1.75 \'2251-112…2123123341\'] [1.75 \'2251-112…2123123341\']; [1.75 49] [1.75 49]; [1.75 \'0f0-10-1…2123123392\'] [1.75 \'0f-10-10…2123123395\']; [0 -2] [14 -2]',
  within: '-1.643625 -1.643625 NaN NaN -1.643625 -1.643625; NaN NaN; NaN NaN; -1.643627 -1.643627; NaN NaN; NaN NaN NaN NaN NaN NaN; Infinity Infinity; 0 0; -1.641427 -1.641427; NaN NaN; TypeError TypeError TypeError TypeError TypeError TypeError; -1.640695 -1.640694; -1.643625 -1.643624; \'NaNf0\' \'NaNf0\'; TypeError TypeError',
  told: '[24 29.25 \'01.752.5…7.529.2593\' 24 29.25] [24 29.25 \'01.752.5…7.529.2593\' 24 29.25] [24 \'s01.750.…52101.7570\' \'s0s01.75…52101.75912\' 0 \'s01.750.…52101.7570\'] [24 NaN \'NaNNaNNa…aNNaNNaN72\' 24 undefined] [24 29.25 \'01.752.5…7.529.2593\' 24 29.25] [24 29.25 \'01.752.5…7.529.2593\' 24 29.25]; [24 \'10.75x10…52101.7544\' \'01.752.5…52101.75401\' 9 \'10.75x10…52101.7544\'] [24 \'11.75x10…52101.7544\' \'12.753.5…52101.75402\' 9 \'11.75x10…52101.7544\']; [24 \'13.7512t…52101.7543\' \'01.752.5…52101.75385\' 11 \'13.7512t…52101.7543\'] [24 \'15.7512t…52101.7543\' \'23.754.5…52101.75386\' 11 \'15.7512t…52101.7543\']; [24 26.75 \'01.752.5…52526.7583\' 24 26.75] [24 29.75 \'34.755.5…82829.7585\' 24 29.75]; [24 NaN \'01.752.5…aNNaNNaN86\' 24 20.75] [24 NaN \'45.756.5…aNNaNNaN89\' 24 24.75]; [24 NaN \'01.752.5…aNNaNNaN69\' 24 10.5] [24 NaN \'56.757.5…aNNaNNaN73\' 24 15.5] [24 \'s01.750.…52101.7569\' \'s0s01.75…52101.75896\' 0 \'s01.750.…52101.7569\'] [24 NaN \'NaNNaNNa…aNNaNNaN72\' 24 undefined] [24 NaN \'01.752.5…aNNaNNaN69\' 24 10.5] [24 NaN \'01.752.5…aNNaNNaN69\' 24 10.5]; [24 Infinity \'01.752.5…Infinity108\' 24 Infinity] [24 Infinity \'67.758.5…Infinity112\' 24 Infinity]; [24 0 \'000000000000000000000000\' 24 0] [24 7 \'777777777777777777777777\' 24 7]; [24 31.5 \'01.752.5…9.7531.590\' 24 31.5] [24 39.5 \'89.7510.…7.7539.595\' 24 39.5]; [24 \'12.75701…52101.7543\' \'01.752.5…52101.75386\' 10 \'12.75701…52101.7543\'] [24 \'21.75701…52101.7543\' \'910.7511…52101.75392\' 10 \'21.75701…52101.7543\']; TypeError TypeError [24 \'s01.750.…52101.7567\' \'s0s01.75…52101.75858\' 0 \'s01.750.…52101.7567\'] TypeError TypeError TypeError; [24 30.75 \'01.752.5…92930.7587\' 24 30.75] [24 41.75 \'1112.751…04041.7594\' 24 41.75]; [24 29.25 \'01.752.5…7.529.2593\' 24 29.25] [24 41.25 \'1213.751…9.541.25100\' 24 41.25]; [24 \'0first1.…52101.7574\' \'0first0f…52101.751008\' 0 \'0first1.…52101.7574\'] [24 \'13first1…52101.7575\' \'13first1…52101.751032\' 0 \'13first1…52101.7575\']; [1 0 \'0\' 1 0] [1 14 \'14\' 1 14]',
  chain: '[0 60]; [0 62]; [0 \'44203142…1420314228\']; [undefined NaN]; [undefined NaN]; [2 \'0142031420314\']',
  linked: '[30 6 7]; [\'625467\' 6 7]; [11.5 3 5]; [0 0 0]; [\'123\' 3 3]',
};
for (const name in results) if (results[name] !== wanted[name]) throw new Error(`${name}: ${results[name]}, not ${wanted[name]}`);
