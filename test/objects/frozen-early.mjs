// objects closed while a program starts, most of it known when it is compiled
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); };
const out = [];
const tell = (...a) => out.push(a.map(x => typeof x === 'object' && x !== null ? JSON.stringify(x) : String(x)).join(' '));
const fails = f => { try { return f(); } catch (e) { return e.name; } };

const info = Object.freeze({ major: 1, minor: 2, tag: null, get text() { return this.major + '.' + this.minor; } });
const list = Object.freeze([ 'a', 'b', 'c' ]), empty = Object.freeze([]), nothing = Object.freeze({});
const sealed = Object.seal({ a: 1, b: 'x' }), closed = Object.preventExtensions({ a: 1, b: 'y' }), open = { a: 1 };
class Kind { constructor(name) { this.name = name; Object.freeze(this); } is(x) { return x === this.name; } }
const kinds = [ 'red', 'green', 'blue' ].map(n => new Kind(n));
class Later { constructor(n) { this.n = n; this.made = [ n ]; } twice() { return this.n * 2; } }
const later = Object.freeze(new Later(4)), usual = new Later(5);
const many = Object.freeze([ 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z', 'zz' ].map((name, i) => Object.freeze({ name, i, on: i % 2 === 0 })));
const rows = [ [ 1, 2 ], [ 3 ], [], [ 4, 5, 6 ], [ 7 ], [ 8 ], [ 9 ], [ 10 ], [ 11 ], [ 12 ], [ 13 ], [ 14 ] ].map(x => Object.freeze(x));
const Enum = Object.freeze({ A: 'a', B: 'b', C: 'c', of(x) { return Object.keys(this).find(k => this[k] === x); } });
const nested = Object.freeze({ inner: { n: 1 }, list: [ 1, 2 ] });
function fn(a) { return a; }
fn.extra = 1;
Object.freeze(fn);
const base = Object.freeze({ hi() { return 'hi ' + this.who; } }), child = Object.create(base);
child.who = 'child';
const early = [ info, list, empty, nothing, sealed, closed, open, kinds[0], later, usual, many[1], rows[1], fn, 5, 'x', null ].map(x => [ Object.isFrozen(x), Object.isSealed(x), Object.isExtensible(x) ].map(Number).join('')).join(' ');
const again = Object.freeze(info) === info && Object.seal(list) === list;

const states = () => [ info, list, empty, nothing, sealed, closed, open, kinds[0], later, usual, many[1], rows[1], fn, 5, 'x', null ].map(x => [ Object.isFrozen(x), Object.isSealed(x), Object.isExtensible(x) ].map(Number).join('')).join(' ');
function all(n) {
  tell(early, again, states());
  tell(info.text, info.major + n, info.tag, list, list.length, list[n], Object.keys(info), Object.getOwnPropertyDescriptor(info, 'major'), Object.getOwnPropertyDescriptor(list, 0));
  tell(fails(() => { info.major = 5; return 'set'; }), fails(() => { info.more = 5; return 'added'; }), fails(() => { delete info.minor; return 'deleted'; }), fails(() => { info.text = 1; return 'set'; }), info.major, info.minor);
  tell(fails(() => list.push('d')), fails(() => { list[0] = 'z'; return 'set'; }), fails(() => { list.length = 0; return 'cut'; }), fails(() => list.sort()), fails(() => list.pop()), fails(() => { list[7] = 1; return 'added'; }), list.join(), list.slice().reverse().join(), list.concat('d').length);
  tell(fails(() => { sealed.a += n; return sealed.a; }), fails(() => { sealed.c = 1; return 'added'; }), fails(() => { delete sealed.b; return 'deleted'; }), sealed);
  tell(fails(() => { closed.a += n; return closed.a; }), fails(() => { closed.c = 1; return 'added'; }), fails(() => { delete closed.b; return 'deleted'; }), closed);
  open.a += n; open['k' + n] = n; tell(open);
  for (const k of kinds) tell(k.name, k.is('green'), k instanceof Kind, fails(() => { k.name = 'black'; return 'set'; }), fails(() => { k.other = 1; return 'added'; }), k);
  tell(later.n, later.twice(), later.made.push(n), later.made, later instanceof Later, fails(() => { later.n = 9; return 'set'; }), usual.twice(), fails(() => { usual.n += n; usual.z = n; return usual.n; }), usual);
  tell(many.length, many.filter(x => x.on).map(x => x.name).join(''), many[n].i, fails(() => { many[2].name = 'no'; return 'set'; }), many[2], fails(() => many.push(1)));
  tell(rows.map(x => x.length).join(), rows.flat().reduce((a, b) => a + b, 0), fails(() => rows[0].push(1)), fails(() => { rows[2][0] = 1; return 'set'; }), rows.push([ n ]), rows[3]);
  tell(Enum.A, Enum.of('b'), Enum[[ 'A', 'B', 'C' ][n]], Object.values(Enum).length, fails(() => { Enum.A = 1; return 'set'; }), Object.entries(Enum).slice(0, 3));
  nested.inner.n += n; nested.list.push(n); tell(nested, fails(() => { nested.inner = 1; return 'set'; }), { ...nested, more: 1 });
  tell(fn(n), fn.extra, fails(() => { fn.extra = 2; return 'set'; }), fails(() => { fn.y = 2; return 'added'; }), fn.name, fn.length, typeof fn.prototype);
  tell(child.hi(), fails(() => { child.hi = 1; return 'set'; }), Object.keys(child), fails(() => { base.x = 1; return 'added'; }), Object.assign({}, info), JSON.stringify(info));
  const o = Object.freeze({ n, deep: { n } }), k = new Kind('at ' + n);
  tell(o, Object.isFrozen(o), Object.isFrozen(o.deep), fails(() => { o.n = 1; return 'set'; }), k, Object.isFrozen(k), fails(() => { k.name = 1; return 'set'; }));
}
all(1);
all(2);
for (const x of out) say(x);

const want = [
  '110 110 110 110 010 000 001 110 110 001 110 110 110 110 110 110 true 110 110 110 110 010 000 001 110 110 001 110 110 110 110 110 110',
  '1.2 2 null ["a","b","c"] 3 b ["major","minor","tag","text"] {"value":1,"writable":false,"enumerable":true,"configurable":false} {"value":"a","writable":false,"enumerable":true,"configurable":false}',
  'TypeError TypeError TypeError TypeError 1 2',
  'TypeError TypeError TypeError TypeError TypeError TypeError a,b,c c,b,a 4',
  '2 TypeError TypeError {"a":2,"b":"x"}',
  '2 TypeError deleted {"a":2}',
  '{"a":2,"k1":1}',
  'red false true TypeError TypeError {"name":"red"}',
  'green true true TypeError TypeError {"name":"green"}',
  'blue false true TypeError TypeError {"name":"blue"}',
  '4 8 2 [4,1] true TypeError 10 6 {"n":6,"made":[5],"z":1}',
  '12 prtvxz 1 TypeError {"name":"r","i":2,"on":true} TypeError',
  '2,1,0,3,1,1,1,1,1,1,1,1 105 TypeError TypeError 13 [4,5,6]',
  'a B b 4 TypeError [["A","a"],["B","b"],["C","c"]]',
  '{"inner":{"n":2},"list":[1,2,1]} TypeError {"inner":{"n":2},"list":[1,2,1],"more":1}',
  '1 1 TypeError TypeError fn 1 object',
  'hi child TypeError ["who"] TypeError {"major":1,"minor":2,"tag":null,"text":"1.2"} {"major":1,"minor":2,"tag":null,"text":"1.2"}',
  '{"n":1,"deep":{"n":1}} true false TypeError {"name":"at 1"} true TypeError',
  '110 110 110 110 010 000 001 110 110 001 110 110 110 110 110 110 true 110 110 110 110 010 000 001 110 110 001 110 110 110 110 110 110',
  '1.2 3 null ["a","b","c"] 3 c ["major","minor","tag","text"] {"value":1,"writable":false,"enumerable":true,"configurable":false} {"value":"a","writable":false,"enumerable":true,"configurable":false}',
  'TypeError TypeError TypeError TypeError 1 2',
  'TypeError TypeError TypeError TypeError TypeError TypeError a,b,c c,b,a 4',
  '4 TypeError TypeError {"a":4,"b":"x"}',
  '4 TypeError deleted {"a":4}',
  '{"a":4,"k1":1,"k2":2}',
  'red false true TypeError TypeError {"name":"red"}',
  'green true true TypeError TypeError {"name":"green"}',
  'blue false true TypeError TypeError {"name":"blue"}',
  '4 8 3 [4,1,2] true TypeError 12 8 {"n":8,"made":[5],"z":2}',
  '12 prtvxz 2 TypeError {"name":"r","i":2,"on":true} TypeError',
  '2,1,0,3,1,1,1,1,1,1,1,1,1 106 TypeError TypeError 14 [4,5,6]',
  'a B c 4 TypeError [["A","a"],["B","b"],["C","c"]]',
  '{"inner":{"n":4},"list":[1,2,1,2]} TypeError {"inner":{"n":4},"list":[1,2,1,2],"more":1}',
  '2 1 TypeError TypeError fn 1 object',
  'hi child TypeError ["who"] TypeError {"major":1,"minor":2,"tag":null,"text":"1.2"} {"major":1,"minor":2,"tag":null,"text":"1.2"}',
  '{"n":2,"deep":{"n":2}} true false TypeError {"name":"at 2"} true TypeError'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
