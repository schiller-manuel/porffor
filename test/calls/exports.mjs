// CommonJS files in a bundle whose exports become variables, and what keeps them from it
var __commonJS = (cb, mod) => () => (mod || cb((mod = { exports: {} }).exports, mod), mod.exports);

let failed = 0;
const log = [], kept = [];
const say = x => { log.push(x); return x; };
const told = run => { try { return run(); } catch (e) { return e.constructor.name; } };
const ran = (what, want) => {
  const got = log.map(String).join();
  if (got !== want) { failed++; console.log(`${what}: ${got}, not ${want}`); }
  log.length = 0;
};

// as TypeScript and Babel write them
var require_shapes = __commonJS((exports) => {
  Object.defineProperty(exports, '__esModule', { value: true });
  exports.area = exports.Square = exports.unit = void 0;
  exports.scale = scale;
  exports.unit = 2;
  class Square { constructor(x) { this.x = x; } size() { return this.x * exports.unit; } }
  exports.Square = Square;
  const area = shape => shape.size() ** 2;
  exports.area = area;
  function scale(shape, by) { return new Square(shape.x * by); }
});
var require_index = __commonJS((exports) => {
  Object.defineProperty(exports, '__esModule', { value: true });
  var shapes_1 = require_shapes();
  Object.defineProperty(exports, 'Square', { enumerable: true, get: function () { return shapes_1.Square; } });
  Object.defineProperty(exports, 'area', { enumerable: true, get: function () { return shapes_1.area; } });
  exports.twice = shape => (0, shapes_1.scale)(shape, 2);
  exports.shapes = shapes_1;
});
const { Square, area } = require_index(), index = require_index();
say(area(new Square(3))), say(index.area(index.twice(new Square(3)))), say(index.shapes.unit), say(index.Square === require_shapes().Square), say(index.__esModule);
say(index.area.name), say(index.twice.name), say(index.missing), say(told(() => index.missing())), say(told(() => { index.area = 1; }));
ran('compiled', '36,144,2,true,true,area,,undefined,TypeError,TypeError');

// what is read before it is there
var require_value = __commonJS((exports) => { exports.value = 1; });
var require_other = __commonJS((exports) => { exports.value = 2; });
var require_reader = __commonJS(() => {
  function read() { return other.value; }
  say(told(read));
  var other = require_other();
  say(read());
});
require_reader();
ran('read too early', 'TypeError,2');
var require_copy = __commonJS((exports) => {
  exports.copy = later;
  var later = 5;
  say(exports.copy), say(later);
});
require_copy();
ran('copied too early', 'undefined,5');
var require_type = __commonJS((exports) => {
  exports.type = function () { return typeof exports.late; };
  say(exports.type());
  exports.late = 1;
  say(exports.type());
});
require_type();
ran('called too early', 'undefined,number');
var require_declared = __commonJS((exports) => {
  say(type());
  exports.late = 1;
  say(type());
  function type() { return typeof exports.late; }
});
require_declared();
ran('declared further down', 'undefined,number');
var require_self = __commonJS((exports) => {
  exports.count = typeof exports.count === 'undefined' ? 1 : 2;
  exports.list = [ typeof exports.list ];
  say(exports.count), say(exports.list);
});
require_self();
ran('read in its own statement', '1,undefined');

// what a value that nobody sees does
var require_twice = __commonJS((exports) => {
  exports.x = say('first');
  exports.x = 2;
  exports.y = 1;
  exports.x += exports.y++;
});
say(require_twice().x), say(require_twice().y);
ran('written twice', 'first,3,2');

// functions that look at the object they are called on
var require_lender = __commonJS((exports) => {
  exports.name = 'lender';
  exports.who = function () { return this === undefined ? 'nobody' : this.name; };
});
var require_borrower = __commonJS((exports) => {
  const lender = require_lender();
  exports.name = 'borrower';
  exports.who = lender.who;
  say(lender.who()), say(exports.who()), say((0, exports.who)());
});
require_borrower();
ran('this', 'lender,borrower,nobody');
var require_maker = __commonJS((exports) => {
  const make = function (x) { return x ? () => x : function () { return this.name; }; };
  exports.name = 'maker';
  exports.own = make('');
  exports.other = make('other');
  say(exports.own()), say(exports.other());
});
require_maker();
ran('made functions', 'maker,other');
var require_list = __commonJS((exports, module) => {
  function List() { this.length = 0; }
  module.exports = List;
  List.from = Array.from;
  List.isArray = Array.isArray;
  List.key = 'length';
});
say(require_list().from([ 1, 2 ]) instanceof require_list()), say(require_list().isArray([])), say(new (require_list())()[require_list().key]);
ran('builtins', 'true,true,0');

