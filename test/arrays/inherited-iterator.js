// objects that inherit how they are iterated from arrays, texts and collections
const same = (got, want, name) => { if (String(got) !== want) throw new Error(`${name}: got ${got}, want ${want}`); };
const said = f => { try { return f(); } catch (e) { return e.name; } };

const made = Object.create(Array.prototype);
made[0] = 'a'; made[1] = 'b'; made.length = 2;
same([ ...made ].join('-'), 'a-b', 'Object.create');

function List() { this[0] = 'a'; this[1] = 'b'; this.length = 2; }
List.prototype = Object.create(Array.prototype);
let all = '';
for (const x of new List()) all += x;
same(all, 'ab', 'for of');
const [ first, second, third ] = new List();
same(`${first}${second}${third}`, 'abundefined', 'taken apart');

const numbers = { __proto__: Array.prototype, length: 2, 0: 3, 1: 4 };
same(Math.max(...numbers), '4', 'arguments of a function of the language');
const sum = (...list) => list.reduce((x, y) => x + y, 0);
same(sum(...numbers, 1, ...numbers), '15', 'arguments');

same([ ...Object('abc') ].join('-'), 'a-b-c', 'text as an object');
same(said(() => [ ...Object(5) ].length), 'TypeError', 'number as an object');
same(said(() => [ ...Object.create(String.prototype) ].length), 'TypeError', 'inherits from texts');
same(said(() => [ ...Object.create(Map.prototype) ].length), 'TypeError', 'inherits from maps');
same(said(() => [ ...Object.create({ b: 2 }) ].length), 'TypeError', 'plain');
