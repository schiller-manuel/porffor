// objects made while compiling that are in one list share a layout, each stays its own object
'use strict';

const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
};
const keys = o => { let r = ''; for (const k in o) r += k; return r; };
const runs = process.argv.length; // only known at runtime
const yes = runs > 0, no = runs < 0, first = no ? 1 : 0;
const throws = f => { try { f(); return 'nothing'; } catch (e) { return e.name; } };

const people = [
  { id: 1, name: 'ann', age: 20 },
  { id: 2, name: 'bob', age: 31.5 },
  { id: 3, name: 'cat', age: 42 },
  { id: 4, name: 'dan', age: 53 },
  { id: 5, name: 'eve', age: 64 }
];
const total = () => { let r = 0; for (const p of people) r += p.age; return r; };
check('sum', total(), 210.5);
check('one', people[first + 1].name + people[first].id, 'bob1');
people[first].age = 21;
check('one changed', total() + people[first + 1].name, '211.5bob');
people[first + 2].name = 3;
check('other kind', people.map(p => typeof p.name).join(), 'string,string,number,string,string');
if (yes) people[first + 3].city = 'Rome';
check('added', people.map(p => `${p.city} ${'city' in p} ${keys(p)}`).join(), 'undefined false idnameage,undefined false idnameage,undefined false idnameage,Rome true idnameagecity,undefined false idnameage');
delete people[first + 4].name;
check('deleted', people.map(p => `${Object.keys(p).length} ${p.name}`).join(), '3 ann,3 bob,3 3,4 dan,2 undefined');
check('same', people.indexOf(people[first + 3]) + ' ' + (people[first] === people[1]) + ' ' + new Set([ ...people, ...people ]).size, '3 false 5');

const frozen = [ { a: 1 }, { a: 2 }, { a: 3 }, { a: 4 } ];
Object.freeze(frozen[first + 1]);
check('frozen', frozen.map(o => throws(() => { o.a += 10; })).join() + frozen.map(o => o.a), 'nothing,TypeError,nothing,nothing11,2,13,14');
const defined = [ { a: 1, b: 1 }, { a: 2, b: 2 }, { a: 3, b: 3 }, { a: 4, b: 4 } ];
Object.defineProperty(defined[first + 2], 'a', { get() { return this.b * 100; }, enumerable: false });
check('accessor', defined.map(o => o.a + keys(o)).join(), '1ab,2ab,300b,4ab');
const parents = [ { a: 1 }, { a: 2 }, { a: 3 }, { a: 4 } ];
Object.setPrototypeOf(parents[first], { b: 5 });
check('prototype', parents.map(o => o.b).join() + Object.create(parents[first + 1]).a, '5,,,2');
const known = [ { a: 1 }, { a: 2 }, { a: 3 }, { a: 4 } ], second = known[1];
check('known', second.a, 2);
second.a = runs;
check('known, changed', second.a === runs && known[first + 1].a === runs && known[2].a === 3, true);

// fields that some have, in several orders
const loose = [ { a: 1 }, { a: 2, b: 2 }, { b: 3, a: 3 }, { a: 4, b: undefined }, { a: 5, b: 5 }, { b: 6, a: 6 }, { a: 7 }, { b: 8, a: 8 }, { b: 9, a: 9 }, { a: 10 }, { a: 11 } ];
check('orders', loose.map(o => keys(o) + o.b).join(), 'aundefined,ab2,ba3,abundefined,ab5,ba6,aundefined,ba8,ba9,aundefined,aundefined');
check('orders, sum', loose.reduce((r, o) => r + o.a, 0), 66);

// lists in the objects of a list
const nested = [
  { tags: [ 'x', 'y' ], at: { x: 1, y: 2 }, none: [] },
  { tags: [], at: { x: 3, y: 4 }, none: [] },
  { tags: [ 'z' ], at: { x: 5, y: 6.5 }, none: [] },
  { tags: [ 'x' ], at: null, none: [] }
];
nested[first + 1].tags.push('w', runs > 0 ? 'v' : 'u');
nested[first + 3].none.push(1);
nested[first].none[2] = 'far';
nested[first + 2].tags.length = 0;
check('nested', nested.map(o => `${o.tags.length}${o.tags} ${o.at?.x}${o.at?.y} ${o.none.length}${o.none}`).join(';'), '2x,y 12 3,,far;2w,v 34 0;0 56.5 0;1x undefinedundefined 11');
check('hole', 1 in nested[first].none, false);
const rows = [ [ 1, 2, 3 ], [ 4, 5 ], [ 6 ], [] , [ 7.5, 8 ] ];
let sum = 0;
for (const row of rows) for (const x of row) sum += x;
check('rows', sum + ' ' + rows.map(r => r[first + 1]).join(), '36.5 2,5,,,8');
rows[first + 3][first] = 'text';
check('rows, changed', rows.map(r => r.join('')).join(), '123,45,6,text,7.58');
const pairs = [ [ 'a', 1 ], [ 'b', 2 ], [ 'c', 3 ], [ 'd', 4 ] ];
check('pairs', pairs.map(([ k, v ]) => k + (v + runs - runs)).join() + new Map(pairs).get('c'), 'a1,b2,c3,d43');

