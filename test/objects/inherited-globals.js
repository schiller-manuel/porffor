// the global object inherits from Object.prototype, so its methods can be named without an object
const assert = require('node:assert');
const unknown = process.argv.length > 5;

const early = hasOwnProperty.call({ a: 1 }, 'a') && typeof toString === 'function' && !hasOwnProperty.call({}, 'a');
assert.strictEqual(early, true);

const own = (o, k) => hasOwnProperty.call(o, k);
const o = unknown ? { b: 1 } : { a: 1 };
assert.strictEqual(own(o, 'a'), true);
assert.strictEqual(own(o, 'b'), false);
assert.strictEqual(own(JSON.parse('{"b":2}'), 'b'), true);
assert.strictEqual(hasOwnProperty, Object.prototype.hasOwnProperty);
assert.strictEqual(hasOwnProperty, globalThis.hasOwnProperty);
assert.strictEqual(toString.call(unknown ? {} : []), '[object Array]');
assert.strictEqual(propertyIsEnumerable.call(o, 'a'), true);
assert.strictEqual(isPrototypeOf.call(Object.prototype, o), true);
assert.strictEqual(typeof valueOf, 'function');
assert.strictEqual(typeof neverThere, 'undefined');
assert.throws(() => neverThere, { name: 'ReferenceError', message: 'neverThere is not defined' });

const read = () => added;
const kind = () => typeof added;
assert.throws(read, ReferenceError);
assert.strictEqual(kind(), 'undefined');
Object.prototype.added = unknown ? 6 : 5;
assert.strictEqual(read(), 5);
assert.strictEqual(kind(), 'number');
delete Object.prototype.added;
assert.throws(read, { name: 'ReferenceError', message: 'added is not defined' });
assert.strictEqual(kind(), 'undefined');

Object.defineProperty(Object.prototype, 'asked', { configurable: true, get() { return this === globalThis; } });
assert.strictEqual(asked, true);
delete Object.prototype.asked;

// one of its own hides it
const which = () => valueOf;
assert.strictEqual(which(), Object.prototype.valueOf);
globalThis.valueOf = 7;
assert.strictEqual(which(), 7);
assert.strictEqual(typeof Object.prototype.valueOf, 'function');
delete globalThis.valueOf;
assert.strictEqual(which(), Object.prototype.valueOf);

const locale = () => toLocaleString;
const before = Object.prototype.toLocaleString;
assert.strictEqual(locale(), before);
Object.prototype.toLocaleString = () => 'other';
assert.strictEqual(locale()(), 'other');
delete Object.prototype.toLocaleString;
assert.throws(locale, { name: 'ReferenceError', message: 'toLocaleString is not defined' });
