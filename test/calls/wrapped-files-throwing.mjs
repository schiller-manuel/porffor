// CommonJS files as esbuild puts them into a bundle since 0.28: what a file does when the program runs is inside of the helper's try
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${actual}, not ${expected}`); };
const now = process.argv.length < 100;

var require_a = __commonJS({ "lib/a.js"(exports) { var given = now ? 'now' : 'never'; exports.a = given; exports.twice = x => x * 2; } });
var require_b = __commonJS({ "lib/b.js"(exports, module) { var a = require_a(), text = a.a + '!'; module.exports = { a, text, list: [ 1, 2 ].map(a.twice) }; } });
var b = require_b();
check([ b.text, b.list, b === require_b(), b.a === require_a() ].join(), 'now!,2,4,true,true', 'values known when it runs');

// others do more in their handler, or give something else
var log = [];
var logged = (cb, mod) => () => { try { return mod || cb((mod = { exports: {} }).exports), mod.exports; } catch (e) { mod = 0; log.push(e.name); throw e; } };
var given = (cb, mod) => () => { try { return mod || cb((mod = { exports: {} }).exports), mod.exports; } catch (e) { return { given: e.name }; } };
var other = (cb, mod) => () => { try { return mod || cb((mod = { exports: {} }).exports), mod.exports; } catch (e) { mod = 0; throw new RangeError(e.name); } };
var last = (cb, mod) => () => { try { return mod || cb((mod = { exports: {} }).exports), mod.exports; } catch (e) { mod = 0; throw e; } finally { log.push('last'); } };
var file = exports => { exports.before = 1; if (now) null.x; exports.after = 2; };
var c = given(file), d = c();
check(d.given + c().before, 'TypeError1', 'a handler that returns');
var names = [];
for (const f of [ logged, other, last ]) try { f(file)(); } catch (e) { names.push(e.name); }
check(names + ' ' + log, 'TypeError,RangeError,TypeError TypeError,last', 'handlers that do more');

// nothing catches this one: the files run again when they are asked for later
let may = false, failed = 0;
var require_e = __commonJS({ "lib/e.js"(exports) { exports.name = 'e'; if (now && !may) null.x; exports.done = true; } });
var require_f = __commonJS({ "lib/f.js"(exports) { exports.name = 'f'; exports.e = require_e(); } });
var require_g = __commonJS({ "lib/g.js"(exports) { exports.name = 'g'; exports.f = require_f(); } });
process.on('uncaughtException', e => {
  may = true;
  check(e.name + failed, 'TypeError1', 'what is thrown');
  const g = require_g();
  check([ g.name, g.f.name, g.f.e.name, g.f.e.done, require_e() === g.f.e ].join(), 'g,f,e,true,true', 'run again');
  console.log('ran again');
});
try { require_g(); } catch (e) { failed = 1; throw e; }
