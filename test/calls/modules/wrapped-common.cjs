// a bundle that is a CommonJS file itself
var __commonJS = (cb, mod) => function () { return mod || (0, cb[Object.keys(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports; };
var require_first = __commonJS({ 'first.js'(exports2) { exports2.first = module.exports.before; } });
var require_second = __commonJS({ 'second.js'(exports2, module2) { module2.exports = (x) => [ x, require_first().first ].join(); } });
exports.before = 'before';
var second = require_second();
exports.second = second;
exports.require_first = require_first;
