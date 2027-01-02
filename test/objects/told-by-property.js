// a condition on a property tells what the object it was read from can be
const later = process.argv.length > 100, one = later ? 7 : 1;
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${String(actual)}, not ${String(expected)}`); };
class A { constructor(v) { this.kind = 'a'; this.v = v; } }
class B { constructor(v) { this.w = v; this.kind = 'b'; } }
class C extends A { constructor(v) { super(v); this.kind = later ? 'a' : 'c'; } get size() { return this.v; } }
class D { get kind() { return later ? 'a' : 'd'; } }
function F() {}
F.kind = 'f'; F.v = 3 * one;
const text = x => Array.isArray(x) ? `[${x.map(text)}]` : typeof x === 'object' && x ? `{${Object.keys(x)}}` : typeof x === 'function' ? 'F' : String(x);
const all = (f, list) => list.map(x => { try { return text(f(x)); } catch (e) { return e.name; } }).join(' ');
const objects = f => all(f, [ new A(one), new B(2 * one), new C(3 * one), new D(), { kind: 'a', v: 4 * one }, { v: 5 * one }, { kind: undefined, v: 6 * one }, { kind: null }, { kind: one, v: 8 }, { kind: '1' }, { kind: 0 * one }, { kind: '' }, { kind: [ one ] }, { __proto__: { kind: 'a' }, v: 9 * one } ]);
const others = f => all(f, [ new A(one), [ one, 2 ], [], F, 'text' + one, later ? 'x' : '', 5 * one, 0 * one, !later, later, null, undefined, new Map([ [ one, 2 ] ]), new Set(), new Date(0), /x/g, new Error('e') ]);
const few = f => all(f, [ new A(one), later ? new B(one) : undefined, later ? new B(one) : null, new B(one) ]);

check(objects(x => x.kind === 'a' ? [ x.v, x.w ] : [ x.w, x.v ]), '[1,undefined] [2,undefined] [undefined,3] [undefined,undefined] [4,undefined] [undefined,5] [undefined,6] [undefined,undefined] [undefined,8] [undefined,undefined] [undefined,undefined] [undefined,undefined] [undefined,undefined] [9,undefined]', 'is');
check(others(x => x.kind === 'a' ? [ x.v, typeof x ] : typeof x), '[1,object] object object function string string number number boolean boolean TypeError TypeError object object object object object', 'is, others');
check(objects(x => { if ('b' === x.kind) return x.w; return x.v; }), '1 2 3 undefined 4 5 6 undefined 8 undefined undefined undefined undefined 9', 'the text first');
check(objects(x => { if (x.kind !== 'a') return [ x.kind, x.v ]; return x.v; }), '1 [b,undefined] [c,3] [d,undefined] 4 [undefined,5] [undefined,6] [null,undefined] [1,8] [1,undefined] [0,undefined] [,undefined] [[1],undefined] 9', 'is not');
check(others(x => { if (x.kind !== 'a') return [ typeof x, x.v ]; return x.v; }), '1 [object,undefined] [object,undefined] [function,3] [string,undefined] [string,undefined] [number,undefined] [number,undefined] [boolean,undefined] [boolean,undefined] TypeError TypeError [object,undefined] [object,undefined] [object,undefined] [object,undefined] [object,undefined]', 'is not, others');
check(objects(x => x.kind == 1 ? x.v : x.kind), 'a b c d a undefined undefined null 8 undefined 0  undefined a', 'equals a number');
check(objects(x => x.kind == null ? [ 'none', x.v ] : [ x.kind, x.v ]), '[a,1] [b,undefined] [c,3] [d,undefined] [a,4] [none,5] [none,6] [none,undefined] [1,8] [1,undefined] [0,undefined] [,undefined] [[1],undefined] [a,9]', 'is nothing');
check(others(x => x.kind == null ? typeof x : [ x.kind, x.v ]), '[a,1] object object [f,3] string string number number boolean boolean TypeError TypeError object object object object object', 'is nothing, others');
check(objects(x => { if (x.kind != null) return [ x.kind, x.w ]; return x; }), '[a,undefined] [b,2] [c,undefined] [d,undefined] [a,undefined] {v} {kind,v} {kind} [1,undefined] [1,undefined] [0,undefined] [,undefined] [[1],undefined] [a,undefined]', 'is something');
check(objects(x => { if (x.kind) return [ x.kind, x.v ]; return [ 'no', x.v ]; }), '[a,1] [b,undefined] [c,3] [d,undefined] [a,4] [no,5] [no,6] [no,undefined] [1,8] [1,undefined] [no,undefined] [no,undefined] [[1],undefined] [a,9]', 'holds');
check(others(x => { if (x.kind) return [ x.kind, x.v ]; return [ typeof x, x.v ]; }), '[a,1] [object,undefined] [object,undefined] [f,3] [string,undefined] [string,undefined] [number,undefined] [number,undefined] [boolean,undefined] [boolean,undefined] TypeError TypeError [object,undefined] [object,undefined] [object,undefined] [object,undefined] [object,undefined]', 'holds, others');
check(objects(x => { if (!x.kind) return [ 'no', x.v ]; return [ x.kind, x.w ]; }), '[a,undefined] [b,2] [c,undefined] [d,undefined] [a,undefined] [no,5] [no,6] [no,undefined] [1,undefined] [1,undefined] [no,undefined] [no,undefined] [[1],undefined] [a,undefined]', 'does not hold');
check(objects(x => x.kind && x.v ? x.v + 1 : [ x.kind, x.v ]), '2 [b,undefined] 4 [d,undefined] 5 [undefined,5] [undefined,6] [null,undefined] 9 [1,undefined] [0,undefined] [,undefined] [[1],undefined] 10', 'both');
check(objects(x => x.kind || x.v ? [ x.kind, x.v ] : typeof x), '[a,1] [b,undefined] [c,3] [d,undefined] [a,4] [undefined,5] [undefined,6] object [1,8] [1,undefined] object object [[1],undefined] [a,9]', 'one of two');
check(objects(x => typeof x.kind === 'string' ? x.kind + x.v : typeof x.kind === 'number' ? x.kind * 2 : typeof x.kind !== 'undefined' ? [ typeof x, x.kind ] : x.v), 'a1 bundefined c3 dundefined a4 5 6 [object,null] 2 1undefined 0 undefined [object,[1]] a9', 'typeof');
check(others(x => typeof x.kind === 'string' ? x.kind + x.v : typeof x), 'a1 object object f3 string string number number boolean boolean TypeError TypeError object object object object object', 'typeof, others');
check(objects(x => x.kind < 1 ? [ x.kind, x.v ] : x.kind >= 1 ? [ x.v, x.kind ] : 'neither'), 'neither neither neither neither neither neither neither [null,undefined] [8,1] [undefined,1] [0,undefined] [,undefined] [undefined,[1]] neither', 'less');
check(few(x => x?.kind === 'a' ? x.v : typeof x), '1 undefined object object', 'maybe is');
check(others(x => x?.kind === 'a' ? x.v : typeof x), '1 object object function string string number number boolean boolean object undefined object object object object object', 'maybe is, others');
check(few(x => x?.kind !== 'a' ? typeof x : x.v), '1 undefined object object', 'maybe is not');
check(few(x => x?.kind ? [ x.kind, x.v ] : x), '[a,1] undefined null [b,undefined]', 'maybe holds');
check(others(x => x?.kind ? [ x.kind, x.v ] : x == null ? x : [ typeof x, x.v ]), '[a,1] [object,undefined] [object,undefined] [f,3] [string,undefined] [string,undefined] [number,undefined] [number,undefined] [boolean,undefined] [boolean,undefined] null undefined [object,undefined] [object,undefined] [object,undefined] [object,undefined] [object,undefined]', 'maybe holds, others');
check(few(x => x?.kind === undefined ? [ typeof x, x === null, x === undefined ] : x.kind), 'a [undefined,false,true] [object,true,false] b', 'maybe has none');
check(few(x => x?.kind == null ? [ typeof x, x === null, x === undefined ] : x.kind), 'a [undefined,false,true] [object,true,false] b', 'maybe is nothing');
check(others(x => x?.kind === undefined ? [ typeof x, x === null, x === undefined ] : x.kind), 'a [object,false,false] [object,false,false] f [string,false,false] [string,false,false] [number,false,false] [number,false,false] [boolean,false,false] [boolean,false,false] [object,true,false] [undefined,false,true] [object,false,false] [object,false,false] [object,false,false] [object,false,false] [object,false,false]', 'maybe has none, others');
check(few(x => x?.kind !== undefined ? [ x.kind, x.v ] : [ typeof x, x === null, x === undefined ]), '[a,1] [undefined,false,true] [object,true,false] [b,undefined]', 'maybe has one');
check(few(x => { if (!x?.kind) return [ typeof x, x === null, x === undefined ]; return x.v; }), '1 [undefined,false,true] [object,true,false] undefined', 'maybe does not hold');
check(few(x => typeof x?.kind === 'undefined' ? [ typeof x, x === null, x === undefined ] : x.v), '1 [undefined,false,true] [object,true,false] undefined', 'maybe typeof');
check(others(x => x.length ? [ x.length, x[0] ] : [ typeof x, x.length ]), '[object,undefined] [2,1] [object,0] [function,0] [5,t] [string,0] [number,undefined] [number,undefined] [boolean,undefined] [boolean,undefined] TypeError TypeError [object,undefined] [object,undefined] [object,undefined] [object,undefined] [object,undefined]', 'length');
check(others(x => x.length === 2 ? x[1] : typeof x), 'object 2 object function string string number number boolean boolean TypeError TypeError object object object object object', 'length is');
check(others(x => x.size === 1 ? [ ...x ].length : [ typeof x, x.size ]), '[object,undefined] [object,undefined] [object,undefined] [function,undefined] [string,undefined] [string,undefined] [number,undefined] [number,undefined] [boolean,undefined] [boolean,undefined] TypeError TypeError 1 [object,0] [object,undefined] [object,undefined] [object,undefined]', 'size');
check(objects(x => x.size === 3 ? x.v : 'none'), 'none none 3 none none none none none none none none none none none', 'a getter');
check(others(x => x.source === 'x' ? x.flags : typeof x), 'object object object function string string number number boolean boolean TypeError TypeError object object object g object', 'source');
check(others(x => x.name === 'F' ? x.v : x.name === 'Error' ? x.message : typeof x), 'object object object 3 string string number number boolean boolean TypeError TypeError object object object object e', 'name');
check(others(x => x.toFixed ? x.toFixed(2) : typeof x), 'object object object function string string 5.00 0.00 boolean boolean TypeError TypeError object object object object object', 'a method of numbers');
check(others(x => x?.map ? x.map(y => y + 1) : typeof x), 'object [2,3] [] function string string number number boolean boolean object undefined object object object object object', 'a method of arrays');

const which = x => { switch (x.kind) { case 'a': return x.v; case 'b': return x.w; case 'c': case 'd': return [ x.v, x.kind ]; case undefined: return typeof x; case null: return 'null'; case 0: case 1: return x.v; default: return x.kind; } };
const through = x => { let r = ''; switch (x.kind) { case 'a': r += x.v; case 'b': r += x.w; break; default: r += typeof x; case 'c': r += x.v; } return r; };
const maybe = x => { switch (x?.kind) { case 'a': return x.v; case undefined: return typeof x; default: return x.w; } };
check(objects(which), '1 2 [3,c] [undefined,d] 4 object object null 8 1 undefined  [1] 9', 'switch');
check(others(which), '1 object object f string string number number boolean boolean TypeError TypeError object object object object object', 'switch, others');
check(objects(through), '1undefined 2 3 objectundefined 4undefined object5 object6 objectundefined object8 objectundefined objectundefined objectundefined objectundefined 9undefined', 'falling through');
check(others(through), '1undefined objectundefined objectundefined function3 stringundefined stringundefined numberundefined numberundefined booleanundefined booleanundefined TypeError TypeError objectundefined objectundefined objectundefined objectundefined objectundefined', 'falling through, others');
check(few(maybe), '1 undefined object 1', 'maybe switch');
check(others(maybe), '1 object object undefined string string number number boolean boolean object undefined object object object object object', 'maybe switch, others');

// the answer stays true when the object changes, what it has doesn't
check(objects(x => { const is = x.kind === 'a'; x.w = 'w'; try { x.kind = 'z'; } catch {} return is ? [ x.v, x.kind ] : [ x.kind, x.w ]; }), '[1,z] [z,w] [z,w] [d,w] [4,z] [z,w] [z,w] [z,w] [z,w] [z,w] [z,w] [z,w] [z,w] [9,z]', 'changed afterwards');
check(objects(x => { const k = x.kind; x.v = 'v'; if (k === 'a') return [ x.v, x.w ]; return [ k, x.v ]; }), '[v,undefined] [b,v] [c,v] [d,v] [v,undefined] [undefined,v] [undefined,v] [null,v] [1,v] [1,v] [0,v] [,v] [[1],v] [v,undefined]', 'read before');
check(objects(x => { if (x.kind === 'a') { delete x.kind; return [ x.kind, x.v ]; } return x.v; }), '[undefined,1] undefined 3 undefined [undefined,4] 5 6 undefined 8 undefined undefined undefined undefined [a,9]', 'deleted');
check(objects(x => { if (x.kind === 'a') { x.kind = later; return x.kind === 'a' ? 'still' : [ x.kind, x.v ]; } return x.kind; }), '[false,1] b c d [false,4] undefined undefined null 1 1 0  [1] [false,9]', 'no longer');
check(objects(x => { let n = 0; while (x.kind === 'a' && n < 3) x = { kind: n++ < 1 ? 'a' : 'e', v: x.v + 1 }; return [ n, x.v ]; }), '[2,3] [0,undefined] [0,3] [0,undefined] [2,6] [0,5] [0,6] [0,undefined] [0,8] [0,undefined] [0,undefined] [0,undefined] [0,undefined] [2,11]', 'in a loop');
check(objects(x => { let y = x; if (x.kind === 'a') y = new B(x.v); return y.kind === 'b' ? y.w : y.v; }), '1 2 3 undefined 4 5 6 undefined 8 undefined undefined undefined undefined 9', 'another variable');
check(objects(x => { const is = x.kind === 'a'; x = { kind: 'new', w: 0 }; return is ? [ x.kind, x.v, x.w ] : x.kind; }), '[new,undefined,0] new new new [new,undefined,0] new new new new new new new new [new,undefined,0]', 'another object later');
check(objects(x => { const is = x.kind === 'a'; if (!later) x = { kind: 'new', w: 0 }; return is ? [ x.kind, x.v, x.w ] : x.kind; }), '[new,undefined,0] new new new [new,undefined,0] new new new new new new new new [new,undefined,0]', 'maybe another object');
check(objects(x => { const is = x.kind === 'a'; let r = ''; for (let i = 0; i < 2; i++) { if (is) r += x.kind + x.v; x = { kind: 'new', w: i }; } return r; }), 'a1newundefined    a4newundefined         a9newundefined', 'another object in the next round');
check(objects(x => { const is = x?.kind === 'a'; if (x.v === 4) x.w = 5; return is ? [ x.v, x.w ] : x.kind; }), '[1,undefined] b c d [4,5] undefined undefined null 1 1 0  [1] [9,undefined]', 'asked later');
check(objects(x => { const k = x.kind; x = { kind: 'new', v: 0 }; return k === 'a' ? [ x.kind, x.v ] : x.kind; }), '[new,0] new new new [new,0] new new new new new new new new [new,0]', 'another object');
