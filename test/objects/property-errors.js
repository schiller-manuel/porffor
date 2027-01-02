// what errors about writes to properties say when the compiler knows the objects
'use strict';
const said = [], later = x => process.argv.length > 99 ? null : x;
const say = (name, f) => {
  let r = 'nothing';
  try { f(); } catch (e) { r = e.constructor.name + ': ' + e.message; }
  said.push(name + ': ' + r);
};

const mark = Symbol('mark');
class Point {
  constructor(x) { this.x = x; }
  get size() { return this.x; }
  get [mark]() { return 1; }
  static get kind() { return 2; }
}
class Deep extends Point { constructor(x) { super(x); this.y = 2; } get depth() { return this.y; } }
class Shown { constructor(x) { this.x = x; } get size() { return this.x; } toString() { return 'mine'; } }
class Far extends Shown {}

const point = new Point(later(1)), deep = new Deep(later(2)), shown = new Shown(later(3)), far = new Far(later(4));
say('getter', () => { point.size = later(5); });
say('inherited getter', () => { deep.size = later(5); });
say('getter of the class itself', () => { deep.depth = later(5); });
say('symbol', () => { point[mark] = later(5); });
say('own toString', () => { shown.size = later(5); });
say('inherited toString', () => { far.size = later(5); });
say('either', () => { for (const o of [ point, deep ]) o.size = later(5); });
say('both', () => { (later(1) ? shown : point).size = later(5); });
say('added', () => { point.size += later(5); });
say('counted', () => { deep.size++; });

const literal = { x: later(1), get twice() { return this.x * 2; }, get 7() { return 8; } };
say('literal', () => { literal.twice = later(5); });
say('literal number', () => { literal[7] = later(5); });
const list = [ later(1), later(2) ];
say('length', () => { list.length = later(-1); });

say('Math', () => { Math.PI = later(3); });
say('Number', () => { Number.MAX_VALUE = later(3); });
say('name', () => { Map.name = later('x'); });
say('prototype', () => { Map.prototype = later({}); });
say('size', () => { new Map([ [ later(1), 2 ] ]).size = later(3); });

// known while compiling
const frozen = Object.freeze({ a: 1 }), shut = Object.freeze([ 1 ]);
class Fixed { constructor() { Object.defineProperty(this, 'a', { value: 1 }); } }
say('known', () => { frozen.a = 2; });
say('known list', () => { shut[0] = 2; });
say('known class', () => { new Fixed().a = 2; });
say('known heir', () => { Object.create(frozen).a = 2; });
say('known without prototype', () => { Object.create(null, { a: { value: 1 } }).a = 2; });

class Base { get only() { return 1; } }
class Heir extends Base {
  constructor() { super(); this.x = later(1); }
  write() { super.only = later(5); }
  add() { super.fresh = later(5); }
}
say('super', () => { new Heir().write(); });
say('super on a closed object', () => { Object.freeze(new Heir()).add(); });

const want = [
  'getter: TypeError: Cannot set property size of #<Point> which has only a getter',
  'inherited getter: TypeError: Cannot set property size of #<Point> which has only a getter',
  'getter of the class itself: TypeError: Cannot set property depth of #<Deep> which has only a getter',
  'symbol: TypeError: Cannot set property Symbol(mark) of #<Point> which has only a getter',
  'own toString: TypeError: Cannot set property size of [object Object] which has only a getter',
  'inherited toString: TypeError: Cannot set property size of [object Object] which has only a getter',
  'either: TypeError: Cannot set property size of #<Point> which has only a getter',
  'both: TypeError: Cannot set property size of [object Object] which has only a getter',
  'added: TypeError: Cannot set property size of #<Point> which has only a getter',
  'counted: TypeError: Cannot set property size of #<Point> which has only a getter',
  'literal: TypeError: Cannot set property twice of #<Object> which has only a getter',
  'literal number: TypeError: Cannot set property 7 of #<Object> which has only a getter',
  'length: RangeError: Invalid array length',
  'Math: TypeError: Cannot assign to read only property \'PI\' of object \'#<Object>\'',
  'Number: TypeError: Cannot assign to read only property \'MAX_VALUE\' of function \'function Number() { [native code] }\'',
  'name: TypeError: Cannot assign to read only property \'name\' of function \'function Map() { [native code] }\'',
  'prototype: TypeError: Cannot assign to read only property \'prototype\' of function \'function Map() { [native code] }\'',
  'size: TypeError: Cannot set property size of #<Map> which has only a getter',
  'known: TypeError: Cannot assign to read only property \'a\' of object \'#<Object>\'',
  'known list: TypeError: Cannot assign to read only property \'0\' of object \'[object Array]\'',
  'known class: TypeError: Cannot assign to read only property \'a\' of object \'#<Fixed>\'',
  'known heir: TypeError: Cannot assign to read only property \'a\' of object \'#<Object>\'',
  'known without prototype: TypeError: Cannot assign to read only property \'a\' of object \'[object Object]\'',
  'super: TypeError: Cannot set property only of #<Base> which has only a getter',
  'super on a closed object: TypeError: Cannot add property fresh, object is not extensible'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
