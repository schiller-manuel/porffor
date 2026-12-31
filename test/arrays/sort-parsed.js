// lists JSON.parse gave and others in the general form, sorted by functions of the program
const said = [];
const say = (...x) => { said.push(x.join(' ')); };
const text = process.argv.length > 99 ? '[]' : '[5, 1, 4, 1, 3, 9, 2, 6, 5, 3, 5, 8]', words = process.argv.length > 99 ? '[]' : '["pear", "fig", "apple", "fig", "Kiwi", "", "date"]';
const show = l => { let s = l.length + ':'; for (let i = 0; i < l.length; i++) s += i in l ? ' ' + (Array.isArray(l[i]) ? `[${l[i]}]` : typeof l[i] === 'object' && l[i] ? JSON.stringify(l[i]) : String(l[i])) : ' _'; return s; };
const tried = f => { try { const r = f(); return Array.isArray(r) ? show(r) : String(r); } catch (e) { return e.constructor.name; } };
const up = (a, b) => a - b, down = (a, b) => b - a, names = (a, b) => a < b ? -1 : a > b ? 1 : 0;

{
  const l = JSON.parse(text), same = l.sort(up);
  say('up', same === l, show(l), show(l.toSorted(down)), show(l));
  say('words', show(JSON.parse(words).sort(names)), show(JSON.parse(words).toSorted((a, b) => names(b, a))));
  say('one', show(JSON.parse(text).slice(0, 1).sort(up)), show(JSON.parse('[]').sort(up)));
}
{
  const l = JSON.parse('[[3, "c"], [1, "x"], [2, "b"], [1, "a"], [3, "a"]]');
  l.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
  say('pairs', show(l), show(l.toSorted((a, b) => names(a[1], b[1]))));
  const r = JSON.parse('[{"n":3,"at":0},{"n":1,"at":1},{"n":3,"at":2},{"n":2,"at":3},{"n":1,"at":4},{"n":3,"at":5},{"n":2,"at":6},{"n":1,"at":7},{"n":3,"at":8},{"n":1,"at":9}]');
  r.sort((a, b) => b.n - a.n);
  say('records', r.map(x => `${x.n}.${x.at}`).join());
}
{
  const o = JSON.parse('{"b": 2, "a": 7, "10": 3, "2": 7, "c": 1}');
  say('entries', show(Object.entries(o).sort((a, b) => b[1] - a[1] || names(a[0], b[0]))), show(Object.keys(o).sort((a, b) => o[a] - o[b])), show(Object.values(o).toSorted(up)));
  const counts = {};
  for (const w of JSON.parse(words)) counts[w] = (counts[w] || 0) + w.length;
  say('counted', show(Object.entries(counts).sort(([ a, m ], [ b, n ]) => n - m || names(a, b)).slice(0, 4)), show(Object.keys(counts).sort((a, b) => names(b, a))));
}
{
  const mixed = JSON.parse('[null, 3, "2", true, "x", [1], {"a": 1}, 2.5, false]');
  say('mixed', show(mixed.toSorted((a, b) => String(a) < String(b) ? -1 : 1)), show(mixed.sort((a, b) => String(b).length - String(a).length)));
  const l = JSON.parse(text);
  l.push(undefined, 0, undefined);
  l.length += 2;
  say('gaps', show(l.toSorted(up)), show(l.sort(down)), show(l));
}
{
  const l = JSON.parse(text);
  let asked = 0;
  say('grows', show(l.sort((a, b) => { if (asked++ < 2) l.push(50); return a - b; })));
  const m = JSON.parse(text);
  asked = 0;
  say('shrinks', show(m.sort((a, b) => { if (asked++ === 3) m.length = 2; return a - b; })));
  const n = JSON.parse(text);
  say('throws', tried(() => n.sort((a, b) => { if (a === 9 || b === 9) throw new RangeError('nine'); return a - b; })), show(n));
}
say('answers', ...[ () => NaN, () => undefined, () => '-1', () => 'x', (a, b) => a > b, (a, b) => String(b - a), (a, b) => ({ valueOf: () => a - b }), () => 1n, () => Symbol('s'), (a, b) => a < b ? -1 : 1, (a, b) => a > b ? 1 : -1 ].map(f => tried(() => JSON.parse(text).sort(f))));
say('no function', ...[ null, 5, 'x', {} ].map(f => tried(() => JSON.parse(text).sort(f))), tried(() => JSON.parse(text).sort(undefined)), tried(() => JSON.parse(words).sort()), tried(() => JSON.parse(text).toSorted()));

const want = [
  'up true 12: 1 1 2 3 3 4 5 5 5 6 8 9 12: 9 8 6 5 5 5 4 3 3 2 1 1 12: 1 1 2 3 3 4 5 5 5 6 8 9',
  'words 7:  Kiwi apple date fig fig pear 7: pear fig fig date apple Kiwi ',
  'one 1: 5 0:',
  'pairs 5: [1,a] [1,x] [2,b] [3,a] [3,c] 5: [1,a] [3,a] [2,b] [3,c] [1,x]',
  'records 3.0,3.2,3.5,3.8,2.3,2.6,1.1,1.4,1.7,1.9',
  'entries 5: [2,7] [a,7] [10,3] [b,2] [c,1] 5: c b 10 2 a 5: 1 2 3 7 7',
  'counted 4: [fig,6] [apple,5] [Kiwi,4] [date,4] 6: pear fig date apple Kiwi ',
  'mixed 9: [1] 2 2.5 3 {"a":1} false null true x 9: {"a":1} false null true 2.5 3 2 x [1]',
  'gaps 17: 0 1 1 2 3 3 4 5 5 5 6 8 9 undefined undefined undefined undefined 17: 9 8 6 5 5 5 4 3 3 2 1 1 0 undefined undefined _ _ 17: 9 8 6 5 5 5 4 3 3 2 1 1 0 undefined undefined _ _',
  'grows 14: 1 1 2 3 3 4 5 5 5 6 8 9 50 50',
  'shrinks 12: 1 1 2 3 3 4 5 5 5 6 8 9',
  'throws RangeError 12: 5 1 4 1 3 9 2 6 5 3 5 8',
  'answers 12: 5 1 4 1 3 9 2 6 5 3 5 8 12: 5 1 4 1 3 9 2 6 5 3 5 8 12: 8 5 3 5 6 2 9 3 1 4 1 5 12: 5 1 4 1 3 9 2 6 5 3 5 8 12: 5 1 4 1 3 9 2 6 5 3 5 8 12: 9 8 6 5 5 5 4 3 3 2 1 1 12: 1 1 2 3 3 4 5 5 5 6 8 9 TypeError TypeError 12: 1 1 2 3 3 4 5 5 5 6 8 9 12: 1 1 2 3 3 4 5 5 5 6 8 9',
  'no function TypeError TypeError TypeError TypeError 12: 1 1 2 3 3 4 5 5 5 6 8 9 7:  Kiwi apple date fig fig pear 12: 1 1 2 3 3 4 5 5 5 6 8 9'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
