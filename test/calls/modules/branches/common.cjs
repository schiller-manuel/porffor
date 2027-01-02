try {
  exports.missing.x;
  var tried = { a: 1 };
} catch {}
exports.read = () => [ typeof tried, tried?.a, tried === undefined ].join();
if (!tried) var found = { a: 2 };
exports.found = found.a;
