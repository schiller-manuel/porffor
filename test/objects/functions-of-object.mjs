const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const F = [ 'assign', 'create', 'defineProperties', 'defineProperty', 'entries', 'freeze', 'fromEntries', 'getOwnPropertyDescriptor', 'getOwnPropertyDescriptors', 'getOwnPropertyNames', 'getOwnPropertySymbols', 'getPrototypeOf', 'groupBy', 'hasOwn', 'is', 'isExtensible', 'isFrozen', 'isSealed', 'keys', 'preventExtensions', 'seal', 'setPrototypeOf', 'values' ];
const given = f => { try { const x = f(); return x === undefined ? 'undefined' : typeof x === 'object' ? JSON.stringify(x) : String(x); } catch (e) { return e.name; } };
for (const k of F) say(k, given(() => Object[k]()));
say(given(() => Object.assign()), given(() => Object.create()), given(() => Object.defineProperties()), given(() => Object.defineProperty()), given(() => Object.entries()), given(() => Object.fromEntries()));
say(given(() => Object.getOwnPropertyDescriptor()), given(() => Object.getOwnPropertyDescriptors()), given(() => Object.getOwnPropertyNames()), given(() => Object.getOwnPropertySymbols()), given(() => Object.getPrototypeOf()));
say(given(() => Object.groupBy()), given(() => Object.hasOwn()), given(() => Object.is()), given(() => Object.isExtensible()), given(() => Object.isFrozen()), given(() => Object.isSealed()), given(() => Object.keys()));
say(given(() => Object.preventExtensions()), given(() => Object.seal()), given(() => Object.freeze()), given(() => Object.setPrototypeOf()), given(() => Object.setPrototypeOf({})), given(() => Object.setPrototypeOf(1)), given(() => Object.values()));
const by = { odd: 0 }, r = Object.groupBy([ 1, 2, 3, 4, -0 ], (x, i) => { by.odd += i; return x % 2 ? 'odd' : x; });
say(JSON.stringify(r), by.odd, Object.getPrototypeOf(r), 'toString' in r);
const m = Map.groupBy('hello', x => x < 'i' ? -0 : by);
say([ ...m.values() ].join('|'), m.has(0), m.has(by), m.get(by).length, Object.is([ ...m.keys() ][0], 0));
say(given(() => Object.groupBy([ 1 ], 5)), given(() => Object.groupBy(5, x => x)), given(() => Map.groupBy(null, x => x)), given(() => Object.groupBy(new Set([ 1, 2 ]), String)));
// the object of a primitive
const own = Object.prototype.valueOf, one = { a: 1 }, kinds = [ 5, 'ab', true, undefined, null, one, [ 1 ] ];
const tell = x => typeof x + ' ' + (x instanceof Number) + (x instanceof String) + (x instanceof Boolean) + Array.isArray(x) + (x === one) + ' ' + Object.prototype.toString.call(x);
const told = f => { try { return tell(f()); } catch (e) { return e.name; } };
say(told(() => own.call(5)), told(() => own.call('ab')), told(() => own.call(false)), told(() => own.call()), told(() => own.call(null)), told(() => own.call(one)));
for (const x of kinds) say(told(() => own.call(x)), told(() => Object.assign(x)), given(() => own.call(x) + 1));
for (const k of [ 'valueOf', 'toString', 'hasOwnProperty' ]) for (const x of [ 7, 'xyz', one ]) say(k, told(() => Object.prototype[k].call(x)), given(() => Object.prototype[k].call(x, 'length')));
say(own.call('abc').length, own.call('abc')[1], Object.assign('xy').length, Object.assign(4) + 1, one.a);
// what has no properties of its own to set
say(given(() => Object.assign('ab', { c: 1 }).c), given(() => Object.assign('ab', [ 1 ])), given(() => Object.assign(null, one)), given(() => Object.assign(undefined)), given(() => Object.assign(5, null, undefined, 'x')[0]));
say(Object.getOwnPropertyNames('ab').join(), Object.getOwnPropertyNames([ 1, 2 ]).join(), Object.getOwnPropertyNames(one).join(), Object.getOwnPropertyNames(class { static x = 1 }).sort().join(), Object.getOwnPropertyNames(5).length);

const want = [
  'assign TypeError',
  'create TypeError',
  'defineProperties TypeError',
  'defineProperty TypeError',
  'entries TypeError',
  'freeze undefined',
  'fromEntries TypeError',
  'getOwnPropertyDescriptor TypeError',
  'getOwnPropertyDescriptors TypeError',
  'getOwnPropertyNames TypeError',
  'getOwnPropertySymbols TypeError',
  'getPrototypeOf TypeError',
  'groupBy TypeError',
  'hasOwn TypeError',
  'is true',
  'isExtensible false',
  'isFrozen true',
  'isSealed true',
  'keys TypeError',
  'preventExtensions undefined',
  'seal undefined',
  'setPrototypeOf TypeError',
  'values TypeError',
  'TypeError TypeError TypeError TypeError TypeError TypeError',
  'TypeError TypeError TypeError TypeError TypeError',
  'TypeError TypeError true false true true TypeError',
  'undefined undefined undefined TypeError TypeError TypeError TypeError',
  '{"0":[0],"2":[2],"4":[4],"odd":[1,3]} 10 null false',
  'h,e|l,l,o true true 3 true',
  'TypeError TypeError TypeError {"1":[1],"2":[2]}',
  'object truefalsefalsefalsefalse [object Number] object falsetruefalsefalsefalse [object String] object falsefalsetruefalsefalse [object Boolean] TypeError TypeError object falsefalsefalsefalsetrue [object Object]',
  'object truefalsefalsefalsefalse [object Number] object truefalsefalsefalsefalse [object Number] 6',
  'object falsetruefalsefalsefalse [object String] object falsetruefalsefalsefalse [object String] ab1',
  'object falsefalsetruefalsefalse [object Boolean] object falsefalsetruefalsefalse [object Boolean] 2',
  'TypeError TypeError TypeError',
  'TypeError TypeError TypeError',
  'object falsefalsefalsefalsetrue [object Object] object falsefalsefalsefalsetrue [object Object] [object Object]1',
  'object falsefalsefalsetruefalse [object Array] object falsefalsefalsetruefalse [object Array] 11',
  'valueOf object truefalsefalsefalsefalse [object Number] 7',
  'valueOf object falsetruefalsefalsefalse [object String] "xyz"',
  'valueOf object falsefalsefalsefalsetrue [object Object] {"a":1}',
  'toString string falsefalsefalsefalsefalse [object String] [object Number]',
  'toString string falsefalsefalsefalsefalse [object String] [object String]',
  'toString string falsefalsefalsefalsefalse [object String] [object Object]',
  'hasOwnProperty boolean falsefalsefalsefalsefalse [object Boolean] false',
  'hasOwnProperty boolean falsefalsefalsefalsefalse [object Boolean] true',
  'hasOwnProperty boolean falsefalsefalsefalsefalse [object Boolean] false',
  '3 b 2 5 1',
  '1 TypeError TypeError TypeError x',
  '0,1,length 0,1,length a length,name,prototype,x 0'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