// what every object has
var require_plain = __commonJS((exports) => {
  exports.a = 1;
  say(typeof exports.toString), say(exports.constructor === Object);
});
var require_asked = __commonJS((exports) => {
  exports.a = 1;
  say(exports.hasOwnProperty('a')), say(exports.hasOwnProperty('b'));
});
require_plain(), require_asked();
ran('inherited', 'function,true,true,false');

// properties that can't be written
var require_fixed = __commonJS((exports) => {
  Object.defineProperty(exports, 'get', { enumerable: true, get: function () { return 'got'; } });
  Object.defineProperty(exports, 'value', { value: 'fixed' });
  say(told(() => { exports.get = 1; })), say(told(() => { exports.value = 1; }));
});
require_fixed();
say(require_fixed().get), say(require_fixed().value);
ran('fixed', 'TypeError,TypeError,got,fixed');

// getters that lead to each other are fine as long as nobody reads them
var require_left = __commonJS((exports) => {
  const right = require_right();
  Object.defineProperty(exports, 'x', { enumerable: true, get: function () { return right.x; } });
  exports.name = 'left';
});
var require_right = __commonJS((exports) => {
  const left = require_left();
  Object.defineProperty(exports, 'x', { enumerable: true, get: function () { return left.x; } });
  exports.other = () => left.name;
});
require_left();
say(require_right().other());
ran('circle', 'left');

// a getter that reads another name of what a file exports
var require_try = __commonJS(() => { try { var late_1 = require_late(); } catch {} });
var require_late = __commonJS((exports) => { exports.a = 1; exports.b = { c: 2 }; });
var require_names = __commonJS((exports) => {
  exports.first = require_try();
  exports.late = require_late();
  const late = exports.late;
  Object.defineProperty(exports, 'a', { enumerable: true, get: () => late.a });
  Object.defineProperty(exports, 'c', { enumerable: true, get: () => late.b.c });
});
const names = require_names();
say(names.a), say(names.c);
ran('names in getters', '1,2');

// variables in blocks
var require_block = __commonJS((exports) => {
  say(typeof inTry), say(told(() => inTry.value));
  try {
    var inTry = require_value();
    say(inTry.value);
    null.x;
  } catch { say(inTry.value); }
  if (exports.no) var never = require_value();
  say(inTry.value), say(typeof never);
});
require_block();
ran('blocks', 'undefined,TypeError,1,1,1,undefined');

// an object held by another one, which then holds something else
var require_holder = __commonJS((exports) => {
  exports.value = require_value();
  exports.also = { value: require_value() };
  say(exports.value.value), say(exports.also.value.value), say(exports.value === exports.also.value);
  exports.swap = () => { exports.value = { value: 'swapped' }; };
});
require_holder().swap();
say(require_holder().value.value), say(require_holder().also.value.value);
ran('held', '1,1,true,swapped,1');

// what others do with the object
var require_seen = __commonJS((exports, module) => {
  exports.a = 1;
  kept.push(exports);
  exports.b = () => exports.a;
  exports['c' + exports.a] = 'computed';
  say(module.exports === kept[0]);
});
var seen = require_seen();
kept[0].a = 'changed';
delete kept[0].b;
say(seen.a), say(seen.c1), say(Object.keys(seen)), say('b' in seen);
ran('seen', 'true,changed,computed,a,c1,false');

// a function as what is exported, with more on it
var require_main = __commonJS((exports, module) => {
  exports = module.exports = main;
  exports.version = '1.2';
  function main(x) { return `${x}@${main.version}`; }
  main.again = (...list) => list.map(x => main(x));
});
const main = require_main();
say(main('a')), say(main.again('b', 'c')), say(main.version), say(main.name), say(Object.keys(main));
ran('function', 'a@1.2,b@1.2,c@1.2,1.2,main,version,again');

if (failed) process.exit(1);
