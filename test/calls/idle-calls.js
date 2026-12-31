// calls nobody needs the result of still do what they do besides
const later = process.argv.length > 100;
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${actual}, not ${expected}`); };
const failure = f => { try { f(); } catch (e) { return e.constructor.name; } return 'nothing'; };
let asked = 0;
const noted = { get size() { asked++; return 1; }, valueOf() { asked++; return 1; }, toString() { asked++; return 'x'; } };
const list = [ later ? noted : null, noted, new Proxy({}, { get() { asked++; }, has() { asked++; return true; }, getPrototypeOf() { asked++; return null; } }) ];
const [ nothing, some, proxy ] = later ? [ list, list, list ] : list;

const isObject = v => typeof v === 'object' && v !== null;
const size = v => v.size;
const sum = (a, b) => a + b;
const below = (a, b) => a < b;
const has = (o, key) => key in o;
const isOne = (v, of) => v instanceof of;
const text = v => `${v}`;
const first = ([ a ]) => 0;
const named = ({ a }) => 0;
const given = (a = missing()) => 0;
const early = () => soon;
const deep = v => v.a.b;
const at = (v, n) => v.at(n);
const own = function () { 'use strict'; return this.size; };
class Shape { constructor(v) { this.v = v; } }
async function start(v) { asked += v; }

// one that does nothing, for comparison
isObject(some);
isObject(nothing);
check(asked, 0, 'only looked');

size(some);
check(asked, 1, 'a getter');
size(proxy);
check(asked, 2, 'a trap');
sum(some, 1);
check(asked, 3, 'an operand');
below(some, 1);
check(asked, 4, 'something compared');
has(proxy, 'a');
check(asked, 5, 'in');
isOne(proxy, Shape);
check(asked, 6, 'instanceof');
text(some);
check(asked, 7, 'a text');
own.call(some);
check(asked, 8, 'this');
start(1);
check(asked, 9, 'an async function');

check(failure(() => { size(nothing); }), 'TypeError', 'a field of null');
check(failure(() => { size(undefined); }), 'TypeError', 'a field of undefined');
check(failure(() => { deep({}); }), 'TypeError', 'a field of a field');
check(failure(() => { at(undefined, 1); }), 'TypeError', 'a method of undefined');
check(failure(() => { at(nothing, 1); }), 'TypeError', 'a method of null');
check(failure(() => { at({}, 1); }), 'TypeError', 'a method that is not there');
check(failure(() => { has(1, 'a'); }), 'TypeError', 'in a number');
check(failure(() => { isOne(some, 1); }), 'TypeError', 'instanceof a number');
check(failure(() => { isOne(some, {}); }), 'TypeError', 'instanceof an object');
check(failure(() => { text(Symbol()); }), 'TypeError', 'a symbol as text');
check(failure(() => { sum(1n, 1); }), 'TypeError', 'a big integer and a number');
check(failure(() => { first(nothing); }), 'TypeError', 'a list of null');
check(failure(() => { first({}); }), 'TypeError', 'a list of an object');
check(failure(() => { named(nothing); }), 'TypeError', 'names of null');
check(failure(() => { given(); }), 'ReferenceError', 'what is given');
check(failure(() => { early(); }), 'ReferenceError', 'too early');
check(failure(() => { own(); }), 'TypeError', 'no this');
check(failure(() => { Shape(1); }), 'TypeError', 'a class');
check(failure(() => { nothing(1); }), 'TypeError', 'null called');
let soon = 1;
early();

// and what looks at things that are changed later sees them as they are
const box = { v: later ? null : 1 }, isBoxed = () => box.v !== null && typeof box.v.at !== 'function';
isBoxed();
box.v = null;
check(isBoxed(), false, 'changed');
