const m = module;
m.exports.kinds = [ typeof module, typeof require, typeof exports, typeof define ].join();
module && (m.exports.and = 1);
if (!module) exports.not = 1;
module || (exports.or = 1);
exports.either = module ? !!module : 0;
exports.next = typeof require === 'function' ? x => require('./dep.cjs').double(x) + 6 : null;
