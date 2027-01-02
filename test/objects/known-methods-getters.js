// getters that give the language's own methods run each time one is taken
const assert = (x, y, text) => { if (x !== y) throw new Error(`${text}: ${String(x)} instead of ${String(y)}`); };
const { hasOwnProperty, isPrototypeOf } = Object.prototype;
let asked = 0, below = 0;
Object.defineProperty(Object.prototype, 'hasOwnProperty', { get() { asked++; return hasOwnProperty; }, configurable: true });
Object.defineProperty(Array.prototype, 'isPrototypeOf', { get() { below++; return isPrototypeOf; }, configurable: true });
const [ one ] = JSON.parse('[1]').map(() => ({
  has: (o, k) => Object.prototype.hasOwnProperty.call(o, k),
  lists: (o, k) => Array.prototype.hasOwnProperty.call(o, k),
  above: o => Array.prototype.isPrototypeOf.call(Array.prototype, o),
  only: () => { Object.prototype.hasOwnProperty; }
}));
const some = JSON.parse('{ "a": 1, "list": [] }');
assert(one.has(some, 'a'), true, 'own');
assert(asked, 1, 'once');
assert(one.has(some, 'b'), false, 'not own');
assert(asked, 2, 'twice');
assert(one.lists(some.list, 'length'), true, 'found further up');
assert(asked, 3, 'the getter of what is above');
one.only();
assert(asked, 4, 'only read');
assert(one.above(some.list), true, 'a list');
assert(one.above(some), false, 'no list');
assert(below, 2, 'in front of the one of Object.prototype');
// and when it is found on an object put in between
let between = 0;
const { propertyIsEnumerable } = Object.prototype;
Object.setPrototypeOf(Array.prototype, { get propertyIsEnumerable() { between++; return propertyIsEnumerable; } });
const [ other ] = JSON.parse('[1]').map(() => ({ listed: (o, k) => Array.prototype.propertyIsEnumerable.call(o, k) }));
assert(other.listed(some.list, 'length'), false, 'not enumerable');
assert(other.listed(some, 'a'), true, 'enumerable');
assert(between, 2, 'in between');
console.log('ok');
