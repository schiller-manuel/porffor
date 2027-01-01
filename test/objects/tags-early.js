const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); };
var toString = Object.prototype.toString;
function type(v) { return toString.call(v).slice(8, -1); }
function Plain() {}
class Tagged { get [Symbol.toStringTag]() { return 'Mine'; } }
class Err extends TypeError {}
var kinds = [ undefined, null, 1, 'x', true, [], {}, function() {}, class {}, /x/g, new Error('e'), new Err('f'), new Map(), new Set([ 1 ]), new WeakMap(), Symbol('s'), 5n, Math, JSON, Reflect,
  new Plain(), new Tagged(), { [Symbol.toStringTag]: 'Own' }, { [Symbol.toStringTag]: 7 }, Object.create(null), Object.create(new Tagged()), RegExp.prototype, Map.prototype, Map, Object, parseInt, Error.prototype ].map(type).join();
say(kinds);
var args = (function() { return '' + (Symbol.toStringTag in arguments) + ('length' in arguments) + (0 in arguments) + (1 in arguments); })(1);
say(args);
var list = [ 1, , 3 ], inside = [ 0 in list, 1 in list, 2 in list, 3 in list, 'length' in list, 'map' in list, 'nope' in list, '01' in list, -1 in list ].join();
say(inside);
var tags = [ Symbol.toStringTag in Map.prototype, Symbol.toStringTag in Map, Symbol.iterator in Set.prototype, Symbol.toStringTag in Object(5), Symbol.toStringTag in DataView, Symbol.species in Map, Symbol.toStringTag in Math ];
say(tags.join());
say(Map.prototype[Symbol.toStringTag], Math[Symbol.toStringTag], Promise.prototype[Symbol.toStringTag], Symbol.prototype[Symbol.toStringTag]);
// lodash finds what the platform has like this
var root = typeof global == 'object' && global && global.Object === Object && global;
var reIsNative = RegExp('^' + Function.prototype.toString.call(Object.prototype.hasOwnProperty).replace(/[\\^$.*+?()[\]{}|]/g, '\\$&').replace(/hasOwnProperty|(function).*?(?=\\\()| for .+?(?=\\\])/g, '$1.*?') + '$');
function getNative(object, key) { var value = object == null ? undefined : object[key]; return typeof value == 'function' && reIsNative.test(Function.prototype.toString.call(value)) ? value : undefined; }
var found = [ 'DataView', 'Map', 'Promise', 'Set', 'WeakMap' ].map(function(x) { return typeof getNative(root, x); }).join();
say(found, typeof getNative(Object, 'create'), typeof getNative(Object, 'nope'));
var languages = { util: { type: type, clone: function clone(o, visited) { visited = visited || {}; var c;
  switch (languages.util.type(o)) { case 'Object': c = {}; for (var key in o) if (o.hasOwnProperty(key)) c[key] = clone(o[key], visited); return c; case 'Array': c = []; o.forEach(function(v, i) { c[i] = clone(v, visited); }); return c; default: return o; } } } };
var copy = languages.util.clone({ a: [ 1, { b: /x/ } ], c: 'd' });
say(JSON.stringify(copy), copy.a[1].b instanceof RegExp);
Object.prototype[Symbol.toStringTag] = 'All'; say(type({}), type([]), type(new Map())); delete Object.prototype[Symbol.toStringTag]; say(type({}), type(new Map()));

const want = [
  'Undefined,Null,Number,String,Boolean,Array,Object,Function,Function,RegExp,Error,Error,Map,Set,WeakMap,Symbol,BigInt,Math,JSON,Reflect,Object,Mine,Own,Object,Object,Mine,Object,Map,Function,Function,Function,Object',
  'falsetruetruefalse',
  'true,false,true,false,true,true,false,false,false',
  'true,false,true,false,false,true,true',
  'Map Math Promise Symbol',
  'function,function,function,function,function function undefined',
  '{"a":[1,{"b":{}}],"c":"d"} true',
  'All All Map',
  'Object Map'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
