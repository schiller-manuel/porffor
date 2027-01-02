// what errors about writes to and deletes of properties say when they are found out at runtime
'use strict';
const said = [], unknown = process.argv.length > 99, later = x => unknown ? null : x, key = x => unknown ? process.argv[99] : x;
const thrown = f => { try { f(); } catch (e) { return e.constructor.name + ': ' + e.message; } return 'nothing'; };
// known: the same with a name the compiler knows
const say = (name, f, known = f) => {
  const r = thrown(f), k = thrown(known);
  said.push(name + ': ' + r + (k === r ? '' : ', known: ' + k));
};

class Point { constructor(x) { this.x = x; } get size() { return this.x; } }
class Deep extends Point { constructor(x) { super(x); this.y = 2; } }
class Unnamed { static name = later(''); x = 1; }
class Shown { x = 1; toString() { return 'mine'; } }
function Old(a) { this.x = a; }
const bare = Object.create(null);
bare.x = later(1);

const kinds = {
  object: () => ({ x: later(1) }), json: () => JSON.parse('{ "x": 1 }'), point: () => new Point(later(1)), deep: () => new Deep(later(1)), old: () => new Old(later(1)),
  unnamed: () => new Unnamed(), shown: () => new Shown(), bare: () => bare, odd: () => ({ x: 1, constructor: later(5) }), heir: () => Object.create({ x: later(1) }),
  list: () => [ later(1) ], map: () => new Map([ [ 1, later(2) ] ]), promise: () => Promise.resolve(later(1)), date: () => new Date(later(0)), regexp: () => new RegExp(later('a')), error: () => new RangeError(later('far')),
  bytes: () => new Uint8Array(0), number: () => new Number(later(5)), text: () => new String(later('abc')), truth: () => new Boolean(later(true)), math: () => Math, builtin: () => Set
};
for (const name in kinds) {
  const o = kinds[name]();
  Object.defineProperty(o, key('fixed'), { value: 1 });
  Object.defineProperty(o, key('got'), { get: () => 1 });
  say(name + ', fixed', () => { o[key('fixed')] = 2; }, () => { o.fixed = 2; });
  say(name + ', getter', () => { o[key('got')] = 2; }, () => { o.got = 2; });
  say(name + ', delete', () => { delete o[key('fixed')]; }, () => { delete o.fixed; });
  if (name === 'math' || name === 'builtin') continue;
  Object.preventExtensions(o);
  say(name + ', new', () => { o[key('fresh')] = 2; }, () => { o.fresh = 2; });
  say(name + ', prototype', () => { Object.setPrototypeOf(o, Point.prototype); });
}

for (const x of [ 'abc', 5, true, Symbol('q'), Symbol(), 7n ]) {
  const o = later(x);
  say(typeof x, () => { o[key('fresh')] = 2; }, () => { o.fresh = 2; });
  say(typeof x + ', symbol', () => { o[later(Symbol.iterator)] = 2; }, () => { o[Symbol.iterator] = 2; });
}
say('char', () => { later('abc')[later(1)] = 'x'; });
say('char behind the end', () => { later('abc')[later(3)] = 'x'; });
say('length of a text', () => { later('abc').length = 2; });
say('delete a char', () => { delete later('abc')[later(1)]; });
say('delete the length of a text', () => { delete later('abc').length; });
say('boxed char', () => { new String(later('abc'))[later(1)] = 'x'; });

const symbols = Object.freeze({ [Symbol.iterator]: later(1), [Symbol('own')]: later(2), [Symbol()]: later(3), get [Symbol.match]() { return 1; } });
for (const s of [ ...Object.getOwnPropertySymbols(symbols), Symbol('fresh') ]) say('write ' + String(s), () => { symbols[s] = 5; });
for (const s of Object.getOwnPropertySymbols(symbols)) say('delete ' + String(s), () => { delete symbols[s]; });

const make = {
  frozen: l => Object.freeze(l), sealed: l => Object.seal(l), closed: l => Object.preventExtensions(l), short: l => Object.defineProperty(l, 'length', { writable: false })
};
const uses = {
  index: l => { l[later(0)] = 5; }, 'delete index': l => { delete l[later(1)]; }, push: l => l.push(5), pop: l => l.pop(), shift: l => l.shift(), unshift: l => l.unshift(5), splice: l => l.splice(0, 1), 'splice in': l => l.splice(1, 0, 5),
  sort: l => l.sort(), reverse: l => l.reverse(), fill: l => l.fill(5), copyWithin: l => l.copyWithin(0, 1), length: l => { l.length = later(0); }, 'same length': l => { l.length = later(2); }, longer: l => { l.length = later(9); },
  'delete length': l => { delete l.length; }, 'define length': l => { Object.defineProperty(l, 'length', { value: later(0) }); }
};
for (const kind in make) for (const use in uses) say(kind + ' ' + use, () => uses[use](make[kind]([ later(3), later(1) ])));
for (const kind of [ 'frozen', 'sealed', 'closed' ]) say(kind + ' new index', () => { make[kind]([ later(3) ])[later(7)] = 5; });

