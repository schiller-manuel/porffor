// lists and functions as prototypes: what they have besides properties is inherited too
const said = [], say = (...x) => said.push(x.map(String).join(' '));
const many = process.argv.length > 99 ? 4 : 3;
const names = x => { const list = []; for (const k in x) list.push(k); return list.join(); };

// the old way to make something that is nearly an array
function Stack() { this.length = 0; }
Stack.prototype = [];
Stack.prototype.peek = function () { return this[this.length - 1]; };
const stack = new Stack();
for (let i = 0; i < many; i++) stack.push(i * 2);
say(stack.length, stack.peek(), stack[0], stack[many], stack.join('-'), stack instanceof Array, Array.isArray(stack), stack.pop(), stack.length);

function List(first) { if (first) this[0] = first; }
List.prototype = [ 5, 6, 7 ];
const list = new List(), other = new List('own');
let sum = '';
for (let i = 0; i < list.length; i++) sum += list[i] + ',' + other[i] + ' ';
say(sum, list.length, list['1'], list[3], 1 in list, 3 in list, 'length' in list, Object.keys(other).join(), names(list), list.hasOwnProperty(1), list.hasOwnProperty('length'));

class Row { constructor(x) { this.x = x; } at(i) { return this[i]; } }
Object.setPrototypeOf(Row.prototype, [ 'a', 'b' ]);
const row = new Row(1);
say(row.x, row.at(0), row.at(many - 2), row.at(many), row[1], row.length);

const made = Object.create([ 1.5, 2.5 ]), literal = { __proto__: [ many, 'z' ], y: 1 };
say(made[0], made[many - 2], made.length, literal[0], literal[many - 2], literal.length, literal.y);

const given = function () { return Object.create(arguments); }(8, many);
say(given[0], given[many - 2], given[many], given.length);

function Named(a, b) {}
Named.prototype = function twice(x) { return x * 2; };
const named = new Named(1, 2), held = Object.create(Named), below = { __proto__: class Above { static z = 1; } };
say(named.name, named.length, held.name, held.length, below.name, below.length, below.z);

const letters = Object.create(new String('abc'));
say(letters[1], letters[many - 1], letters.length);

const want = [
  '3 4 0 undefined 0-2-4 true false 4 2',
  '5,own 6,6 7,7  3 6 undefined true false true 0 0,1,2 false false',
  '1 a b undefined b 2',
  '1.5 2.5 2 3 z 2 1',
  '8 3 undefined 2',
  'twice 1 Named 2 Above 0 1',
  'b c 3'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
