// bound functions: arguments, this, new and the properties they start with
const failed = [];
const show = x => typeof x === 'string' ? JSON.stringify(x) : Array.isArray(x) ? `[${x.map(show).join()}]` : String(x);
const test = (name, want, fn) => {
  let got;
  try { got = show(fn()); } catch (e) { got = `throws ${e.name}`; }
  if (got !== want) failed.push(`${name}: got ${got}, want ${want}`);
};

function all(...args) { return [ this?.v, args.length, ...args ]; }
const that = { v: 'this' };

// every number of bound and passed arguments
for (let bound = 0; bound < 9; bound++) for (let passed = 0; passed < 12; passed++) {
  const values = [];
  for (let i = 0; i < bound + passed; i++) values.push(i);
  const f = all.bind(that, ...values.slice(0, bound));
  test(`${bound} bound, ${passed} passed`, show([ 'this', bound + passed, ...values ]), () => f(...values.slice(bound)));
}
test('17 arguments', '["this",17,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]', () => all.bind(that, 0, 1, 2, 3, 4, 5, 6, 7, 8)(9, 10, 11, 12, 13, 14, 15, 16));
test('one of each', '["this",2,1,2]', () => all.bind(that, 1)(2));
test('undefined arguments', '["this",3,undefined,null,undefined]', () => all.bind(that, undefined, null)(undefined));
test('missing arguments', '[1,undefined,undefined]', () => (function (a, b, c) { return [ a, b, c ]; }).bind(null, 1)());
test('extra arguments', '[1,2]', () => ((a, b) => [ a, b ]).bind(null, 1)(2, 3, 4, 5, 6));
test('bound array is not shared', '[["this",2,1,2],["this",2,1,3]]', () => { const f = all.bind(that, 1); return [ f(2), f(3) ]; });
test('arguments object', '[3,1,2,3]', () => (function () { return [ arguments.length, ...arguments ]; }).bind(null, 1, 2)(3));

// this
test('this stays', '["this",0]', () => all.bind(that).call({ v: 'other' }));
test('as method', '["this",1,5]', () => ({ v: 'other', f: all.bind(that) }).f(5));
test('bound twice', '["this",3,1,2,3]', () => all.bind(that, 1).bind({ v: 'other' }, 2)(3));
test('builtin', '[2,3]', () => Array.prototype.slice.bind([ 1, 2, 3 ], 1)());
test('call.bind', '[2,3]', () => Function.prototype.call.bind(Array.prototype.slice)([ 1, 2, 3 ], 1));
test('bind.bind', '["this",2,1,2]', () => Function.prototype.bind.bind(all)(that, 1)(2));
test('proxy', '["this",2,1,2]', () => new Proxy(all, {}).bind(that, 1)(2));
test('not a function', 'throws TypeError', () => Function.prototype.bind.call({}));

// new
function Point(x, y, z) { this.at = [ x, y, z ]; this.target = new.target; }
Point.prototype.sum = function () { return this.at[0] + this.at[1] + this.at[2]; };
const Bound = Point.bind({ v: 'ignored' }, 1);
test('new', '[1,2,3]', () => new Bound(2, 3).at);
test('new with many arguments', '[1,2,3]', () => new Bound(2, 3, 4, 5, 6, 7).at);
test('new instanceof target', 'true', () => new Bound(2, 3) instanceof Point);
test('new has the prototype', '6', () => new Bound(2, 3).sum());
test('new.target is the target', 'true', () => new Bound(2, 3).target === Point);
test('new of bound twice', '[1,2,3]', () => new (Bound.bind(null, 2))(3).at);
test('Reflect.construct', '[true,true]', () => {
  class Other {}
  const made = Reflect.construct(Bound, [], Other);
  return [ made instanceof Other, made.target === Other ];
});
test('returned object', '["mine",1]', () => { const F = (function (x) { return { v: 'mine', x }; }).bind(null, 1), made = new F(); return [ made.v, made.x ]; });
class K { constructor(x) { this.x = x; } }
test('class', '4', () => new (K.bind(null, 4))().x);
test('class without new', 'throws TypeError', () => K.bind(null, 4)());
test('extends', '[4,true]', () => {
  const Base = K.bind(null, 4);
  Base.prototype = K.prototype;
  class Sub extends Base {}
  const made = new Sub();
  return [ made.x, made instanceof Sub ];
});
test('arrow is no constructor', 'throws TypeError', () => new (((a, b) => a).bind(null))());
test('method is no constructor', 'throws TypeError', () => new (({ m() {} }).m.bind(null))());

// name, length and the other properties
const nameLength = f => [ f.name, f.length ];
function two(a, b) {}
test('name and length', '["bound two",2]', () => nameLength(two.bind()));
test('length without the bound', '["bound two",1]', () => nameLength(two.bind(null, 1)));
test('length stops at 0', '["bound two",0]', () => nameLength(two.bind(null, 1, 2, 3)));
test('constructor and not', '[["bound Point",2],["bound ",1]]', () => [ nameLength(Bound), nameLength(((a, b) => a).bind(null, 1)) ]);
test('name of bound twice', '["bound bound two",1]', () => nameLength(two.bind().bind(null, 1)));
test('read after the first', '["bound bound two",0]', () => { const f = two.bind(null, 1); nameLength(f); return nameLength(f.bind(null, 1)); });
test('target changed before', '["bound other",6]', () => {
  const f = function (a) {};
  Object.defineProperty(f, 'name', { value: 'other' });
  Object.defineProperty(f, 'length', { value: 7 });
  return nameLength(f.bind(null, 1));
});
test('target changed after', '["bound f",1]', () => {
  const f = function (a) {}, bound = f.bind();
  Object.defineProperty(f, 'name', { value: 'other' });
  Object.defineProperty(f, 'length', { value: 7 });
  return nameLength(bound);
});
test('deleted properties', '["bound ",0]', () => { const f = function (a) {}; delete f.name; delete f.length; return nameLength(f.bind()); });
test('odd lengths', '[Infinity,0,0,1]', () => [ Infinity, -Infinity, 'x', 2.7 ].map(value => {
  const f = (a, b) => a;
  Object.defineProperty(f, 'length', { value });
  return f.bind(null, 1).length;
}));
test('name that is no string', '"bound "', () => { const f = () => {}; Object.defineProperty(f, 'name', { value: 5 }); return f.bind().name; });
test('name and length of a proxy', '["bound two",1]', () => nameLength(new Proxy(two, {}).bind(null, 1)));
test('own keys', '[["length","name"],["length","name"]]', () => [ Reflect.ownKeys(Bound), Reflect.ownKeys(((a, b) => a).bind()) ]);
test('no prototype', '[false,undefined]', () => [ 'prototype' in Bound, Bound.prototype ]);
test('attributes', '["{\\"value\\":2,\\"writable\\":false,\\"enumerable\\":false,\\"configurable\\":true}","{\\"value\\":\\"bound two\\",\\"writable\\":false,\\"enumerable\\":false,\\"configurable\\":true}"]', () => {
  const f = two.bind();
  return [ JSON.stringify(Object.getOwnPropertyDescriptor(f, 'length')), JSON.stringify(Object.getOwnPropertyDescriptor(f, 'name')) ];
});
test('own property', '[5,["length","name","own"]]', () => { const f = two.bind(); f.own = 5; return [ f.own, Object.getOwnPropertyNames(f) ]; });

if (failed.length) throw new Error(`${failed.length} failed\n${failed.join('\n')}`);