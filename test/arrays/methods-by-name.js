// calls of a list's methods by names only known at runtime
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const names = [ 'at', 'concat', 'copyWithin', 'entries', 'every', 'fill', 'filter', 'find', 'findIndex', 'findLast', 'findLastIndex', 'flat', 'flatMap', 'forEach', 'includes', 'indexOf', 'join', 'keys', 'lastIndexOf', 'map', 'pop', 'push', 'reduce', 'reduceRight', 'reverse', 'shift', 'slice', 'some', 'sort', 'splice', 'toLocaleString', 'toReversed', 'toSorted', 'toSpliced', 'toString', 'unshift', 'values', 'with' ];
if (process.argv.length > 5) names.push(process.argv[5]);
const used = [ [].at, [].concat, [].copyWithin, [].entries, [].every, [].fill, [].filter, [].find, [].findIndex, [].findLast, [].findLastIndex, [].flat, [].flatMap, [].forEach, [].includes, [].indexOf, [].join, [].keys, [].lastIndexOf, [].map, [].pop, [].push, [].reduce, [].reduceRight, [].reverse, [].shift, [].slice, [].some, [].sort, [].splice, [].toLocaleString, [].toReversed, [].toSorted, [].toSpliced, [].toString, [].unshift, [].values, [].with ];

const text = (v, d = 0) => {
  if (v === null || v === undefined) return String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'function') return 'f';
  if (typeof v !== 'object') return Object.is(v, -0) ? '-0' : String(v);
  if (d > 3) return '..';
  if (Array.isArray(v)) { const out = []; for (let i = 0; i < v.length; i++) out.push(i in v ? text(v[i], d + 1) : 'hole'); return '[' + out.join(' ') + ']'; }
  if (typeof v.next === 'function') { const out = []; for (const x of v) out.push(text(x, d + 1)); return '<' + out.join(' ') + '>'; }
  return '{' + Object.keys(v).map(k => k + ':' + text(v[k], d + 1)).join(' ') + '}';
};
class Point { constructor(x) { this.x = x; } }
const kinds = [
  () => [ 3, 1, 2 ],
  () => [ 'b', 'a' ],
  () => [],
  () => [ 1.5, 'x', null, undefined, true ],
  () => [ new Point(1), new Point(2) ],
  () => [ [ 1, [ 2 ] ], [ 3 ] ],
  () => [ 1, , 3 ],
];
const args = [
  () => [],
  () => [ 1 ],
  () => [ 1, 'new' ],
  () => [ 0, 1, new Point(7) ],
  () => [ x => x ],
  () => [ (x, y) => { if (y && y.length !== undefined && typeof y === 'object') y.length; return typeof x === 'number' ? x + 1 : x; }, 10 ],
  () => [ [ 8, 9 ], [ 'k' ] ],
  () => [ function (x, i, all) { return this === undefined ? 'none' : this.k; }, { k: 'own' } ],
];
let n = 0, sum = 0;
const rows = [];
for (const k of names) {
  const row = [];
  for (const make of kinds) for (const give of args) {
    const list = make(), a = give();
    if ((k === 'join' || k === 'concat') && a.some(x => typeof x === 'function')) continue; // the text of functions is another one
    let r;
    try { r = list[k](...a); } catch (e) { r = e.name; }
    row.push(text(r) + '|' + text(list));
    n++;
  }
  const all = row.join(';');
  let h = 0;
  for (let i = 0; i < all.length; i++) h = h * 31 + all.charCodeAt(i) | 0;
  sum = sum * 31 + h | 0;
  rows.push(k + ' ' + h);
}
// what went in comes out
const store = [], put = names[21], take = names[20];
store[put](new Point(5));
const got = store[take]();
say(got.x, got instanceof Point, store.length);
class Later { constructor(v) { this.v = v; } double() { return this.v * 2; } }
const lists = [ [ new Later(4) ], [ new Later(5), new Later(6) ] ];
let total = 0;
for (const l of lists) l[names[13]](x => { total += x.double(); });
say(total);
lists[0][put](new Later(50));
say(lists[0][lists[0].length - 1].double());
say(lists[1][names[19]](x => x.double()).join());
say(lists[1][names[22]]((a, x) => a + x.v, 0));
say(rows.join('\n'));
say(n, sum, used.length);

const want = [
  '5 true 0',
  '30',
  '100',
  '10,12',
  '11',
  "at 2026656415\nconcat 1832797962\ncopyWithin 1879214283\nentries 1023410795\nevery -1518592539\nfill 901284165\nfilter -1992133116\nfind -48487439\nfindIndex 997620669\nfindLast 766663432\nfindLastIndex 15150820\nflat 1627655119\nflatMap 459719677\nforEach -1547989859\nincludes 1977851121\nindexOf -178871078\njoin -1354063539\nkeys 2069768691\nlastIndexOf 1670063959\nmap -386484267\npop 213539163\npush -1671596180\nreduce 1049469409\nreduceRight 1058251672\nreverse -2034850397\nshift 1292391371\nslice -2024529229\nsome -1081095738\nsort 1861156543\nsplice 941053002\ntoLocaleString 55036099\ntoReversed 1177832363\ntoSorted -899437185\ntoSpliced 900618221\ntoString 1496646179\nunshift 1742560666\nvalues 777237643\nwith 1619083257",
  '2086 1679792484 38'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
