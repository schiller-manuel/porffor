// single new values written into old arrays and objects are found by a collection that only looks at the cards written to
const make = n => n % 3 === 0 ? { id: n } : n % 3 === 1 ? 'text ' + n : [ n, { id: n } ];
const id = v => typeof v === 'string' ? Number(v.slice(5)) : Array.isArray(v) ? v[1].id : v.id;

const old = [];
const churn = () => {
  for (let i = 0; i < 7000; i++) {
    const row = [];
    for (let j = 0; j < 40; j++) row.push(make(-1 - j * 3 % 7));
    old[i % 11] = row;
    old[11 + i % 5] = 'garbage ' + i;
  }
};
// minor collections start above 8 MB
const ballast = 'x'.repeat(12000000);

const places = [];
const place = (name, count, set, get) => places.push({ name, set, get, want: Array.from({ length: count }, () => -1) });

for (const length of [ 1, 3, 13, 14, 15, 16, 17, 30, 31, 33, 100, 500, 1100, 5000 ]) {
  const list = [];
  for (let i = 0; i < length; i++) list.push(null);
  place('array of ' + length, length, (i, v) => { list[i] = v; }, i => list[i]);
}
// entries that start in the middle of their block
for (const gone of [ 1, 2, 7, 15, 16, 45 ]) {
  const list = [];
  for (let i = 0; i < 200 + gone; i++) list.push(null);
  for (let i = 0; i < gone; i++) list.shift();
  place('array without its first ' + gone, 200, (i, v) => { list[i] = v; }, i => list[i]);
}
// several blocks in one card, only one of them written
const pairs = [], wide = [], short = [], tables = [], keepers = [];
for (let i = 0; i < 700; i++) {
  pairs.push({ a: i, b: null });
  wide.push({ a: null, b: i, c: i, d: i, e: i, f: i, g: i, h: i, i: i, j: i, k: i, l: i, m: i, n: i, o: i, p: i, q: i, r: null });
  short.push([ i, null ]);
  const table = { gone: 1, a: null };
  delete table.gone;
  for (let j = 0; j < 12; j++) table['key' + j] = j;
  tables.push(table);
  let kept = null;
  keepers.push({ set: v => { kept = v; }, get: () => kept });
}
place('object', 700, (i, v) => { pairs[i].b = v; }, i => pairs[i].b);
place('first field', 700, (i, v) => { wide[i].a = v; }, i => wide[i].a);
place('last field', 700, (i, v) => { wide[i].r = v; }, i => wide[i].r);
place('new field', 700, (i, v) => { pairs[i]['added' + i % 3] = v; }, i => pairs[i]['added' + i % 3]);
place('short array', 700, (i, v) => { short[i][1] = v; }, i => short[i][1]);
place('deleted from', 700, (i, v) => { tables[i].a = v; }, i => tables[i].a);
place('closure', 700, (i, v) => { keepers[i].set(v); }, i => keepers[i].get());
const map = new Map();
place('map', 700, (i, v) => { map.set(i, v); }, i => map.get(i));
// a full map drops its deleted entries and moves the others
const sliding = new Map(), small = [];
for (let i = 0; i < 700; i++) small.push(new Map([ [ 'first', i ] ]));
place('moved in a map', 700, (i, v) => { sliding.delete(i); sliding.set(i, v); }, i => sliding.get(i));
place('moved in a small map', 700, (i, v) => { small[i].delete('a'); small[i].set('a', v); }, i => small[i].get('a'));
// deleting the last entry leaves no gap, so two keys take turns
const slide = () => {
  for (let i = 0; i < 1100; i++) {
    sliding.set(i % 2 === 0 ? 'even' : 'odd', i);
    sliding.delete(i % 2 === 0 ? 'odd' : 'even');
  }
  for (const map of small) for (let i = 0; i < 9; i++) {
    map.set(i % 2 === 0 ? 'even' : 'odd', i);
    map.delete(i % 2 === 0 ? 'odd' : 'even');
  }
};

churn();
let next = 1;
// 17 is no multiple of the 16 values in a card: each round writes another one of them
for (let round = 0; round < 17; round++) {
  for (const { set, want } of places) for (let i = round; i < want.length; i += 17) set(i, make(want[i] = next++));
  slide();
  churn();
  for (const { name, get, want } of places) for (let i = 0; i < want.length; i++) {
    if (want[i] !== -1 && id(get(i)) !== want[i]) throw new Error(name + ': round ' + round + ', value ' + i + ' is lost');
  }
}
if (ballast.length !== 12000000) throw new Error('ballast');
