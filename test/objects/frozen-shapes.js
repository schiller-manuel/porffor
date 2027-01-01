// what is frozen stays as it was, whatever its shape was like and however often the shape was seen
const run = process.argv.length > 0;
const text = v => typeof v === 'string' ? v : JSON.stringify(v) ?? String(v);
function is(name, f, expected) {
  // more than once, for what call sites remember
  for (let i = 0; i < 3; i++) {
    let actual;
    try { actual = text(f()); } catch (e) { actual = e instanceof Error ? e.constructor.name : 'threw ' + String(e); }
    if (actual !== expected) throw new Error(name + ': got ' + actual + ', expected ' + expected);
  }
}
const S = Symbol('s');
const flags = o => Reflect.ownKeys(o).map(k => { const d = Reflect.getOwnPropertyDescriptor(o, k); return String(k) + ('value' in d ? '=' + typeof d.value : ' ' + typeof d.get + ' ' + typeof d.set) + ' ' + (d.writable ? 'w' : '') + (d.enumerable ? 'e' : '') + (d.configurable ? 'c' : ''); }).join(', ');
const state = o => [ Object.isFrozen(o) && 'frozen', Object.isSealed(o) && 'sealed', Object.isExtensible(o) && 'open' ].filter(x => x).join(' ') || 'closed';
const writes = [ o => { 'use strict'; o.a = 5; }, o => { 'use strict'; o.fresh = 5; }, o => { 'use strict'; delete o.a; }, o => { 'use strict'; o[0] = 1; }, o => { 'use strict'; o[S] = 1; }, o => { 'use strict'; Object.setPrototypeOf(o, {}); }, o => { 'use strict'; Object.defineProperty(o, 'a', { value: 7 }); } ];
const refused = o => writes.map(f => { try { f(o); return 'done'; } catch (e) { return e.constructor === TypeError ? 'no' : e.constructor.name; } }).join(' ');
// before, after, what can still be written, and that this changed nothing
const all = make => {
  const o = run ? make() : null, before = state(o);
  if (Object.freeze(o) !== o) return 'another object';
  const after = state(o), have = flags(o), tried = refused(o);
  return [ before, after, have, tried, flags(o) === have && state(o) === after && Object.freeze(o) === o ].join(' | ');
};
class A { #p = 1; constructor(x) { this.x = x; this.y = 2; } get p() { return this.#p; } set p(v) { this.#p = v; } }
class B extends A { constructor() { super(3); this.z = 4; } get w() { return this.x; } }

is('empty', () => all(() => ({})), 'open | frozen sealed |  | no no done no no no no | true');
is('one', () => all(() => ({ a: 1 })), 'open | frozen sealed | a=number e | no no no no no no no | true');
is('several', () => all(() => ({ a: 1, b: 'x', c: null })), 'open | frozen sealed | a=number e, b=string e, c=object e | no no no no no no no | true');
is('accessors', () => all(() => ({ get a() { return this.b; }, set a(v) { this.b = v; }, b: 1 })), 'open | frozen sealed | a function function e, b=number e | done no no no no no no | true');
is('without a prototype', () => all(() => Object.create(null)), 'open | frozen sealed |  | no no done no no no no | true');
is('with one of its own', () => all(() => Object.create({ inherited: 1 }, { hidden: { value: 1 }, half: { value: 2, writable: true, enumerable: true } })), 'open | frozen sealed | hidden=number , half=number e | no no done no no no no | true');
is('of a class', () => all(() => new A(1)), 'open | frozen sealed | x=number e, y=number e | no no done no no no no | true');
is('of a class below', () => all(() => new B()), 'open | frozen sealed | x=number e, y=number e, z=number e | no no done no no no no | true');
is('indexes', () => all(() => ({ 1: 'one', 0: 'zero', a: 2 })), 'open | frozen sealed | 0=string e, 1=string e, a=number e | no no no no no no no | true');
is('symbols', () => all(() => ({ [S]: 1, a: 2 })), 'open | frozen sealed | a=number e, Symbol(s)=number e | no no no no no no no | true');
is('no array', () => all(() => []), 'open | frozen sealed | length=number  | no no done no no no no | true');
is('array', () => all(() => [ 1, 2 ]), 'open | frozen sealed | 0=number e, 1=number e, length=number  | no no done no no no no | true');
is('array with a hole', () => all(() => [ , 1 ]), 'open | frozen sealed | 1=number e, length=number  | no no done no no no no | true');
is('arrow', () => all(() => () => 1), 'open | frozen sealed | length=number , name=string  | no no done no no no no | true');
is('function', () => all(() => function named(a) {}), 'open | frozen sealed | length=number , name=string , prototype=object  | no no done no no no no | true');
is('map', () => all(() => new Map([ [ 1, 2 ] ])), 'open | frozen sealed |  | no no done no no no no | true');
is('date', () => all(() => new Date(0)), 'open | frozen sealed |  | no no done no no no no | true');
is('expression', () => all(() => /x/g), 'open | frozen sealed | lastIndex=number  | no no done no no no no | true');
is('after a delete', () => all(() => { const o = { a: 1, b: 2 }; delete o.a; return o; }), 'open | frozen sealed | b=number e | no no done no no no no | true');
is('another prototype', () => all(() => { const o = { a: 1 }; o.__proto__ = { b: 2 }; return o; }), 'open | frozen sealed | a=number e | no no no no no no no | true');
is('closed', () => all(() => Object.preventExtensions({ a: 1 })), 'closed | frozen sealed | a=number e | no no no no no no no | true');
is('sealed', () => all(() => Object.seal({ a: 1 })), 'sealed | frozen sealed | a=number e | no no no no no no no | true');
is('closed, empty', () => all(() => Object.preventExtensions({})), 'frozen sealed | frozen sealed |  | no no done no no no no | true');
is('closed, no prototype', () => all(() => Object.preventExtensions(Object.create(null))), 'frozen sealed | frozen sealed |  | no no done no no no no | true');
is('closed, empty with a prototype', () => all(() => Object.preventExtensions(Object.create({ q: 1 }))), 'frozen sealed | frozen sealed |  | no no done no no no no | true');
is('sealed accessor', () => all(() => Object.seal({ get a() { return 1; } })), 'frozen sealed | frozen sealed | a function undefined e | no no no no no no no | true');
is('fixed already', () => all(() => Object.defineProperty({}, 'a', { value: 1 })), 'open | frozen sealed | a=number  | no no no no no no no | true');
is('fixed and closed', () => all(() => Object.preventExtensions(Object.defineProperty({}, 'a', { value: 1 }))), 'frozen sealed | frozen sealed | a=number  | no no no no no no no | true');
is('parsed', () => all(() => JSON.parse('{"a":[1,{"b":2}],"c":{}}')), 'open | frozen sealed | a=object e, c=object e | no no no no no no no | true');
is('several, again', () => all(() => ({ a: 1, b: 'x', c: null })), 'open | frozen sealed | a=number e, b=string e, c=object e | no no no no no no no | true');
is('a dictionary', () => { const o = {}; for (let i = 0; i < 100; i++) o['k' + i] = i; const before = state(o); Object.freeze(o); return [ before, state(o), refused(o), Object.keys(o).length, o.k99 ]; }, '["open","frozen sealed","no no done no no no no",100,99]');
is('no objects', () => [ null, undefined, 1, 'x', true ].map(x => state(x) + ' ' + (Object.freeze(x) === x)), '["frozen sealed true","frozen sealed true","frozen sealed true","frozen sealed true","frozen sealed true"]');

is('private names still change', () => { const a = Object.freeze(new A(1)); a.p = 9; return [ a.p, state(a) ]; }, '[9,"frozen sealed"]');
is('as a prototype', () => { const kid = Object.create(Object.freeze({ a: 1, b: 2 })); kid.a = 2; return [ kid.a, refused(kid), flags(kid) ]; }, '[1,"no done done done done done done","0=number wec, fresh=number wec, a=number , Symbol(s)=number wec"]');
is('a prototype already', () => {
  const base = { n: 1, get twice() { return this.n * 2; } }, low = Object.create(base), read = o => [ o.n, o.twice, o.none ], out = [];
  for (let i = 0; i < 3; i++) out.push(...read(low));
  Object.freeze(base); base.n = 5; low.n = 6; low.other = 7;
  for (let i = 0; i < 3; i++) out.push(...read(low), ...read(base));
  return [ out, flags(low) ];
}, '[[1,2,null,1,2,null,1,2,null,1,2,null,1,2,null,1,2,null,1,2,null,1,2,null,1,2,null],"other=number wec"]');
is('others of the shape', () => { const p = { a: 1, b: 2 }, q = { a: 1, b: 2 }, r = { a: 1 }; Object.freeze(p); q.a = 5; q.c = 6; r.b = 3; r.a = 2; return [ p, q, r, state(p), state(q), state(r) ]; }, '[{"a":1,"b":2},{"a":5,"b":2,"c":6},{"a":2,"b":3},"frozen sealed","open","open"]');
is('one by one', () => { const out = []; for (let n = 0; n < 5; n++) { const o = {}, d = {}; for (let i = 0; i < n; i++) { o['k' + i] = i; Object.defineProperty(d, 'k' + i, { value: i, enumerable: true }); } out.push(state(o), state(Object.freeze(o)), state(d), state(Object.preventExtensions(d)), n); } return out; }, '["open","frozen sealed","open","frozen sealed",0,"open","frozen sealed","open","frozen sealed",1,"open","frozen sealed","open","frozen sealed",2,"open","frozen sealed","open","frozen sealed",3,"open","frozen sealed","open","frozen sealed",4]');
is('shapes with one more', () => { const o = Object.preventExtensions(Object.defineProperty({}, 'a', { value: 1 })), p = Object.defineProperty({ b: 1 }, 'a', { value: 1 }), q = Object.defineProperty(Object.defineProperty({}, 'a', { value: 1 }), 'b', { value: 2, writable: true }); return [ state(o), state(Object.preventExtensions(p)), state(Object.preventExtensions(q)), state(Object.defineProperty(q, 'b', { writable: false })) ]; }, '["frozen sealed","closed","sealed","frozen sealed"]');
is('many shapes', () => { let ok = 0; for (let r = 0; r < 2; r++) for (let i = 0; i < 300; i++) { const o = { t: 1 }; o['s' + i] = i; if (Object.isFrozen(o)) return i; Object.freeze(o); o.t = 2; o['s' + i] = 0; if (Object.isFrozen(o) && o.t === 1 && o['s' + i] === i) ok++; } return ok; }, '600');
is('copies are open', () => { const p = Object.freeze({ a: 1, b: 2 }), c = { ...p }, d = Object.assign({}, p), e = Object.assign(Object.create(Object.getPrototypeOf(p)), p); c.a = 7; d.a = 8; e.c = 9; return [ p, c, d, e, state(c), state(d), state(e), flags(c), flags(e) ]; }, '[{"a":1,"b":2},{"a":7,"b":2},{"a":8,"b":2},{"a":1,"b":2,"c":9},"open","open","open","a=number wec, b=number wec","a=number wec, b=number wec, c=number wec"]');
is('sealed then frozen', () => { const o = Object.seal({ a: 1, b: 2 }); o.a = 3; const first = [ state(o), refused(o) ]; return [ first, state(Object.freeze(o)), refused(o), o ]; }, '[["sealed","done no no no no no done"],"frozen sealed","no no no no no no done",{"a":7,"b":2}]');
