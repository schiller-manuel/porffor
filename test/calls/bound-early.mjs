// functions bound while a program starts, most of it known when it is compiled
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); };
const out = [];
const tell = (...a) => out.push(a.map(x => typeof x === 'function' ? 'function ' + x.name : typeof x === 'object' && x !== null ? JSON.stringify(x) : String(x)).join(' '));

function plain(a, b, c) { return [ this === undefined ? 'none' : this?.tag ?? typeof this, a, b, c ]; }
function counted() { return [ this?.tag, arguments.length, [].slice.call(arguments).join('|') ]; }
function rest(a, ...more) { return [ this?.tag, a, more.length, more ]; }
const arrow = (a, b) => [ a, b ];
const T = { tag: 'T' }, V = { tag: 'V' };

const p0 = plain.bind(T), p1 = plain.bind(T, 1), p2 = plain.bind(T, 1, 2), p3 = plain.bind(T, 1, 2, 3), p4 = plain.bind(T, 1, 2, 3, 4), none = plain.bind();
const c0 = counted.bind(T), c2 = counted.bind(T, 'x', undefined), r0 = rest.bind(T), r3 = rest.bind(T, 1, 2, 3), a1 = arrow.bind(null, 7);
const twice = p1.bind(V, 2), thrice = twice.bind(null, 3);

const hasOwn = Function.prototype.call.bind(Object.prototype.hasOwnProperty), slice = Function.prototype.call.bind(Array.prototype.slice), push = Function.prototype.call.bind(Array.prototype.push);
const own2 = Function.call.bind(plain), join = Function.prototype.call.bind(Array.prototype.join), upper = Function.prototype.call.bind(String.prototype.toUpperCase);
const has = Object.prototype.hasOwnProperty.bind({ a: 1 }), max = Math.max.bind(null, 3), floor = Math.floor.bind(Math);

function Point(x, y) { if (!new.target) return 'called'; this.x = x; this.y = y; }
Point.prototype.sum = function () { return this.x + this.y; };
const At1 = Point.bind(null, 1);
class Named { constructor(name, ...more) { this.name = name; this.more = more; } hi() { return 'hi ' + this.name + this.more.length; } static make(n) { return new this(n); } }
const Bob = Named.bind(null, 'Bob'), make = Named.make.bind(Named, 'made');

class Handler {
  constructor(id) { this.id = id; this.on = this.on.bind(this); this.off = this.off.bind(this, 'off'); }
  on(e) { return this.id + ':' + e; }
  off(how, e) { return this.id + ':' + how + ':' + e; }
}
const h = new Handler('h1'), h2 = new Handler('h2');

// as bundlers make modules
const toModule = mod => {
  const to = {};
  for (const key of Object.getOwnPropertyNames(mod)) if (!Object.prototype.hasOwnProperty.call(to, key)) Object.defineProperty(to, key, { get: read.bind(mod, key), enumerable: true });
  return to;
};
function read(key) { return this[key]; }
const mod = { one: 1, two: () => 2, three: 'three' }, copy = toModule(mod);

function all() {
  tell(p0(1, 2, 3), p1(2, 3), p2(3), p3(), p4(9), none(1));
  tell(p0(), p1(), p2(), p1(2, 3, 4, 5));
  tell(c0(), c0(1), c0(1, 2, 3), c2(), c2('y'), c2('y', undefined));
  tell(r0(), r0(1), r0(1, 2), r3(), r3(4, 5), a1(8), a1());
  tell(twice(3), thrice(), thrice(4));
  for (const f of [ plain, p0, p1, p2, p3, p4, none, c0, c2, r0, r3, a1, twice, thrice, At1, Bob, has, max, h.on, h.off ]) tell(f.name, f.length, 'prototype' in f, Object.prototype.hasOwnProperty.call(f, 'prototype'), typeof f);
  tell(hasOwn({ a: 1 }, 'a'), hasOwn({ a: 1 }, 'b'), slice([ 1, 2, 3 ], 1), slice([ 1, 2, 3 ]), slice([ 1, 2, 3 ], 0, 2), own2(T, 1, 2), join([ 1, 2 ], '-'), upper('abc'));
  const l = [ 1 ]; push(l, 2, 3); push(l, 4); tell(l, has('a'), has('b'), max(1), max(5, 9), max(), floor(2.7));
  const a = new At1(2), b = new At1(5);
  tell(a, a.sum(), b.sum(), a instanceof Point, a.constructor === Point, At1(3));
  const n = new Bob(1, 2), m = make();
  tell(n, n.hi(), n instanceof Named, m, m instanceof Named, m.hi());
  try { Bob(); tell('no error'); } catch (e) { tell(e.name); }
  try { new a1(); tell('no error'); } catch (e) { tell(e.name); }
  try { Function.prototype.bind.call({}, 1); tell('no error'); } catch (e) { tell(e.name); }
  const { on, off } = h;
  tell(on('x'), off('y'), h2.on('z'), h2.off('w'), on === h.on, h.on === h2.on, Object.keys(h));
  tell(copy.one, copy.two(), copy.three, Object.keys(copy), Object.getOwnPropertyDescriptor(copy, 'one').get.name);
  tell([ 1, 2, 3 ].map(p1).length, [ 3, 1, 2 ].map(arrow.bind(null, 'k')));
}
all();
mod.one = 11; mod.three += '!'; T.tag = 'T2'; h.id = 'h3';
all();
try { class More extends At1 { constructor(y) { super(y); } } tell(new More(4)); } catch (e) { tell(e.name); }
tell(Reflect.construct(At1, [ 9 ], Named) instanceof Named, Reflect.apply(p1, null, [ 5, 6 ]), Reflect.construct(Point, [ 1, 2 ]).sum());
for (const x of out) say(x);