say('inherited, fixed', () => { Object.create(Object.freeze({ x: later(1) }))[key('x')] = 5; }, () => { Object.create(Object.freeze({ x: later(1) })).x = 5; });
say('inherited getter', () => { new Deep(later(1))[key('size')] = 5; }, () => { new Deep(later(1)).size = 5; });
say('assign', () => { Object.assign(Object.freeze({ x: later(1) }), { x: later(2) }); });
say('assign new', () => { Object.assign(Object.freeze({ x: later(1) }), { y: later(2) }); });
say('super', () => { ({ __proto__: { get x() { return 1; } }, set(v) { super[key('x')] = v; } }).set(later(5)); });
say('super, own getter', () => { ({ get x() { return 1; }, set(v) { super[key('x')] = v; } }).set(later(5)); });
say('super, fixed', () => { Object.freeze({ x: later(1), set(v) { super[key('x')] = v; } }).set(later(5)); });
say('super, new', () => { Object.freeze({ set(v) { super[key('x')] = v; } }).set(later(5)); });
say('delete an element of bytes', () => { delete new Uint8Array(2)[later(1)]; });
say('length of bytes', () => { new Uint8Array(2)[key('length')] = 5; }, () => { new Uint8Array(2).length = 5; });
say('cycle', () => { const a = { x: later(1) }, b = Object.create(a); Object.setPrototypeOf(a, b); });
say('prototype of Object.prototype', () => { Object.setPrototypeOf(Object.prototype, { x: later(1) }); });

