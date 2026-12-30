const shared = require('./shared.cjs');
globalThis.ran.push('inner.cjs with ' + shared.name);
exports.name = 'inner';
// still running
exports.outer = Object.keys(require('./outer.cjs')).join('+');
globalThis.ran.push('outer has only ' + exports.outer);