const want = [
  '["T",1,2,3] ["T",1,2,3] ["T",1,2,3] ["T",1,2,3] ["T",1,2,3] ["none",1,null,null]',
  '["T",null,null,null] ["T",1,null,null] ["T",1,2,null] ["T",1,2,3]',
  '["T",0,""] ["T",1,"1"] ["T",3,"1|2|3"] ["T",2,"x|"] ["T",3,"x||y"] ["T",4,"x||y|"]',
  '["T",null,0,[]] ["T",1,0,[]] ["T",1,1,[2]] ["T",1,2,[2,3]] ["T",1,4,[2,3,4,5]] [7,8] [7,null]',
  '["T",1,2,3] ["T",1,2,3] ["T",1,2,3]',
  'plain 3 true true function',
  'bound plain 3 false false function',
  'bound plain 2 false false function',
  'bound plain 1 false false function',
  'bound plain 0 false false function',
  'bound plain 0 false false function',
  'bound plain 3 false false function',
  'bound counted 0 false false function',
  'bound counted 0 false false function',
  'bound rest 1 false false function',
  'bound rest 0 false false function',
  'bound arrow 1 false false function',
  'bound bound plain 1 false false function',
  'bound bound bound plain 0 false false function',
  'bound Point 1 false false function',
  'bound Named 0 false false function',
  'bound hasOwnProperty 1 false false function',
  'bound max 1 false false function',
  'bound on 1 false false function',
  'bound off 1 false false function',
  'true false [2,3] [1,2,3] [1,2] ["T",1,2,null] 1-2 ABC',
  '[1,2,3,4] true false 3 9 3 2',
  '{"x":1,"y":2} 3 6 true true called',
  '{"name":"Bob","more":[1,2]} hi Bob2 true {"name":"made","more":[]} true hi made0',
  'TypeError',
  'TypeError',
  'TypeError',
  'h1:x h1:off:y h2:z h2:off:w true false ["id","on","off"]',
  '1 2 three ["one","two","three"] bound read',
  '3 [["k",3],["k",1],["k",2]]',
  '["T2",1,2,3] ["T2",1,2,3] ["T2",1,2,3] ["T2",1,2,3] ["T2",1,2,3] ["none",1,null,null]',
  '["T2",null,null,null] ["T2",1,null,null] ["T2",1,2,null] ["T2",1,2,3]',
  '["T2",0,""] ["T2",1,"1"] ["T2",3,"1|2|3"] ["T2",2,"x|"] ["T2",3,"x||y"] ["T2",4,"x||y|"]',
  '["T2",null,0,[]] ["T2",1,0,[]] ["T2",1,1,[2]] ["T2",1,2,[2,3]] ["T2",1,4,[2,3,4,5]] [7,8] [7,null]',
  '["T2",1,2,3] ["T2",1,2,3] ["T2",1,2,3]',
  'plain 3 true true function',
  'bound plain 3 false false function',
  'bound plain 2 false false function',
  'bound plain 1 false false function',
  'bound plain 0 false false function',
  'bound plain 0 false false function',
  'bound plain 3 false false function',
  'bound counted 0 false false function',
  'bound counted 0 false false function',
  'bound rest 1 false false function',
  'bound rest 0 false false function',
  'bound arrow 1 false false function',
  'bound bound plain 1 false false function',
  'bound bound bound plain 0 false false function',
  'bound Point 1 false false function',
  'bound Named 0 false false function',
  'bound hasOwnProperty 1 false false function',
  'bound max 1 false false function',
  'bound on 1 false false function',
  'bound off 1 false false function',
  'true false [2,3] [1,2,3] [1,2] ["T2",1,2,null] 1-2 ABC',
  '[1,2,3,4] true false 3 9 3 2',
  '{"x":1,"y":2} 3 6 true true called',
  '{"name":"Bob","more":[1,2]} hi Bob2 true {"name":"made","more":[]} true hi made0',
  'TypeError',
  'TypeError',
  'TypeError',
  'h3:x h3:off:y h2:z h2:off:w true false ["id","on","off"]',
  '11 2 three! ["one","two","three"] bound read',
  '3 [["k",3],["k",1],["k",2]]',
  'TypeError',
  'true ["T2",1,5,6] 3'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
