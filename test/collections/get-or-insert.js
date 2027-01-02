// what getOrInsert puts into a map is of another type than what was in it
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => { const got = String(fn()); if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); } };
const made = new Map([ [ 4, 4 ], [ 'three', 3 ] ]);
made.getOrInsert(n, 'one');
test('made before', 'one,4', () => [ made.get(1), made.get(4) ]);
test('for each', '4 4,three 3,1 one', () => { const all = []; made.forEach((value, key) => all.push(`${key} ${value}`)); return all; });
test('its own result', 'one,seven', () => [ made.getOrInsert(1, 7), made.getOrInsert(7, 'seven') ]);
test('worked out', '8,text of 8,8', () => {
  const m = new Map([ [ n, n ] ]), seen = [];
  const got = m.getOrInsertComputed(8, k => { seen.push(k); return 'text of ' + k; });
  m.getOrInsertComputed(8, k => { seen.push('again'); });
  return [ seen, got, [ ...m.keys() ][1] ];
});
test('objects', 'x,', () => {
  const m = new Map([ [ n, null ] ]);
  m.getOrInsertComputed('o', () => ({ name: 'x' }));
  return [ m.get('o').name, m.get('p') ];
});
test('nothing given', ',true', () => { const m = new Map([ [ n, n ] ]); return [ m.getOrInsert('a'), m.has('a') ]; });
test('held weakly', 'text,made 1', () => {
  const m = new WeakMap(), a = { n }, b = { n };
  m.set({}, 5);
  m.getOrInsert(a, 'text');
  m.getOrInsertComputed(b, x => 'made ' + x.n);
  return [ m.get(a), m.get(b) ];
});
test('no function', 'TypeError', () => { try { made.getOrInsertComputed(9, n); } catch (e) { return e.name; } });
test('nothing to call', 'TypeError,TypeError', () => [ () => new Map([ [ n, 1 ] ]).getOrInsertComputed(n), () => new WeakMap().getOrInsertComputed({ n }) ].map(f => { try { return f(); } catch (e) { return e.name; } }));
process.exit(failed ? 1 : 0);
