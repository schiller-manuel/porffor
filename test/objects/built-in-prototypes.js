
// Array.prototype is an array itself, String.prototype a text, Number.prototype 0, Boolean.prototype false, and Function.prototype a function that does nothing
const check = (name, got, want) => { if (String(got) !== String(want)) throw new Error(`${name}: got ${got}, want ${want}`); };
const unknown = x => process.argv.length > 90 ? null : x;
const tag = x => Object.prototype.toString.call(x), kinds = [ Array, String, Number, Boolean, Function, Object, Date, RegExp, Error ];

check('tags', kinds.map(f => tag(f.prototype).slice(8, -1)), 'Array,String,Number,Boolean,Function,Object,Object,Object,Object');
check('tags, known', [ tag(Array.prototype), tag(String.prototype), tag(Boolean.prototype) ], '[object Array],[object String],[object Boolean]');
check('tags below them', kinds.slice(0, 5).map(f => tag(Object.create(f.prototype)).slice(8, -1)), 'Object,Object,Object,Object,Object');

check('isArray', kinds.map(f => Array.isArray(f.prototype)), 'true,false,false,false,false,false,false,false,false');
check('isArray, known', [ Array.isArray(Array.prototype), Array.isArray(Object.create(Array.prototype)), Array.isArray(Object.getPrototypeOf(unknown([ 1 ]))) ], 'true,false,true');
const isList = x => { const yes = Array.isArray(x); return yes; }, which = x => isList(x) ? 'list' : 'other';
check('isArray, asked by a function', [ Array.prototype, [ 1 ], {}, Object.prototype, () => 1 ].map(which).concat(which(Array.prototype), which(String.prototype)), 'list,list,other,other,other,list,other');
check('concat', JSON.stringify([ unknown(Array.prototype).concat(1), [ 1 ].concat(unknown(Array.prototype), 2) ]), '[[1],[1,2]]');

const text = unknown(String.prototype), length = Object.getOwnPropertyDescriptor(text, 'length');
check('text', [ text.length, String.prototype.length, text + 'x', `${text.valueOf()}y`, 'length' in text ], '0,0,x,y,true');
check('its length', [ length.value, length.writable, length.enumerable, length.configurable ], '0,false,false,false');
check('its length stays', (() => { 'use strict'; try { text.length = 5; } catch (e) { return `${e.name} ${text.length}`; } })(), 'TypeError 0');

const number = unknown(Number.prototype), boolean = unknown(Boolean.prototype);
check('number', [ number.valueOf(), number + 1, number.toString(), number.toFixed(1) ], '0,1,0,0.0');
check('boolean', [ boolean.valueOf(), String(boolean), boolean.toString(), boolean + 1, Boolean.prototype.valueOf(), Boolean.prototype.toString.call(Boolean.prototype) ], 'false,false,false,1,false,false');
const refused = (f, x) => { try { return f.call(x); } catch (e) { return e.name; } };
check('others are refused', [ {}, 'x', 1, null, Number.prototype ].flatMap(x => [ refused(Boolean.prototype.valueOf, x), refused(Boolean.prototype.toString, x) ]), Array(10).fill('TypeError'));

const nothing = unknown(Function.prototype);
const later = (x, done = Function.prototype) => done(x);
check('called', [ Function.prototype(), nothing(), nothing(1, 2, 3), nothing.call(1), nothing.apply(1, [ 2, 3 ]), nothing(...[ 1, 2, 3, 4, 5, 6 ]), Reflect.apply(nothing, null, []), later(1), later(1, x => x + 1) ], ',,,,,,,,2');
check('not with new', (() => { try { return new nothing(); } catch (e) { return e.name; } })(), 'TypeError');
// what else the value could be doesn't matter
const some = process.argv.length > 1;
const orNumber = some ? Function.prototype : 0, orFunction = some ? Function.prototype : () => 5, orObject = some ? Function.prototype : { x: 1 };
const pick = k => [ Function.prototype, () => 7, { x: 1 }, 3 ][k];
const tried = f => { try { return String(f()); } catch (e) { return e.name; } };
for (const [ name, f ] of Object.entries({ orNumber, orFunction, orObject })) check(name, [ tried(() => f()), tried(() => f.call(1)), tried(() => f.apply(1, [ 2 ])), tried(() => f.bind(1)()), typeof f ], 'undefined,undefined,undefined,undefined,function');
check('or a number', [ tried(() => orNumber()), tried(() => orNumber.call(1)), tried(() => orNumber.apply(1, [ 2 ])), tried(() => orNumber.bind(1)()), tried(() => (orNumber ?? null)?.(3)), typeof orNumber, typeof orNumber === 'function' ], 'undefined,undefined,undefined,undefined,undefined,function,true');
check('or a function', [ tried(() => orFunction()), tried(() => orFunction.call(1)), tried(() => orFunction.apply(1, [ 2 ])), typeof orFunction, typeof orFunction === 'object' ], 'undefined,undefined,undefined,function,false');
check('or an object', [ tried(() => orObject()), tried(() => orObject.call(1)), tried(() => orObject.apply(1, [ 2 ])), typeof orObject, typeof orObject !== 'function' ], 'undefined,undefined,undefined,function,false');
check('any of them', [ 0, 1, 2, 3 ].map(k => { const f = pick(k * +some); return [ tried(() => f()), tried(() => f.call(1)), tried(() => f.apply(1, [])), typeof f ].join(' '); }), 'undefined undefined undefined function,7 7 7 function,TypeError TypeError TypeError object,TypeError TypeError TypeError number');
check('as a callback', [ [ 1, 2 ].map(orNumber).length, [ 1, 2 ].filter(pick(0)).length, [ 3, 4 ].find(orObject) ], '2,0,');
const { done = Function.prototype } = some ? {} : { done: 1 };
check('as a default', [ done(1), typeof done ], ',function');
console.log('fine');
