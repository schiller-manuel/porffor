// While something goes through a list, functions can change it, also at a time
// only known when the program runs.
const said = [], say = (...a) => { said.push(a.map(String).join(' ')); };
const later = x => process.argv.length > 99 ? null : x;

// functions of arrays
const each = [ 1, 2, 3, 4, 5 ], seen = [];
each.forEach(x => { delete each[2]; seen.push(x); });
say(seen.join(), 2 in each);
const kept = [ 1, 2, 3, 4, 5 ];
say(kept.filter(x => { delete kept[1]; delete kept[4]; return x > 0; }).join());
const mapped = [ 1, 2, 3, 4 ], double = mapped.map(x => { mapped[later(3)] = 7; return x * 2; });
say(double.join(), mapped.join());
const some = [ 1, 2, 3 ];
say(some.some(x => { some[later(2)] = 9; return x === 9; }), some.every(x => { some[later(1)] = 0; return x; }));
const found = [ 1, 2, 3 ];
say(found.find(x => { found[later(1)] = 8; return x === 8; }), found.findIndex(x => { found[later(2)] = 8; return x === 3; }));
const sum = [ 1, 2, 3, 4 ];
say(sum.reduce((a, x) => { delete sum[2]; return a + x; }, 0));
const shorter = [ 1, 2, 3, 4 ], left = [];
shorter.forEach(x => { shorter.length = later(2); left.push(x); });
say(left.join(), shorter.length);
const sorted = [ 3, 1, 2 ], first = new Set();
sorted.sort((a, b) => { first.add(sorted[later(0)]); return a - b; });
say([ ...first ].join(), sorted.join());
const from = [ 1, 2, 3 ], from2 = [ 1, 2, 3 ];
say(Array.from(from, x => { delete from[2]; return x; }).map(String).join(), Array.from(from2, x => { from2[2] = 7; return x; }).join());
const text = [ { toString() { text[later(2)] = 'z'; return 'a'; } }, 'b', 'c' ];
say(text.join('-'));

// loops
const list = [ 1, 2, 3, 4 ], drop = () => { delete list[2]; };
let s = '';
for (const x of list) { drop(); s += x + ' '; }
say(s);
const object = { a: 1, b: 2, c: 3 }, remove = () => { delete object[later('b')]; };
s = '';
for (const k in object) { remove(); s += k; }
say(s, Object.keys(object).join());
const set = new Set([ 1, 2, 3 ]), take = () => { set.delete(later(2)); };
s = '';
for (const x of set) { take(); s += x; }
say(s, set.size);
const map = new Map([ [ 'a', 1 ], [ 'b', 2 ], [ 'c', 3 ] ]);
s = '';
map.forEach((v, k) => { map.delete(later('b')); s += k + v; });
say(s, map.size);

// patterns
const pair = [ undefined, 5 ], change = () => { pair[1] = 9; return 1; }, [ p = change(), q ] = pair;
say(p, q);
const pair2 = [ undefined, 5 ], change2 = () => { pair2[later(1)] = 9; return 1; }, [ p2 = change2(), ...q2 ] = pair2;
say(p2, q2.join());
const ends = [ 1 ], longer = () => { ends.push(8, 9); return 2; }, [ e1, e2 = longer(), e3, ...e4 ] = ends;
say(e1, e2, e3, e4.length, ends.length);
const skip = [ 1 ], more = () => { skip.push(8, 9); return 2; }, [ k1, , k2 = more(), ...k3 ] = skip;
say(k1, k2, k3.length, skip.length);

const want = [
  '1,2,4,5 false',
  '1,3,4',
  '2,4,6,14 1,2,3,7',
  'true false',
  '8 -1',
  '7',
  '1,2 2',
  '3 1,2,3',
  '1,2,undefined 1,2,7',
  'a-b-z',
  '1 2 undefined 4 ',
  'ac a,c',
  '13 2',
  'a1c3 2',
  '1 9',
  '1 9',
  '1 2 undefined 0 3',
  '1 2 0 3'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
