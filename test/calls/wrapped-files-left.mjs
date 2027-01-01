// CommonJS files in a bundle that have to stay functions, and what looks like one
var __commonJS = (cb, mod) => () => (mod || cb((mod = { exports: {} }).exports, mod), mod.exports);

let failed = 0;
const log = [];
const test = (what, want, run) => {
  let got;
  try { got = String(run()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${what}: ${got}, not ${want}`); }
};
const ran = (what, want) => { test(what, want, () => log); log.length = 0; };

// return, this and arguments
var require_a = __commonJS((exports) => { exports.a = 1; if (exports.a === 1) return; exports.b = 2; });
var require_b = __commonJS(function (exports) { exports.count = arguments.length; exports.self = this === undefined; });
var require_c = __commonJS(function (exports, module) { exports.inner = (() => typeof this)(); exports.own = function () { return this === exports; }; });
var a = require_a(), b = require_b(), c = require_c();
test('return', 'a', () => Object.keys(a));
test('arguments', '2,true', () => [ b.count, b.self ]);
test('this', 'undefined,true', () => [ c.inner, c.own() ]);

// a file only such a file requires
var require_d = __commonJS((exports) => { log.push('d'); exports.d = require_e().e; return; });
var require_e = __commonJS((exports) => { log.push('e'); exports.e = 'e'; });
var d = require_d();
ran('from a function', 'd,e');
test('from a function', 'e,true', () => [ d.d, require_e() === require_e() ]);

// used in another way than being called
var require_f = __commonJS((exports) => { log.push('f'); exports.f = 1; });
var require_g = __commonJS((exports) => { log.push('g'); exports.g = 1; });
var require_h = __commonJS((exports) => { log.push('h'); exports.h = 1; });
const all = [ require_f ];
var g = require_g(1), h = require_h?.();
ran('used as values', 'g,h');
test('used as values', '1,1,1,true', () => [ all[0]().f, g.g, h.h, all[0]() === require_f() ]);
log.length = 0;

// written to
var require_i = __commonJS((exports) => { exports.i = 1; });
const first = require_i();
require_i = () => ({ i: 2 });
test('replaced', '1,2', () => [ first.i, require_i().i ]);
var require_j = __commonJS((exports) => { exports.j = 1; });
var require_j = __commonJS((exports) => { exports.j = 2; });
test('declared twice', '2', () => require_j().j);

// names of the parameters
var require_k = __commonJS((exports, module) => { module = { exports: 'other' }; exports.k = module.exports; });
var require_l = __commonJS((exports, module) => { var module = module ?? 'none'; exports.l = typeof module; });
var require_m = __commonJS((exports, { id = 'none' }) => { exports.id = id; });
var require_n = __commonJS((exports, module, third) => { exports.third = third; });
var kFile = require_k(), lFile = require_l(), mFile = require_m(), nFile = require_n();
test('parameters', 'other,object,none,true', () => [ kFile.k, lFile.l, mFile.id, nFile.third === undefined ]);

// what comes before in the same statement can matter
let state = 'before';
const read = { get state() { return state; } };
var require_o = __commonJS((exports) => { state = 'after'; exports.o = 1; });
var order = [ read.state, require_o().o, read.state ];
test('order', 'before,1,after', () => order);
let word = 'before';
var require_p = __commonJS((exports) => { word = 'after'; exports.p = 1; });
var order2 = [ word, require_p().p, word ];
test('order', 'before,1,after', () => order2);
var require_q = __commonJS((exports, module) => { module.exports = { q: 1, change() { module.exports = { q: 2 }; } }; });
var require_r = __commonJS((exports) => { require_q().change(); exports.r = 1; });
var q = require_q(), order3 = [ require_q().q, require_r().r, require_q().q ];
test('order', '1,1,2', () => order3);

// may run at any time
function later() { return require_s().s; }
var require_s = __commonJS((exports) => { log.push('s'); exports.s = typeof word; });
later();
ran('first from a function', 's');
var require_t = __commonJS((exports) => { log.push('t'); exports.t = 1; });
var require_u = __commonJS((exports) => { log.push('u'); exports.u = 1; });
for (let i = 0; i < 2; i++) require_t();
do require_u(); while (log.length < 2);
ran('in loops', 't,u');
var require_v = __commonJS((exports) => { log.push('v'); exports.v = 1; });
var require_w = __commonJS((exports) => { log.push('w'); exports.w = 1; });
const { x = require_v().v } = {}, { y = require_w().w } = { y: 'y' };
ran('in patterns', 'v');
class Maybe { static x = require_w().w; [require_v().v]() { return 'v'; } later() { return require_w().w; } }
ran('in a class', 'w');
test('in a class', '1,y,1,v,1', () => [ x, y, Maybe.x, new Maybe()[1](), new Maybe().later() ]);

// eval can ask for anything
var require_x = __commonJS((exports) => { var hidden = 'x'; exports.x = eval('hidden + 1'); });
var xFile = require_x();
test('eval', 'x1', () => xFile.x);

// not such functions
var __twice = (cb, mod) => () => (mod || cb((mod = { exports: {} }).exports, mod), cb(mod.exports, mod), mod.exports);
var require_y = __twice((exports) => { exports.runs = (exports.runs ?? 0) + 1; });
var y1 = require_y(), y2 = require_y();
test('runs each time', '3', () => y1.runs);
var __other = (cb, mod) => () => (mod || cb((mod = { exports: { given: true } }).exports, mod), mod.exports);
var require_z = __other((exports) => { exports.z = 1; });
var z = require_z();
test('other exports', 'given,z', () => Object.keys(z));
{
  // a wrapper that is another function later
  let calls = 0;
  var __lazy = (cb, mod) => () => (mod || cb((mod = { exports: {} }).exports, mod), mod.exports);
  __lazy = (cb) => () => { calls++; return { exports: cb }; };
  var require_0 = __lazy(() => 'zero');
  var zero = require_0();
  test('helper replaced', '1,zero', () => [ calls, zero.exports() ]);
}
if (failed > 0) throw new Error(failed + ' failed');