const want = [
  'object, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'#<Object>\'',
  'object, getter: TypeError: Cannot set property got of #<Object> which has only a getter',
  'object, delete: TypeError: Cannot delete property \'fixed\' of #<Object>',
  'object, new: TypeError: Cannot add property fresh, object is not extensible',
  'object, prototype: TypeError: #<Object> is not extensible',
  'json, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'#<Object>\'',
  'json, getter: TypeError: Cannot set property got of #<Object> which has only a getter',
  'json, delete: TypeError: Cannot delete property \'fixed\' of #<Object>',
  'json, new: TypeError: Cannot add property fresh, object is not extensible',
  'json, prototype: TypeError: #<Object> is not extensible',
  'point, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'#<Point>\'',
  'point, getter: TypeError: Cannot set property got of #<Point> which has only a getter',
  'point, delete: TypeError: Cannot delete property \'fixed\' of #<Point>',
  'point, new: TypeError: Cannot add property fresh, object is not extensible',
  'point, prototype: nothing',
  'deep, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'#<Deep>\'',
  'deep, getter: TypeError: Cannot set property got of #<Deep> which has only a getter',
  'deep, delete: TypeError: Cannot delete property \'fixed\' of #<Deep>',
  'deep, new: TypeError: Cannot add property fresh, object is not extensible',
  'deep, prototype: TypeError: #<Deep> is not extensible',
  'old, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'#<Old>\'',
  'old, getter: TypeError: Cannot set property got of #<Old> which has only a getter',
  'old, delete: TypeError: Cannot delete property \'fixed\' of #<Old>',
  'old, new: TypeError: Cannot add property fresh, object is not extensible',
  'old, prototype: TypeError: #<Old> is not extensible',
  'unnamed, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'#<Unnamed>\'',
  'unnamed, getter: TypeError: Cannot set property got of #<Unnamed> which has only a getter',
  'unnamed, delete: TypeError: Cannot delete property \'fixed\' of #<Unnamed>',
  'unnamed, new: TypeError: Cannot add property fresh, object is not extensible',
  'unnamed, prototype: TypeError: #<Unnamed> is not extensible',
  'shown, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'[object Object]\'',
  'shown, getter: TypeError: Cannot set property got of [object Object] which has only a getter',
  'shown, delete: TypeError: Cannot delete property \'fixed\' of [object Object]',
  'shown, new: TypeError: Cannot add property fresh, object is not extensible',
  'shown, prototype: TypeError: [object Object] is not extensible',
  'bare, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'[object Object]\'',
  'bare, getter: TypeError: Cannot set property got of [object Object] which has only a getter',
  'bare, delete: TypeError: Cannot delete property \'fixed\' of [object Object]',
  'bare, new: TypeError: Cannot add property fresh, object is not extensible',
  'bare, prototype: TypeError: [object Object] is not extensible',
  'odd, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'[object Object]\'',
  'odd, getter: TypeError: Cannot set property got of [object Object] which has only a getter',
  'odd, delete: TypeError: Cannot delete property \'fixed\' of [object Object]',
  'odd, new: TypeError: Cannot add property fresh, object is not extensible',
  'odd, prototype: TypeError: [object Object] is not extensible',
  'heir, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'#<Object>\'',
  'heir, getter: TypeError: Cannot set property got of #<Object> which has only a getter',
  'heir, delete: TypeError: Cannot delete property \'fixed\' of #<Object>',
  'heir, new: TypeError: Cannot add property fresh, object is not extensible',
  'heir, prototype: TypeError: #<Object> is not extensible',
  'list, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'[object Array]\'',
  'list, getter: TypeError: Cannot set property got of [object Array] which has only a getter',
  'list, delete: TypeError: Cannot delete property \'fixed\' of [object Array]',
  'list, new: TypeError: Cannot add property fresh, object is not extensible',
  'list, prototype: TypeError: [object Array] is not extensible',
  'map, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'#<Map>\'',
  'map, getter: TypeError: Cannot set property got of #<Map> which has only a getter',
  'map, delete: TypeError: Cannot delete property \'fixed\' of #<Map>',
  'map, new: TypeError: Cannot add property fresh, object is not extensible',
  'map, prototype: TypeError: #<Map> is not extensible',
  'promise, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'#<Promise>\'',
  'promise, getter: TypeError: Cannot set property got of #<Promise> which has only a getter',
  'promise, delete: TypeError: Cannot delete property \'fixed\' of #<Promise>',
  'promise, new: TypeError: Cannot add property fresh, object is not extensible',
  'promise, prototype: TypeError: #<Promise> is not extensible',
  'date, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'[object Date]\'',
  'date, getter: TypeError: Cannot set property got of [object Date] which has only a getter',
  'date, delete: TypeError: Cannot delete property \'fixed\' of [object Date]',
  'date, new: TypeError: Cannot add property fresh, object is not extensible',
  'date, prototype: TypeError: [object Date] is not extensible',
  'regexp, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'[object RegExp]\'',
  'regexp, getter: TypeError: Cannot set property got of [object RegExp] which has only a getter',
  'regexp, delete: TypeError: Cannot delete property \'fixed\' of [object RegExp]',
  'regexp, new: TypeError: Cannot add property fresh, object is not extensible',
  'regexp, prototype: TypeError: [object RegExp] is not extensible',
  'error, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'RangeError: far\'',
  'error, getter: TypeError: Cannot set property got of RangeError: far which has only a getter',
  'error, delete: TypeError: Cannot delete property \'fixed\' of RangeError: far',
  'error, new: TypeError: Cannot add property fresh, object is not extensible',
  'error, prototype: TypeError: RangeError: far is not extensible',
  'bytes, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'[object Uint8Array]\'',
  'bytes, getter: TypeError: Cannot set property got of [object Uint8Array] which has only a getter',
  'bytes, delete: TypeError: Cannot delete property \'fixed\' of [object Uint8Array]',
  'bytes, new: TypeError: Cannot add property fresh, object is not extensible',
  'bytes, prototype: TypeError: [object Uint8Array] is not extensible',
  'number, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'[object Number]\'',
  'number, getter: TypeError: Cannot set property got of [object Number] which has only a getter',
  'number, delete: TypeError: Cannot delete property \'fixed\' of [object Number]',
  'number, new: TypeError: Cannot add property fresh, object is not extensible',
  'number, prototype: TypeError: [object Number] is not extensible',
  'text, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'[object String]\'',
  'text, getter: TypeError: Cannot set property got of [object String] which has only a getter',
  'text, delete: TypeError: Cannot delete property \'fixed\' of [object String]',
  'text, new: TypeError: Cannot add property fresh, object is not extensible',
  'text, prototype: TypeError: [object String] is not extensible',
  'truth, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'[object Boolean]\'',
  'truth, getter: TypeError: Cannot set property got of [object Boolean] which has only a getter',
  'truth, delete: TypeError: Cannot delete property \'fixed\' of [object Boolean]',
  'truth, new: TypeError: Cannot add property fresh, object is not extensible',
  'truth, prototype: TypeError: [object Boolean] is not extensible',
  'math, fixed: TypeError: Cannot assign to read only property \'fixed\' of object \'#<Object>\'',
  'math, getter: TypeError: Cannot set property got of #<Object> which has only a getter',
  'math, delete: TypeError: Cannot delete property \'fixed\' of #<Object>',
  'builtin, fixed: TypeError: Cannot assign to read only property \'fixed\' of function \'function Set() { [native code] }\'',
  'builtin, getter: TypeError: Cannot set property got of function Set() { [native code] } which has only a getter',
  'builtin, delete: TypeError: Cannot delete property \'fixed\' of function Set() { [native code] }',
  'string: TypeError: Cannot create property \'fresh\' on string \'abc\'',
  'string, symbol: TypeError: Cannot create property \'Symbol(Symbol.iterator)\' on string \'abc\'',
  'number: TypeError: Cannot create property \'fresh\' on number \'5\'',
  'number, symbol: TypeError: Cannot create property \'Symbol(Symbol.iterator)\' on number \'5\'',
  'boolean: TypeError: Cannot create property \'fresh\' on boolean \'true\'',
  'boolean, symbol: TypeError: Cannot create property \'Symbol(Symbol.iterator)\' on boolean \'true\'',
  'symbol: TypeError: Cannot create property \'fresh\' on symbol \'Symbol(q)\'',
  'symbol, symbol: TypeError: Cannot create property \'Symbol(Symbol.iterator)\' on symbol \'Symbol(q)\'',
  'symbol: TypeError: Cannot create property \'fresh\' on symbol \'Symbol()\'',
  'symbol, symbol: TypeError: Cannot create property \'Symbol(Symbol.iterator)\' on symbol \'Symbol()\'',
  'bigint: TypeError: Cannot create property \'fresh\' on bigint \'7\'',
  'bigint, symbol: TypeError: Cannot create property \'Symbol(Symbol.iterator)\' on bigint \'7\'',
  'char: TypeError: Cannot assign to read only property \'1\' of string \'abc\'',
  'char behind the end: TypeError: Cannot create property \'3\' on string \'abc\'',
  'length of a text: TypeError: Cannot assign to read only property \'length\' of string \'abc\'',
  'delete a char: TypeError: Cannot delete property \'1\' of [object String]',
  'delete the length of a text: TypeError: Cannot delete property \'length\' of [object String]',
  'boxed char: TypeError: Cannot assign to read only property \'1\' of object \'[object String]\'',
  'write Symbol(Symbol.iterator): TypeError: Cannot assign to read only property \'Symbol(Symbol.iterator)\' of object \'#<Object>\'',
  'write Symbol(own): TypeError: Cannot assign to read only property \'Symbol(own)\' of object \'#<Object>\'',
  'write Symbol(): TypeError: Cannot assign to read only property \'Symbol()\' of object \'#<Object>\'',
  'write Symbol(Symbol.match): TypeError: Cannot set property Symbol(Symbol.match) of #<Object> which has only a getter',
  'write Symbol(fresh): TypeError: Cannot add property Symbol(fresh), object is not extensible',
  'delete Symbol(Symbol.iterator): TypeError: Cannot delete property \'Symbol(Symbol.iterator)\' of #<Object>',
  'delete Symbol(own): TypeError: Cannot delete property \'Symbol(own)\' of #<Object>',
  'delete Symbol(): TypeError: Cannot delete property \'Symbol()\' of #<Object>',
  'delete Symbol(Symbol.match): TypeError: Cannot delete property \'Symbol(Symbol.match)\' of #<Object>',
  'frozen index: TypeError: Cannot assign to read only property \'0\' of object \'[object Array]\'',
  'frozen delete index: TypeError: Cannot delete property \'1\' of [object Array]',
  'frozen push: TypeError: Cannot add property 2, object is not extensible',
  'frozen pop: TypeError: Cannot delete property \'1\' of [object Array]',
  'frozen shift: TypeError: Cannot assign to read only property \'0\' of object \'[object Array]\'',
  'frozen unshift: TypeError: Cannot add property 2, object is not extensible',
  'frozen splice: TypeError: Cannot assign to read only property \'0\' of object \'[object Array]\'',
  'frozen splice in: TypeError: Cannot add property 2, object is not extensible',
  'frozen sort: TypeError: Cannot assign to read only property \'0\' of object \'[object Array]\'',
  'frozen reverse: TypeError: Cannot assign to read only property \'0\' of object \'[object Array]\'',
  'frozen fill: TypeError: Cannot assign to read only property \'0\' of object \'[object Array]\'',
  'frozen copyWithin: TypeError: Cannot assign to read only property \'0\' of object \'[object Array]\'',
  'frozen length: TypeError: Cannot assign to read only property \'length\' of object \'[object Array]\'',
  'frozen same length: TypeError: Cannot assign to read only property \'length\' of object \'[object Array]\'',
  'frozen longer: TypeError: Cannot assign to read only property \'length\' of object \'[object Array]\'',
  'frozen delete length: TypeError: Cannot delete property \'length\' of [object Array]',
  'frozen define length: TypeError: Cannot redefine property: length',
  'sealed index: nothing',
  'sealed delete index: TypeError: Cannot delete property \'1\' of [object Array]',
  'sealed push: TypeError: Cannot add property 2, object is not extensible',
  'sealed pop: TypeError: Cannot delete property \'1\' of [object Array]',
  'sealed shift: TypeError: Cannot delete property \'1\' of [object Array]',
  'sealed unshift: TypeError: Cannot add property 2, object is not extensible',
  'sealed splice: TypeError: Cannot delete property \'1\' of [object Array]',
  'sealed splice in: TypeError: Cannot add property 2, object is not extensible',
  'sealed sort: nothing',
  'sealed reverse: nothing',
  'sealed fill: nothing',
  'sealed copyWithin: nothing',
  'sealed length: TypeError: Cannot delete property \'1\' of [object Array]',
  'sealed same length: nothing',
  'sealed longer: nothing',
  'sealed delete length: TypeError: Cannot delete property \'length\' of [object Array]',
  'sealed define length: TypeError: Cannot delete property \'1\' of [object Array]',
  'closed index: nothing',
  'closed delete index: nothing',
  'closed push: TypeError: Cannot add property 2, object is not extensible',
  'closed pop: nothing',
  'closed shift: nothing',
  'closed unshift: TypeError: Cannot add property 2, object is not extensible',
  'closed splice: nothing',
  'closed splice in: TypeError: Cannot add property 2, object is not extensible',
  'closed sort: nothing',
  'closed reverse: nothing',
  'closed fill: nothing',
  'closed copyWithin: nothing',
  'closed length: nothing',
  'closed same length: nothing',
  'closed longer: nothing',
  'closed delete length: TypeError: Cannot delete property \'length\' of [object Array]',
  'closed define length: nothing',
  'short index: nothing',
  'short delete index: nothing',
  'short push: TypeError: Cannot assign to read only property \'length\' of object \'[object Array]\'',
  'short pop: TypeError: Cannot assign to read only property \'length\' of object \'[object Array]\'',
  'short shift: TypeError: Cannot assign to read only property \'length\' of object \'[object Array]\'',
  'short unshift: TypeError: Cannot assign to read only property \'length\' of object \'[object Array]\'',
  'short splice: TypeError: Cannot assign to read only property \'length\' of object \'[object Array]\'',
  'short splice in: TypeError: Cannot assign to read only property \'length\' of object \'[object Array]\'',
  'short sort: nothing',
  'short reverse: nothing',
  'short fill: nothing',
  'short copyWithin: nothing',
  'short length: TypeError: Cannot assign to read only property \'length\' of object \'[object Array]\'',
  'short same length: TypeError: Cannot assign to read only property \'length\' of object \'[object Array]\'',
  'short longer: TypeError: Cannot assign to read only property \'length\' of object \'[object Array]\'',
  'short delete length: TypeError: Cannot delete property \'length\' of [object Array]',
  'short define length: TypeError: Cannot redefine property: length',
  'frozen new index: TypeError: Cannot add property 7, object is not extensible',
  'sealed new index: TypeError: Cannot add property 7, object is not extensible',
  'closed new index: TypeError: Cannot add property 7, object is not extensible',
  'inherited, fixed: TypeError: Cannot assign to read only property \'x\' of object \'#<Object>\'',
  'inherited getter: TypeError: Cannot set property size of #<Point> which has only a getter',
  'assign: TypeError: Cannot assign to read only property \'x\' of object \'#<Object>\'',
  'assign new: TypeError: Cannot add property y, object is not extensible',
  'super: TypeError: Cannot set property x of #<Object> which has only a getter',
  'super, own getter: TypeError: Cannot redefine property: x',
  'super, fixed: TypeError: Cannot assign to read only property \'x\' of object \'#<Object>\'',
  'super, new: TypeError: Cannot add property x, object is not extensible',
  'delete an element of bytes: TypeError: Cannot delete property \'1\' of [object Uint8Array]',
  'length of bytes: TypeError: Cannot set property length of [object Object] which has only a getter',
  'cycle: TypeError: Cyclic __proto__ value',
  'prototype of Object.prototype: TypeError: Immutable prototype object \'Object.prototype\' cannot have their prototype set'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
