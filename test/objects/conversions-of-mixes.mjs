// texts of mixes
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const any = JSON.parse('{"a":1,"l":[1,{"b":2}]}');
class T { constructor(x) { this.x = x; } toString() { return 'T' + this.x; } }
class V { constructor(x) { this.x = x; } valueOf() { return this.x; } }
class G { get [Symbol.toStringTag]() { return 'Gee'; } }
const list = [ { a: 1 }, any, any.l, new T(1), new V(2), new G(), [ 1, { q: 1 }, [ new T(3) ] ], [ any ], 'text', 5, null, undefined, true, /r/g, new Error('e'), Object.assign([ 1 ], { z: 1 }), new Map() ];
const text = x => '' + x, plate = x => `<${x}>`, str = x => String(x), num = x => +x, less = x => x < 3, eq = x => x == '[object Object]', add = x => x + 1, key = x => ({ '[object Object]': 1, 'T1': 2 })[x], isn = x => isNaN(x), up = x => 'abc'.concat(x), idx = x => '[object Object]'.indexOf(x), join = (x, y) => [ x, y ].join('-');
for (const x of list) say(text(x), plate(x), str(x), num(x), less(x), eq(x), add(x), key(x), isn(x), up(x), idx(x), join(x, 1));

const want = [
  '[object Object] <[object Object]> [object Object] NaN false true [object Object]1 1 true abc[object Object] 0 [object Object]-1',
  '[object Object] <[object Object]> [object Object] NaN false true [object Object]1 1 true abc[object Object] 0 [object Object]-1',
  '1,[object Object] <1,[object Object]> 1,[object Object] NaN false false 1,[object Object]1 undefined true abc1,[object Object] -1 1,[object Object]-1',
  'T1 <T1> T1 NaN false false T11 2 true abcT1 -1 T1-1',
  '2 <[object Object]> [object Object] 2 true false 3 1 false abc[object Object] 0 [object Object]-1',
  '[object Gee] <[object Gee]> [object Gee] NaN false false [object Gee]1 undefined true abc[object Gee] -1 [object Gee]-1',
  '1,[object Object],T3 <1,[object Object],T3> 1,[object Object],T3 NaN false false 1,[object Object],T31 undefined true abc1,[object Object],T3 -1 1,[object Object],T3-1',
  '[object Object] <[object Object]> [object Object] NaN false true [object Object]1 1 true abc[object Object] 0 [object Object]-1',
  'text <text> text NaN false false text1 undefined true abctext -1 text-1',
  '5 <5> 5 5 false false 6 undefined false abc5 -1 5-1',
  'null <null> null 0 true false 1 undefined false abcnull -1 -1',
  'undefined <undefined> undefined NaN false false NaN undefined true abcundefined -1 -1',
  'true <true> true 1 true false 2 undefined false abctrue -1 true-1',
  '/r/g </r/g> /r/g NaN false false /r/g1 undefined true abc/r/g -1 /r/g-1',
  'Error: e <Error: e> Error: e NaN false false Error: e1 undefined true abcError: e -1 Error: e-1',
  '1 <1> 1 1 true false 11 undefined false abc1 -1 1-1',
  '[object Map] <[object Map]> [object Map] NaN false false [object Map]1 undefined true abc[object Map] -1 [object Map]-1'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
