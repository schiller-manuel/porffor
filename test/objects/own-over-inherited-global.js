// a property of the global object hides what it inherits as long as it is there, in a program without anything unknown in it
const assert = { strictEqual(a, b) { if (a !== b) throw new Error(`${String(a)} instead of ${String(b)}`); } };
const later = Math.random() < 2 ? 7 : 8;
assert.strictEqual(typeof valueOf, 'function');
const which = () => valueOf, kind = () => typeof valueOf;
assert.strictEqual(which(), Object.prototype.valueOf);
assert.strictEqual(kind(), 'function');
globalThis.valueOf = later;
assert.strictEqual(which(), 7);
assert.strictEqual(kind(), 'number');
assert.strictEqual(typeof Object.prototype.valueOf, 'function');
delete globalThis.valueOf;
assert.strictEqual(which(), Object.prototype.valueOf);
assert.strictEqual(kind(), 'function');
console.log('ok');
