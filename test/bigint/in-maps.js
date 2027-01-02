// maps and sets find big integers by their value, in whatever form they come: with 64 bits, larger ones, from lists, among other things
const run = JSON.parse('true');
let failed = 0;
const check = (name, got, want) => {
  if (Object.is(got, want)) return;
  if (++failed < 20) console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};
const S = x => BigInt.asIntN(64, x), U = x => BigInt.asUintN(64, x), any = x => BigInt(`${x}`);
const W = 2n ** 64n, HASH = 0x1e3779b185ebca87n;
// around the ends of every form, and others with the same lowest 64 bits. the last ones have the same hash as those with one digit
const texts = new Set();
for (const x of [ 0n, 2n ** 31n, 2n ** 41n - 2n ** 31n, 2n ** 41n, 2n ** 42n, 2n ** 62n, 2n ** 63n, 5n * W, W * W ]) for (const y of [ x - 1n, x, x + 5n, -x - 1n, -x, 5n - x ]) if (run) for (const z of [ y, y + W, y - W, U(y) + U(U(y) - U(y) * HASH) * W ]) texts.add(`${z}`);
const all = [ ...texts ].map(x => BigInt(x)), others = [ 'x', 5, ...all, null ];

const PUT = [
  (m, s, x, v) => { m.set(any(x), v); s.add(any(x)); }, (m, s, x, v) => { m.set(S(x), v); s.add(S(x)); }, (m, s, x, v) => { m.set(U(x), v); s.add(U(x)); }, (m, s, x, v) => { m.set(BigInt.asIntN(40, x), v); s.add(BigInt.asIntN(40, x)); },
  (m, s, x, v, i) => { m.set(all[i], v); s.add(all[i]); }, (m, s, x, v, i) => { m.set(others[i + 2], v); s.add(others[i + 2]); }, (m, s, x, v) => { m.set(x * 3n, v).set(x * 5n, v); s.add(x * 3n).add(x * 5n); }
];
const FORMS = [ any, S, U, x => BigInt.asIntN(40, x), x => x, x => x, x => x * 3n ];
const FIND = [
  (m, s, x) => [ m.get(any(x)), s.has(any(x)), m.has(any(x)) ], (m, s, x) => [ m.get(S(x)), s.has(S(x)), m.has(S(x)) ], (m, s, x) => [ m.get(U(x)), s.has(U(x)), m.has(U(x)) ], (m, s, x) => [ m.get(BigInt.asIntN(40, x)), s.has(BigInt.asIntN(40, x)), m.has(BigInt.asIntN(40, x)) ],
  (m, s, x, i) => [ m.get(all[i]), s.has(all[i]), m.has(all[i]) ], (m, s, x, i) => [ m.get(others[i + 2]), s.has(others[i + 2]), m.has(others[i + 2]) ], (m, s, x) => [ m.get(x * 3n), s.has(x * 3n), m.has(x * 3n) ]
];
const DROP = [
  (m, s, x) => m.delete(any(x)) && s.delete(any(x)), (m, s, x) => m.delete(S(x)) && s.delete(S(x)), (m, s, x) => m.delete(U(x)) && s.delete(U(x)), (m, s, x) => m.delete(BigInt.asIntN(40, x)) && s.delete(BigInt.asIntN(40, x)),
  (m, s, x, i) => m.delete(all[i]) && s.delete(all[i]), (m, s, x, i) => m.delete(others[i + 2]) && s.delete(others[i + 2]), (m, s, x) => m.delete(x * 3n) && s.delete(x * 3n)
];
// the same with texts
const compare = (what, map, set, want) => {
  check(`size of ${what}`, `${map.size} ${set.size}`, `${want.size} ${want.size}`);
  FIND.forEach((f, n) => all.forEach((x, i) => { const k = `${FORMS[n](x)}`; check(`${what}, ${x} found by ${n}`, f(map, set, x, i).join(), [ want.get(k), want.has(k), want.has(k) ].join()); }));
  check(`order of ${what}`, `${[ ...map ].join()} ${[ ...set ].join()}`, `${[ ...want ].join()} ${[ ...want.keys() ].join()}`);
};
PUT.forEach((put, n) => {
  const map = new Map(), set = new Set(), want = new Map();
  for (let turn = 0; turn < 2; turn++) {
    all.forEach((x, i) => {
      if (i % 3 === turn) return;
      put(map, set, x, i * turn, i);
      want.set(`${FORMS[n](x)}`, i * turn);
      if (n === 6) want.set(`${x * 5n}`, i * turn);
    });
    compare(`put by ${n}`, map, set, want);
    DROP.forEach((drop, k) => all.forEach((x, i) => { if (i % 7 === k) { const key = `${FORMS[k](x)}`; check(`${x} dropped by ${k}`, drop(map, set, x, i), want.delete(key)); } }));
    compare(`left by ${n}`, map, set, want);
  }
});

