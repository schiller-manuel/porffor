// esbuild's `__require` used as a value and with names only known when it runs, and what only looks like it
import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);
import util from 'node:util';
import path from 'node:path';
import { __require as shared } from './modules/esbuild-chunk.mjs';
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var old = typeof require !== "undefined" ? require : (x) => { throw new Error('Dynamic require of "' + x + '" is not supported'); }, alias = old;

const later = process.argv.length > 100;
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${actual}, not ${expected}`); };
const given = f => { try { return f(); } catch (e) { return `${e.name} ${e.code}`; } };
check([ __require, old, alias ].every(x => x === require), true, 'all of them are require');
check(shared === require, false, 'each file has its own');
check([ typeof __require.resolve, __require.resolve('util'), old.name ].join(), 'function,util,require', 'properties');
check([ 'util', 'path' ].map(x => __require(x)).join() === [ util, path ].join(), true, 'names only known when it runs');
check(__require(later ? 'path' : 'util') === util && shared(later ? 'path' : 'util') === util, true, 'one of two names');
check(given(() => __require('a-package-left-out')), 'Error MODULE_NOT_FOUND', 'a package that is not there');
check(given(() => __require(later ? 'util' : 'another-package')), 'Error MODULE_NOT_FOUND', 'another one');

// a require that changes: what was there at that time
let changed = __cr(import.meta.url);
var before = (x => typeof changed !== 'undefined' ? changed : x)(function (x) { return 'none ' + x; });
changed = x => 'mine ' + x;
var after = (x => typeof changed !== 'undefined' ? changed : x)(function (x) { return 'none ' + x; });
check(before('util') === util && after('util') === 'mine util' && changed('util') === 'mine util', true, 'require assigned');

// the helper changes
var own = (x => typeof require !== 'undefined' ? require : x)(function (x) { return 'none ' + x; });
check(own('util'), util, 'before it changes');
own = x => 'own ' + x;
check(own('util'), 'own util', 'helper assigned');

// there is none yet
var early = (x => typeof late !== 'undefined' ? late : x)(function (x) { return 'none ' + x; });
var late = __cr(import.meta.url);
check(early('util') === 'none util' && late('util') === util, true, 'require made later');

// the parameter has its name, others ask the other way round, for another one or give a promise
var param = (require => typeof require !== 'undefined' ? require : 0)(function (x) { return 'given ' + x; });
var turned = (x => typeof require === 'undefined' ? require : x)(function (x) { return 'given ' + x; });
var other = (x => typeof nothing !== 'undefined' ? require : x)(function (x) { return 'given ' + x; });
var promised = (async x => typeof require !== 'undefined' ? require : x)(function (x) { return 'given ' + x; });
check([ param('util'), turned('util'), other('util'), typeof promised ].join(), 'given util,given util,given util,object', 'things like it');
const inside = require => { var __require = (x => typeof require !== 'undefined' ? require : x)(x => 'none ' + x); return __require('util'); };
check(inside(x => 'parameter ' + x), 'parameter util', 'in a function');