// chains and trees
let list = null;
for (let i = 0; i < 100; i++) list = { value: i, next: list };
let n = 0;
for (let x = list; x; x = x.next) n += x.value;
check('chain', n, 4950);
list.next.next.value = 'end';
check('chain, changed', typeof list.next.next.value + typeof list.next.value, 'stringnumber');
const tree = d => ({ depth: d, children: d ? [ tree(d - 1), tree(d - 1) ] : [] });
const root = tree(5), count = t => t.children.reduce((r, x) => r + count(x), 1);
check('tree', count(root), 63);
root.children[first].children.pop();
root.children[1].children[first].children.push(tree(1));
check('tree, changed', count(root), 51);
const ring = [ { n: 1 }, { n: 2 }, { n: 3 }, { n: 4 } ];
ring.forEach((x, i) => { x.next = ring[(i + 1) % 4]; });
let at = ring[first];
for (let i = 0; i < 4001; i++) at = at.next;
check('ring', at.n, 2);

// with a name of their own, too
const four = (f = () => ({})) => [ 1, 2, 3, 4 ].map(w => ({ w, ...f(w) }));
const RED = { w: 1, at: { x: 10 }, show() { return 'r' + this.w; } }, BLUE = { w: 2, at: { x: 20 }, show() { return 'b' + this.w; } },
  GREY = { w: 3, at: { x: 30 }, show() { return 'g' + this.w; } }, PINK = { w: 4, at: { x: 40 }, show() { return 'p' + this.w; } };
