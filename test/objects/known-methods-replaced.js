// methods that are replaced, removed or found elsewhere once a prototype is another one
const assert = (x, y, text) => { if (x !== y) throw new Error(`${text}: ${String(x)} instead of ${String(y)}`); };
const { hasOwnProperty, propertyIsEnumerable } = Object.prototype;
const [ one ] = JSON.parse('[1]').map(() => ({
  has: (o, k) => Object.prototype.hasOwnProperty.call(o, k),
  lists: (o, k) => Array.prototype.propertyIsEnumerable.call(o, k)
}));
const some = JSON.parse('{ "a": 1, "list": [ 1 ] }');
assert(one.has(some, 'a'), true, 'before');
assert(one.lists(some.list, 0), true, 'before, lists');
Object.prototype.hasOwnProperty = function (k) { return 'mine ' + k; };
assert(one.has(some, 'a'), 'mine a', 'replaced');
Object.prototype.hasOwnProperty = hasOwnProperty;
assert(one.has(some, 'b'), false, 'put back');
delete Object.prototype.propertyIsEnumerable;
let text = 'nothing';
try { one.lists(some.list, 0); } catch (e) { text = e.constructor.name; }
assert(text, 'TypeError', 'removed');
Object.setPrototypeOf(Array.prototype, { propertyIsEnumerable: k => 'above ' + k });
assert(one.lists(some.list, 0), 'above 0', 'another prototype');
Object.setPrototypeOf(Array.prototype, Object.prototype);
Object.prototype.propertyIsEnumerable = propertyIsEnumerable;
assert(one.lists(some.list, 0), true, 'as before');
console.log('ok');
