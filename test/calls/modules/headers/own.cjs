var module = module || {}, name = 'module';
module.next = x => x + 7;
exports.next = module.next;
exports.kind = typeof module;
exports.inner = (function (module, require) { return typeof module + typeof require; })(name);
