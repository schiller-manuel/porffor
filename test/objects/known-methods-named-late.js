// the same when the name of the getter is only known when it runs
const assert = (x, y, text) => { if (x !== y) throw new Error(`${text}: ${String(x)} instead of ${String(y)}`); };
const { hasOwnProperty } = Object.prototype, [ name, other ] = JSON.parse('[ "hasOwnProperty", "a" ]');
let asked = 0;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), some = JSON.parse('{ "a": 1 }');
assert(has(some, 'a'), true, 'before');
Object.defineProperty(Object.prototype, name, { get() { asked++; return hasOwnProperty; }, configurable: true });
assert(has(some, other), true, 'own');
assert(has(some, 'b'), false, 'not own');
Object.prototype.hasOwnProperty;
assert(asked, 3, 'each time');
console.log('ok');
