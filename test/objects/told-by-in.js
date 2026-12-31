// whether something has a property tells what it can be
const later = process.argv.length > 100, one = later ? 7 : 1;
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${String(actual)}, not ${String(expected)}`); };
const tag = Symbol('tag');
class A { constructor(v) { this.kind = 'a'; this.v = v; } }
class B extends A { get size() { return this.v; } }
class C { get [tag]() { return 'C' + one; } }
function F() {}
F.kind = 'f'; F.v = 3 * one;
const text = x => Array.isArray(x) ? `[${x.map(text)}]` : typeof x === 'object' && x ? `{${Object.keys(x)}}` : typeof x === 'function' ? 'F' : String(x);
const all = (f, list) => list.map(x => { try { return text(f(x)); } catch (e) { return e.name; } }).join(' ');
const objects = f => all(f, [ new A(one), new B(2 * one), new C(), { v: 4 * one }, { kind: undefined, v: 5 * one }, { __proto__: { kind: one }, v: 6 }, { __proto__: null, v: 7 * one }, { __proto__: null, kind: one }, { [tag]: one, v: 8 }, { [tag]: undefined } ]);
const others = f => all(f, [ new A(one), [ one, 2 ], F, 'text' + one, later ? 'x' : '', 5 * one, !later, null, undefined, new Map([ [ one, 2 ] ]), new Date(0), /x/g, new Error('e'), new Uint8Array(3), Promise.resolve(one) ]);

check(objects(x => 'kind' in x ? [ x.kind, x.v ] : x.v), '[a,1] [a,2] undefined 4 [undefined,5] [1,6] 7 [1,undefined] 8 undefined', 'has');
check(others(x => 'kind' in x ? [ x.kind, x.v ] : typeof x), '[a,1] object [f,3] TypeError TypeError TypeError TypeError TypeError TypeError object object object object object object', 'has, others');
check(objects(x => { if (!('kind' in x)) return [ 'no', x.v ]; return x.kind; }), 'a a [no,undefined] [no,4] undefined 1 [no,7] 1 [no,8] [no,undefined]', 'has none');
check(objects(x => 'v' in x && 'kind' in x ? x.v + 1 : x.v), '2 3 undefined 4 6 7 7 undefined 8 undefined', 'has two');
check(objects(x => tag in x ? [ x[tag], x.v ] : x.v), '1 2 [C1,undefined] 4 5 6 7 undefined [1,8] [undefined,undefined]', 'a symbol');
check(objects(x => 'size' in x ? x.size : 'none'), 'none 2 none none none none none none none none', 'a getter');
check(objects(x => 'toString' in x ? typeof x.toString : 'none'), 'function function function function function function none none function function', 'of all objects');
check(others(x => typeof x === 'object' && x !== null && 'length' in x ? x.length : typeof x), 'object 2 function string string number boolean object undefined object object object object 3 object', 'length');
check(objects(x => 'kind' in Object(x) ? [ x.kind, x.v ] : x.v), '[a,1] [a,2] undefined 4 [undefined,5] [1,6] 7 [1,undefined] 8 undefined', 'as an object');
check(others(x => 'kind' in Object(x) ? [ x.kind, x.v ] : [ typeof x, x === null, x === undefined ]), '[a,1] [object,false,false] [f,3] [string,false,false] [string,false,false] [number,false,false] [boolean,false,false] [object,true,false] [undefined,false,true] [object,false,false] [object,false,false] [object,false,false] [object,false,false] [object,false,false] [object,false,false]', 'as an object, others');
check(others(x => { if (!('kind' in Object(x))) return [ typeof x, x === null, x === undefined ]; return x.v; }), '1 [object,false,false] 3 [string,false,false] [string,false,false] [number,false,false] [boolean,false,false] [object,true,false] [undefined,false,true] [object,false,false] [object,false,false] [object,false,false] [object,false,false] [object,false,false] [object,false,false]', 'as an object, has none');
check(objects(x => tag in Object(x) ? [ x[tag], x.v ] : x.v), '1 2 [C1,undefined] 4 5 6 7 undefined [1,8] [undefined,undefined]', 'as an object, a symbol');
check(others(x => Symbol.toStringTag in Object(x) ? x[Symbol.toStringTag] : [ typeof x, x === null, x === undefined ]), '[object,false,false] [object,false,false] [function,false,false] [string,false,false] [string,false,false] [number,false,false] [boolean,false,false] [object,true,false] [undefined,false,true] Map [object,false,false] [object,false,false] [object,false,false] Uint8Array Promise', 'as an object, a symbol of the language');
check(others(x => 'length' in Object(x) ? x.length : [ typeof x, x === null, x === undefined ]), '[object,false,false] 2 0 5 0 [number,false,false] [boolean,false,false] [object,true,false] [undefined,false,true] [object,false,false] [object,false,false] [object,false,false] [object,false,false] 3 [object,false,false]', 'as an object, length');
check(others(x => 'toFixed' in Object(x) ? x.toFixed(1) : [ typeof x, x === null, x === undefined ]), '[object,false,false] [object,false,false] [function,false,false] [string,false,false] [string,false,false] 5.0 [boolean,false,false] [object,true,false] [undefined,false,true] [object,false,false] [object,false,false] [object,false,false] [object,false,false] [object,false,false] [object,false,false]', 'as an object, of numbers');
check(others(x => 'trim' in Object(x) ? x.trim() : [ typeof x, x === null, x === undefined ]), '[object,false,false] [object,false,false] [function,false,false] text1  [number,false,false] [boolean,false,false] [object,true,false] [undefined,false,true] [object,false,false] [object,false,false] [object,false,false] [object,false,false] [object,false,false] [object,false,false]', 'as an object, of texts');
check(others(x => 'toString' in Object(x) ? [ typeof x, x === null, x === undefined ] : 'none'), '[object,false,false] [object,false,false] [function,false,false] [string,false,false] [string,false,false] [number,false,false] [boolean,false,false] [object,true,false] [undefined,false,true] [object,false,false] [object,false,false] [object,false,false] [object,false,false] [object,false,false] [object,false,false]', 'as an object, of all objects');
check(objects(x => 'toString' in Object(x) ? typeof x.toString : 'none'), 'function function function function function function none none function function', 'as an object, without prototype');
check(others(x => 'constructor' in Object(x) && x ? typeof x.constructor : x), 'function function function function  function function null undefined function function function function function function', 'as an object, constructor');

// the answer stays true when the object changes, what it has doesn't
check(objects(x => { if ('kind' in x) { delete x.kind; return [ 'kind' in x, x.kind, x.v ]; } return x.v; }), '[false,undefined,1] [false,undefined,2] undefined 4 [false,undefined,5] [true,1,6] 7 [false,undefined,undefined] 8 undefined', 'deleted');
check(objects(x => { const has = 'kind' in x; x.kind = 'new'; return has ? [ x.kind, x.v ] : [ 'kind' in x, x.v ]; }), '[new,1] [new,2] [true,undefined] [true,4] [new,5] [new,6] [true,7] [new,undefined] [true,8] [true,undefined]', 'added');
check(objects(x => { if (!('extra' in x)) { x.extra = one; return 'extra' in x ? x.extra : 'none'; } return 'had'; }), '1 1 1 1 1 1 1 1 1 1', 'added inside');
check(objects(x => { let y = x; if (!('kind' in x)) y = new A(x.v); return [ y.kind, y.v ]; }), '[a,1] [a,2] [a,undefined] [a,4] [undefined,5] [1,6] [a,7] [1,undefined] [a,8] [a,undefined]', 'another variable');
check(objects(x => { const has = 'kind' in x; x = { v: 0 }; return has ? [ x.kind, x.v ] : 'none'; }), '[undefined,0] [undefined,0] none none [undefined,0] [undefined,0] none [undefined,0] none none', 'another object');
check(objects(x => { const has = 'kind' in x; if (!later) x = { v: 0 }; return has ? [ x.kind, x.v ] : 'none'; }), '[undefined,0] [undefined,0] none none [undefined,0] [undefined,0] none [undefined,0] none none', 'maybe another object');
const once = x => { const has = 'kind' in x; if (!later) x = { v: 0 }; return has ? `${x.kind},${x.v}` : 'none'; };
check(once(new A(one)), 'undefined,0', 'of one kind, another object');
check(once({ v: one }), 'none', 'of one kind, has none');
const Object2 = later ? Object : x => ({ kind: 'other' });
check(others(x => 'kind' in Object2(x) ? typeof x : 'none'), 'object object function string string number boolean object undefined object object object object object object', 'another function');
{
  const Object = x => ({ __proto__: x ?? null, own: one });
  check(objects(x => 'own' in Object(x) ? x.v : 'none'), '1 2 undefined 4 5 6 7 undefined 8 undefined', 'another Object');
}