// asked for and put with the same key
const seen = new Set(), counts = new Map(), wanted = new Map();
let state = 5n, twice = 0;
const next = () => state = U(state * 0xd1342543de82ef95n + 0x2545f4914f6cdd1dn);
for (let i = 0; run && i < 6000; i++) {
  const x = next(), y = S(next()) >> (x & 63n), z = x % 2n ** 11n * W + (x >> 60n) - W * W;
  if (seen.has(x)) twice++;
  seen.add(x);
  if (!seen.has(y)) seen.add(y);
  counts.set(y, (counts.get(y) ?? 0) + 1);
  if (counts.has(z)) counts.set(z, counts.get(z) + 1); else counts.set(z, 1);
  for (const k of [ `${y}`, `${z}` ]) wanted.set(k, (wanted.get(k) ?? 0) + 1);
}
check('counts', [ ...counts ].join(), [ ...wanted ].join());
check('seen', `${seen.size} ${twice} ${[ ...seen ].filter(x => counts.has(x)).length}`, `${new Set([ ...seen ].map(String)).size} 0 ${[ ...wanted.keys() ].filter(x => x > -(2 ** 63)).length}`);
let left = seen.size;
for (const x of [ ...seen ]) if (x % 3n) { left--; if (!seen.delete(any(x)) || seen.has(x)) failed++; }
check('left', `${left} ${[ ...seen ].every(x => x % 3n === 0n)}`, `${seen.size} true`);

// made by the library, used here and the other way round
const list = [ 7n, 2n ** 41n, -(2n ** 63n), M(3), 7n, W * 9n ];
function M(n) { return W - BigInt(n); }
const from = new Set(list), pairs = new Map(list.map((x, i) => [ x, i ])), groups = Map.groupBy(list, x => x * 2n), copy = structuredClone(pairs);
for (const x of list) if (run) check(`from a list: ${x}`, [ from.has(any(x)), pairs.get(any(x)), groups.get(x + x).length, copy.get(x * 1n), from.has(x + 1n), groups.has(x) ].join(), [ true, list.lastIndexOf(x), x === 7n ? 2 : 1, list.lastIndexOf(x), false, false ].join());
check('sets', [ ...from.intersection(new Set([ U(M(3)), S(2n ** 63n), 8n ])), ...from.union(new Set([ any(7n), 8n ])) ].join(), [ M(3), -(2n ** 63n), 7n, 2n ** 41n, -(2n ** 63n), M(3), W * 9n, 8n ].join());

// next to others, none of them is a big integer
const mixed = new Map([ [ 7, 'number' ], [ '7', 'text' ], [ 7n, 'big' ], [ true, 'boolean' ], [ null, 'null' ] ]);
for (const x of [ 7n, 1n, 0n ]) if (run) check(`among others: ${x}`, [ mixed.get(any(x)), mixed.get(Number(x)), mixed.get(`${x}`), mixed.get(S(x)) ].join(), x === 7n ? 'big,number,text,big' : ',,,');
const double = new Float64Array(1), bits = new BigUint64Array(double.buffer);
for (let i = 0; i < 2000 && run; i++) {
  double[0] = 1 + i / 1024;
  if (new Set([ double[0] ]).has(U(bits[0]))) failed++;
}
for (const x of all) { if (run) mixed.set(x, 0); if (mixed.get(any(x)) !== 0) failed++; }
check('and many more', mixed.size, all.length + 5 - all.includes(7n));
console.log(failed ? `${failed} failed` : 'ok');
if (failed) throw new Error(failed + ' failed');
