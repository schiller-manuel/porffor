// arguments objects that are kept, passed on and looked at in other functions
'use strict';
const check = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${got} instead of ${want}`); };
const none = process.argv.length > 90 ? 5 : 0, text = x => JSON.stringify(x, (k, v) => typeof v === 'bigint' ? v + 'n' : Object.is(v, -0) ? '-0' : v === undefined ? 'undefined' : v);
const list = x => text(Array.prototype.slice.call(x));

// what is in them keeps its type
class Point { constructor(x, y) { this.x = x; this.y = y; } size() { return this.x * this.y; } }
const sum = l => { let n = 0; for (let k = 0; k < l.length; k++) n += l[k].size(); return n; };
function sizes() { return sum(arguments); }
check(sizes(new Point(1, 2), new Point(3, 4 + none)), 14, 'objects');
check(sizes(), 0, 'none');
const kept = [];
function keep() { kept.push(arguments); return arguments; }
check(keep(1, 'a') === kept[0], true, 'the same one');
check(keep(1, 'a') === kept[0], false, 'another one');
check(kept.map(x => x.length + ':' + x[none] + x[none + 1]).join(), '2:1a,2:1a', 'kept');

// passed on by another function
const apply = (self, name, args) => self[name].apply(self, args);
const words = { filter() { return apply([ 'one', 'two', 'three' ], 'filter', arguments); }, slice() { return apply([ 1, 2, 3, 4 ], 'slice', arguments); }, push() { const to = [ 1 ]; apply(to, 'push', arguments); return to; } };
check(words.filter(x => x.includes('o')).join(), 'one,two', 'filter');
check(words.slice(1 + none, 3).join(), '2,3', 'slice');
check(words.slice().join(), '1,2,3,4', 'slice without any');
check(words.push('a', new Point(1, 2), none).length, 4, 'push');
const all = function () { return [ ...arguments ].concat(Array.from(arguments)); };
check(text(all(1, 'b', null)), '[1,"b",null,1,"b",null]', 'spread');
const outer = function () { const inner = function () { return list(arguments); }; return inner.apply(this, arguments) + inner(...arguments, 9) + inner(arguments.length); };
check(outer(1, 2), '[1,2][1,2,9][2]', 'one in another');
check(function () { return (() => (() => arguments)())(); }(4, 5)[1], 5, 'in arrow functions');

// more and fewer than there are parameters
function three(a, b, c) { return list(arguments) + [ a, b, c ].map(String); }
check(three(), '[]undefined,undefined,undefined', 'fewer');
check(three(1), '[1]1,undefined,undefined', 'one of three');
check(three(1, undefined, 'c', { d: 1 }), '[1,"undefined","c",{"d":1}]1,undefined,c', 'more');
function some(a, ...more) { return list(arguments) + list(more); }
check(some(1), '[1][]', 'without the rest');
check(some(1, 2.5, 'x'), '[1,2.5,"x"][2.5,"x"]', 'with the rest');
function preset(a = 'z', b = arguments.length) { return a + b + list(arguments); }
check(preset(undefined), 'z1["undefined"]', 'defaults');

// changed
const put = (l, k, v) => { l[k] = v; };
function changed() { const n = arguments.length; put(arguments, none, 'new'); arguments[1] = -0; return n + list(arguments); }
check(changed(1, 2, 3), '3["new","-0",3]', 'written to');
function past(k) { arguments[k] = 'past'; return arguments.length + ':' + arguments[k] + ':' + Object.keys(arguments); }
check(past(3), '1:past:0,3', 'past the end');
check(past(0), '1:past:0', 'before the end');
function named() { arguments.of = 'name'; return arguments.of + arguments.length; }
check(named(1), 'name1', 'a name');
function removed() { delete arguments[none]; return (0 in arguments) + ':' + arguments.length + arguments[1]; }
check(removed(1, 2), 'false:22', 'removed');

// called by others
const calls = [];
[ 'x', 'y' ].forEach(function () { calls.push(arguments); });
check(calls.map(x => x[0] + x[1] + x[2].length).join(), 'x02,y12', 'by the language');
[ 3, 1 ].sort(function (a, b) { check(arguments.length, 2, 'sorted'); return arguments[0] - arguments[1]; });
const seen = function () { return this + list(arguments); };
check(seen.bind('t', 1).call(null, 2, 'c'), 't[1,2,"c"]', 'bound');
check(Reflect.apply(seen, 'u', { length: 2, 0: none, 1: 'b' }), 'u[0,"b"]', 'Reflect.apply');
check('a-b'.replace(/(\w)-(\w)/, function () { return list(arguments); }), '["a-b","a","b",0,"a-b"]', 'replacer');
const tag = function (parts) { return parts.join('_') + list(arguments).length; };
check(tag`a${1}b${2n}`, 'a_b_' + '[["a","b",""],1,"2n"]'.length, 'template');
const from = JSON.parse('{ "l": [ 1, "two", [ 3 ], null ] }').l;
check(seen.apply('v', from), 'v[1,"two",[3],null]', 'unknown values');
check(seen.apply('w', null), 'w[]', 'no list');
const names = { get a() { return arguments.length; }, set a(v) { calls.push(arguments); } };
names.a = 'given';
check(names.a + calls.at(-1)[0], '0given', 'getters and setters');

// constructors, functions that wait
class Base { constructor() { this.given = arguments; } }
class Derived extends Base { constructor(a) { super(...arguments, a); } }
check(list(new Derived(1, 'b').given), '[1,"b",1]', 'constructors');
check(list(Reflect.construct(Base, [ none, 'c' ]).given), '[0,"c"]', 'Reflect.construct');
function* each() { for (let k = 0; k < arguments.length; k++) yield arguments[k]; yield arguments; }
const steps = [ ...each('a', none + 1) ];
check(steps[0] + steps[1] + list(steps[2]), 'a1["a",1]', 'generators');
const later = async function () { const n = arguments.length; await null; return n + list(arguments); };

// one object, whoever calls and however often it is mentioned
const same = function (a) { put(arguments, none, 'new'); const l = arguments; return [ arguments[0], l === arguments, arguments.length, a ].join(':'); };
const byName = { same, sizes };
check([ 1, 2 ].map(same).join(), 'new:true:3:1,new:true:3:2', 'called by map');
check(byName[none ? 'x' : 'same'](1, 2), 'new:true:2:1', 'found by name');
check(Reflect.apply(byName[text(none) === '0' ? 'same' : 'sizes'], null, from), 'new:true:4:1', 'called with unknown values');

// signs of zeros, and texts that grow
const zero = l => Object.is(l[none], -0);
const signs = function () { return zero(arguments); };
check(signs(-0) + ':' + signs(0) + ':' + signs(none * -1), 'true:false:true', 'zeros');
const grown = function () { const l = arguments; for (let k = 0; k < 3; k++) l[0] += k; return l[0]; };
check(grown('t', 1), 't012', 'texts');

// numbers of arguments that change from call to call, and calls in calls
const down = function (n) { return n ? down.apply(null, [ n - 1, ...arguments ]) : list(arguments); };
check(down(3), '[0,1,2,3]', 'more each time');
const count = l => l.length;
let total = 0;
const counted = [ function () { return count(arguments); }, function (a, b) { return b === undefined ? count(arguments) : -count(arguments); } ];
for (let k = 0; k < 40; k++) total += k % 3 ? counted[k % 2](k, 'k') : counted[k % 2]();
check(total, 0, 'by turns');
const thrown = function () { try { throw arguments; } catch (e) { return e === arguments && e.length; } };
check(thrown(1, 2, 3), 3, 'thrown');
later(1, 'later').then(x => { check(x, '2[1,"later"]', 'async'); console.log('fine'); });
