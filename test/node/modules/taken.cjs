// each finds out about its module by another way
const name = m => typeof m.id === 'string' && m.id.split('/').pop();
(function (m) { exports.parameter = name(m); })(module);
(function (m) { exports.arguments = name(arguments[0]); })(module);
(function (...given) { exports.rest = name(given[0]); })(module);
(function ({ id }) { exports.pattern = typeof id; })(module);
(function (m, id = m.id) { exports.default = typeof id; })(module);
new (function (m) { exports.made = name(m); })(module);
(function (m) { exports.called = name(m); }).call(this, module);
(() => { let m; m = module; exports.assigned = name(m); })();
exports.returned = name((() => module)());
exports.either = name(module || {});
exports.comma = name((0, module));
try { throw module; } catch (m) { exports.thrown = name(m); }
module.go = function () { return name(this); };
exports.method = module.go();
exports.tag = module.go``;
exports.key = name({ id: module['i' + 'd'] });
exports.kinds = [ typeof module, typeof require, typeof require.resolve ].join();