const colors = [ RED, BLUE, GREY, PINK ], maybe = no ? null : RED, none = no ? RED : null;
check('named', `${RED.w} ${maybe?.w} ${none?.w} ${maybe.at.x} ${BLUE.show()} ${maybe?.show()} ${none?.show()} ${(yes ? GREY : PINK).show()} ${colors[first].show()}`, '1 1 undefined 10 b2 r1 undefined g3 r1');
check('named, null', throws(() => none.w) + throws(() => none.show()), 'TypeErrorTypeError');
const setW = o => { o.w = 'text'; };
if (yes) setW(colors[first + 1]);
check('named, changed', [ RED.w, BLUE.w, RED.show(), BLUE.show() ].join(), '1,text,r1,btext');
delete colors[first].show;
check('named, deleted', typeof RED.show + BLUE.show(), 'undefinedbtext');
const byName = four(), [ n0, n1 ] = byName, byGetter = four(), [ g0, g1 ] = byGetter, byJSON = four(), [ j0, j1 ] = byJSON, byLoop = four(), [ l0, l1 ] = byLoop;
byName[first][yes ? 'w' : 'z'] = 'name';
Object.defineProperty(byGetter[first], 'w', { get: () => 'got' });
Object.assign(byJSON[first], JSON.parse('{"w":"json"}'));
for (const o of byLoop) o.w *= 2;
check('named, changed by others', [ n0, n1, g0, g1, j0, j1, l0, l1 ].map(o => o.w).join() + [ n0.w, n1.w, g0.w, g1.w, j0.w, j1.w, l0.w, l1.w ], 'name,2,got,2,json,2,2,4name,2,got,2,json,2,2,4');
class Level { static LOW = new Level(1); static HIGH = new Level(2); #v; constructor(v) { this.v = v; this.#v = v; } get own() { return this.#v; } set own(v) { this.#v = v; } above(o) { return this.v > o.v; } }
check('levels', `${Level.LOW.v} ${Level.HIGH.above(Level.LOW)} ${Level.LOW.own}`, '1 true 1');
if (yes) Level.LOW.own = 5;
check('levels, changed', `${new Level(runs + 5).above(Level.HIGH)} ${Level.LOW.v} ${Level.LOW.own} ${Level.HIGH.own}`, 'true 1 5 2');

// in Maps, Sets and tables
const map = new Map([ [ 'a', { n: 1 } ], [ 'b', { n: 2 } ], [ 'c', { n: 3 } ], [ 'd', { n: 4 } ] ]), key = { n: 0 };
map.get(yes ? 'b' : 'a').n = 20;
map.set('e', { n: 5 }).set('f', key);
check('map', [ ...map.values() ].map(o => o.n).join(), '1,20,3,4,5,0');
const set = new Set([ { n: 1 }, { n: 2 }, { n: 3 }, { n: 4 } ]);
let all = 0;
for (const x of set) { x.n *= 2; all += x.n; }
check('set', all, 20);
const graph = new Map(), groups = new Map();
for (let i = 0; i < 60; i++) { graph.set('n' + i, new Set([ 'n' + (i + 1) % 60, 'n' + i * 7 % 60 ])); groups.set(i, new Map([ [ 'at', i ] ])); }
let node = 'n0', steps = 0;
for (const seen = new Set(); !seen.has(node); steps++) { seen.add(node); for (const x of graph.get(node)) if (!seen.has(x)) { node = x; break; } }
graph.get('n' + (runs - runs + 5)).add('more');
groups.get(first + 3).set('at', 'text').set(7, 7);
check('maps of maps', `${steps} ${[ ...graph.get('n5') ]} ${graph.get('n6').size} ${groups.get(3).get('at')} ${groups.get(4).get('at')} ${groups.get(3).size}`, '60 n6,n35,more 2 text 4 2');
const table = {};
for (let i = 0; i < 40; i++) table['k' + i] = { i, square: i * i };
let squares = 0;
for (const k in table) squares += table[k].square;
check('table', squares + ' ' + table['k' + (runs - runs + 7)].square, '20540 49');

// methods, functions and mixed lists
const shapes = [
  { kind: 'square', side: 2, area() { return this.side ** 2; } },
  { kind: 'square', side: 3, area() { return this.side ** 2 + 0.5; } },
  { kind: 'square', side: 4, area: function () { return -this.side; } },
  { kind: 'square', side: 5, area: () => 7 }
];
check('methods', shapes.map(s => s.area()).join(), '4,9.5,-4,7');
shapes[first].area = shapes[first + 1].area;
check('methods, changed', shapes.map(s => s.area()).join(), '4.5,9.5,-4,7');
const adders = [ 1, 2, 3, 4 ].map(n => ({ n, add: x => x + n }));
check('closures', adders.map(a => a.add(a.n * runs) - a.n * runs).join(), '1,2,3,4');
const mixed = [ 1, 'a', null, undefined, { v: 1 }, { v: 2 }, [ 3 ], { v: 'x' }, { v: null }, [ 4 ], [ 'y' ], [] , true ];
check('mixed', mixed.map(x => x?.v ?? x?.[first] ?? typeof x).join(), 'number,a,object,undefined,1,2,3,x,object,4,y,object,boolean');

// objects of classes
class Point { constructor(x, y) { this.x = x; this.at = [ x, y ]; this.of = { y }; } get sum() { return this.x + this.at[1]; } }
const points = [ new Point(1, 2), new Point(3, 4), new Point(5, 6), new Point(7, 8) ];
points[first + 1].at[1] = 40;
points[first + 2].of.y = 'y';
points.push(new Point(runs, 0));
check('points', points.map(p => p.sum + (p.of.y + '')).slice(0, 4).join(), '32,434,11y,158');

// many
const many = [];
for (let i = 0; i < 3000; i++) many.push({ i, name: 'n' + i % 7, half: i / 2 });
many.push({ i: runs, name: 'last', half: 0 });
let halves = 0;
for (const m of many) if (m.name !== 'n3') halves += m.half;
check('many', halves, 1927285.5);
many.sort((a, b) => b.half - a.half || a.i - b.i);
many.splice(1, 2990, many[first + 3]);
check('many, sorted', many.slice(0, 9).map(m => m.name).join(), 'n3,n0,n1,n0,n6,n5,n4,n3,n2');
check('text', JSON.stringify(many[first + 1]) + JSON.stringify(nested[first + 3]), '{"i":2996,"name":"n0","half":1498}{"tags":["x"],"at":null,"none":[1]}');
