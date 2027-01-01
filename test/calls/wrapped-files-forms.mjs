// CommonJS files as esbuild and rolldown put them into a bundle, also with short names
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};

let failed = 0;
const log = [];
const test = (what, want, run) => {
  let got;
  try { got = String(run()); } catch (e) { got = e.constructor.name; }
  if (got !== want) { failed++; console.log(`${what}: ${got}, not ${want}`); }
};
const ran = (what, want) => { test(what, want, () => log); log.length = 0; };

var require_a = __commonJS({
  "lib/a.js"(exports, module) {
    "use strict";
    log.push('a');
    var b = require_b();
    module.exports = function a(x) { return b.twice(x) + 1; };
  }
});
var require_b = __commonJS({
  "lib/b.js": (exports) => { log.push('b'); exports.twice = (x) => x * 2; }
});
var a = require_a();
ran('object form', 'a,b');
test('object form', '7,a', () => [ a(3), a.name ]);

// a file that throws throws the next time too, and runs again with this helper
var __commonJS2 = (cb, mod) => function __require2() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
let mayRun = false;
var require_c = __commonJS2({
  "lib/c.js"(exports) { log.push('c'); if (!mayRun) throw new RangeError('not yet'); exports.c = 1; }
});
var require_d = __commonJS2({ "lib/d.js"(exports) { log.push('d'); exports.d = require_c().c; } });
var require_e = __commonJS2({ "lib/e.js"(exports) { log.push('e'); exports.e = 1; } });
let caught = [];
try { require_d(); } catch (e) { caught.push(e.message); }
try { require_c(); } catch (e) { caught.push(e.message); }
mayRun = true;
var d = require_d(), e = require_e();
ran('file that throws', 'd,c,c,d,c,e');
test('file that throws', 'not yet,not yet,1,1', () => [ ...caught, d.d, e.e ]);

// several in one variable statement, names as short as the ones in the files
var n = Object.getOwnPropertyNames, t = (o, i) => () => (i || o((i = { exports: {} }).exports, i), i.exports), r = (o, i) => () => (i || (o((i = { exports: {} }).exports, i), o = null), i.exports);
var s = t((o, i) => { var exports = 'own', module = [ 'own' ]; module.push(exports); o.names = module; i.exports.t = typeof t; }), u = r((i, o) => {
  o.exports = class o { static i = i; has() { return s().names; } };
}), v = t((o) => { let i = 1; o.next = () => i++; }), w = s(), x = u(), y = v();
test('short names', 'own,own,function,true,object', () => [ new x().has(), w.t, x.name === 'o', typeof x.i ]);
test('short names', '1,2', () => [ y.next(), y.next() ]);

// newer rolldown
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod), cb = null), mod.exports);
var require_f = __commonJSMin(((exports, module) => { log.push('f'); module.exports = { f: require_g().g }; }));
var require_g = __commonJSMin((exports) => { exports.g = 'g'; });
var f = require_f();
test('rolldown', 'g,f', () => [ f.f, log.pop() ]);

// a body that is an expression
var require_h = t((exports, module) => module.exports = { h: 1 });
var require_i = t((exports, module) => (exports.i = 1, exports.j = 2, void 0));
var h = require_h(), i = require_i();
test('expression', '1,1,2', () => [ h.h, i.i, i.j ]);

// as TypeScript writes it: a function of the file's own called with its parameters
var require_j = t((exports) => {
  var __exportStar = (m, exports2) => { for (var p in m) if (p !== 'default' && !Object.prototype.hasOwnProperty.call(exports2, p)) exports2[p] = m[p]; };
  Object.defineProperty(exports, '__esModule', { value: true });
  __exportStar(require_h(), exports);
  __exportStar(require_i(), exports);
});
var j = require_j();
test('all of another file', 'h,i,j', () => Object.keys(j));

// a variable called like the parameter is the parameter
var require_k = t((exports, module) => { exports.lost = 1; var exports = module.exports = { k: 1 }; exports.l = () => exports.k + 1; });
var require_l = t((exports, module) => { var exports; exports.kept = 1; });
var k = require_k(), l = require_l();
test('own variable called exports', 'k,l,2,1', () => [ ...Object.keys(k), k.l(), l.kept ]);
if (failed > 0) throw new Error(failed + ' failed');
