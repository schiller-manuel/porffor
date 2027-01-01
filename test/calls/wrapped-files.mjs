// CommonJS files as bun puts them into a bundle: each runs where it is first required, once
var __create = Object.create;
var __getProtoOf = Object.getPrototypeOf;
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __toESM = (mod, isNodeMode, target) => {
  target = mod != null ? __create(__getProtoOf(mod)) : {};
  const to = isNodeMode || !mod || !mod.__esModule ? __defProp(target, 'default', { value: mod, enumerable: true }) : target;
  for (let key of __getOwnPropNames(mod))
    if (!__hasOwnProp.call(to, key)) __defProp(to, key, { get: () => mod[key], enumerable: true });
  return to;
};
var __commonJS = (cb, mod) => () => (mod || cb((mod = { exports: {} }).exports, mod), mod.exports);

let failed = 0;
const log = [];
const test = (what, want, run) => {
  let got;
  try { got = String(run()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${what}: ${got}, not ${want}`); }
};
const ran = (what, want) => { test(what, want, () => log); log.length = 0; };

// a class, a function and a constant with the same names in two files
var require_range = __commonJS((exports, module) => {
  log.push('range');
  const limit = 3;
  class Range {
    constructor(x) { this.x = x; }
    get() { return this.x < limit ? this.x : limit; }
  }
  function twice(x) { return x * 2; }
  Range.twice = twice;
  module.exports = Range;
});
var require_list = __commonJS((exports) => {
  log.push('list');
  Object.defineProperty(exports, '__esModule', { value: true });
  const Range = require_range(), limit = 10;
  function twice(x) { return x + x + limit; }
  exports.make = (x) => new Range(x);
  exports.twice = twice;
  exports.count = 0;
  exports.next = () => ++exports.count;
});
log.push('start');
var import_list = __toESM(require_list(), 1);
var Range = require_range();
ran('order', 'start,list,range');
test('class', '1,3', () => [ import_list.make(1).get(), new Range(7).get() ]);
test('functions of one name', '8,18', () => [ Range.twice(4), import_list.twice(4) ]);
test('names', 'Range,twice,', () => [ Range.name, import_list.twice.name, import_list.make.name ]);
test('own state', '1,2,2', () => [ import_list.next(), import_list.next(), require_list().count ]);
test('one object', 'true,true', () => [ require_list() === require_list(), require_range() === Range ]);

// each gives what it exported so far
var require_a = __commonJS((exports) => {
  exports.early = 1;
  const b = require_b();
  exports.late = b.seen + 10;
  exports.askB = () => b.askA();
});
var require_b = __commonJS((exports) => {
  const a = require_a();
  exports.seen = a.early;
  exports.keys = Object.keys(a).join();
  exports.askA = () => a.late;
});
var aFile = require_a(), bFile = require_b();
test('circular', '1,11,11,early', () => [ aFile.early, aFile.late, aFile.askB(), bFile.keys ]);

// the first exports are what the other one got
var require_c = __commonJS((exports, module) => {
  exports.old = true;
  const d = require_d();
  module.exports = { old: false, d };
});
var require_d = __commonJS((exports, module) => {
  const c = require_c();
  module.exports = () => [ c.old, require_c().old ];
});
var cFile = require_c();
test('exports replaced later', 'false,true,false', () => [ cFile.old, cFile.d() ]);

// what runs before and after a file in one statement
const say = (x) => { log.push(x); return x; };
var require_e = __commonJS((exports) => { say('e'); exports.e = 1; });
var require_f = __commonJS((exports) => { say('f'); exports.f = 2; });
var require_g = __commonJS((exports) => { say('g'); exports.g = 3; });
var require_h = __commonJS((exports) => { say('h'); exports.h = 4; });
var sum = require_e().e + say(10) + require_f().f;
ran('in one sum', 'e,10,f');
var both = { g: require_g(), h: require_h(), again: require_g() };
ran('in one object', 'g,h');
test('values', '13,3,4,true', () => [ sum, both.g.g, both.h.h, both.g === both.again ]);

// maybe never
var require_i = __commonJS((exports) => { say('i'); exports.name = 'i'; });
var require_j = __commonJS((exports) => { say('j'); exports.name = 'j'; });
var require_k = __commonJS((exports) => { say('k'); exports.name = 'k' + require_l().name; });
var require_l = __commonJS((exports) => { say('l'); exports.name = 'l'; });
var chosen;
if (log.length === 0) chosen = require_i(); else chosen = require_j();
ran('condition', 'i');
var picked = log.length > 0 && require_j();
ran('and', '');
const lazy = () => require_k().name;
ran('in a function', '');
test('called', 'kl,kl', () => [ lazy(), lazy() ]);
ran('called', 'k,l');
test('required later', 'l,j', () => [ require_l().name, require_j().name ]);
ran('required later', 'j');
test('values', 'i,false', () => [ chosen.name, picked ]);

// in a function that runs before the statement with the first require
var require_m = __commonJS((exports) => { say('m'); exports.m = 1; });
function early() { return require_m().m; }
early();
ran('hoisted function', 'm');
var mFile = require_m();
ran('hoisted function', '');

// before its variable has a value
let tooEarly;
try { require_n(); } catch (e) { tooEarly = e.constructor.name; }
var require_n = __commonJS((exports) => { exports.n = 5; });
test('too early', 'TypeError,5', () => [ tooEarly, require_n().n ]);

// a file in a file, in the parts of a loop and of a class
var require_o = __commonJS((exports) => { say('o'); exports.list = [ 1, 2, 3 ]; exports.Base = class { base() { return 'base'; } }; });
var require_p = __commonJS((exports) => {
  let sum = 0;
  for (const x of require_o().list) sum += x;
  for (let i = 0, { list } = require_o(); i < list.length; i++) sum += list[i];
  exports.sum = sum;
  exports.Class = class extends require_o().Base { own() { return this.base() + sum; } };
});
var pFile = require_p();
test('loops and classes', '12,base12', () => [ pFile.sum, new pFile.Class().own() ]);
log.length = 0;

// exports called at once
var require_q = __commonJS((exports, module) => { module.exports = function (x) { return [ this === undefined, x ]; }; });
var qValue = require_q()(1), qTag = require_q()`a`;
test('called at once', 'true,1', () => qValue);
test('as a tag', 'true,a', () => qTag);

// only for what it does
var require_r = __commonJS(() => { say('r'); });
var require_s = __commonJS((exports) => { say('s'); require_r(); });
require_s();
require_r();
ran('nothing exported', 's,r');

// module and exports in other ways
var require_t = __commonJS((exports, module) => {
  var root = typeof module == 'object' && module && module.exports === exports ? module : null;
  (root.exports = function t() { return 't'; }).t = 1;
  exports.lost = true;
});
var require_u = __commonJS((exports, module) => {
  exports = module.exports = { u: 1 };
  exports.v = 2;
});
var require_v = __commonJS((exports, module) => { Object.assign(module.exports, { a: 1 }); module.id = 'v'; exports.id = module.id; });
var tFile = require_t(), uFile = require_u(), vFile = require_v();
test('module as a value', 't,1,', () => [ tFile(), tFile.t, tFile.lost ]);
test('exports assigned', '1,2', () => [ uFile.u, uFile.v ]);
test('properties of module', '1,v', () => [ vFile.a, vFile.id ]);

// a class used above its declaration, only from functions
var require_w = __commonJS((exports) => {
  exports.make = () => new Later(4);
  class Later { constructor(x) { this.x = x; } copy() { return new Later(this.x + 1); } }
  exports.name = Later.name;
});
var wFile = require_w();
test('class used above it', '4,5,Later', () => [ wFile.make().x, wFile.make().copy().x, wFile.name ]);

// shorthands, patterns and names of properties
var require_x = __commonJS((exports, module) => {
  const value = 1, other = 2, exportsOther = 3;
  const { value: renamed, other: other2 = 5 } = { value, other };
  let key = 'k';
  module.exports = { value, other, exportsOther, renamed, other2, key, [key]: 7, exports: 8, module: 9, get now() { return key; }, set now(x) { key = x; } };
});
var xFile = require_x();
xFile.now = 'z';
test('shorthands', '1,2,3,1,2,k,7,8,9,z', () => Object.values(xFile));

// switch, try, labels and blocks
var require_y = __commonJS((exports) => {
  { let hidden = 1; exports.a = () => hidden++; }
  { var shown = 2; exports.b = shown; }
  switch (exports.b) { case 2: { exports.c = 'two'; break; } default: exports.c = 'none'; }
  outer: for (const x of [ 1, 2 ]) { for (;;) continue outer; }
  try { null.x; } catch (e) { exports.d = e instanceof TypeError; }
  for (var i = 0; i < 3; i++) exports.e = i;
  exports.f = i;
});
var yFile = require_y();
test('statements', '1,2,2,two,true,2,3', () => [ yFile.a(), yFile.a(), yFile.b, yFile.c, yFile.d, yFile.e, yFile.f ]);

if (failed > 0) throw new Error(failed + ' failed');
