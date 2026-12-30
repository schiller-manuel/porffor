globalThis.ran.push('outer.cjs');
const get = () => require('./inner.cjs');
exports.before = globalThis.ran.length;
exports.inner = get().name;
exports.shared = require('./shared.cjs').name;
globalThis.ran.push('outer ends');
