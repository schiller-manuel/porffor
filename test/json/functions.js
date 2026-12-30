const said = [], say = (...a) => said.push(a.map(String).join(' '));
class Rule { constructor(name, check) { this.name = name; this.check = check; this.of = [ 1 ]; } }
const rules = [ new Rule('number', Number), new Rule('max', Math.max), new Rule('own', x => x), new Rule('none', null) ];
say(JSON.stringify(rules), rules[0].check('5') + rules[1].check(1, 2) + rules[2].check(3));
say(JSON.stringify({ a: parseInt, b: [ parseInt, Map ], c: 1 }), JSON.stringify(parseInt), JSON.stringify([ rules[0].check ], null, 1));
// one of many
const some = Object.prototype[[ 'toString', 'valueOf' ][rules.length & 1]], listed = { some, list: [ some ], rule: rules[3] };
say(JSON.stringify(listed), typeof listed.some, listed.rule.of.length);
// functions of programs on them, by a name and by names only known later
const calls = [];
class Kept { constructor(x) { this.x = x; this.in = [ x, { x } ]; } get twice() { return this.x * 2; } }
const kept = new Kept(4);
const give = (f, k, v) => { f[k] = v; };
[ 'other', 'toJSON', 'toString' ].forEach((k, n) => give(Math.min, k, function (key) { calls.push(n + key + (this === Math.min)); return n === 1 ? kept : 'no'; }));
say(JSON.stringify({ a: Math.min, b: [ Math.min ], c: Math.max }), calls, kept.twice);
Number.toJSON = function (key) { return key ? { key, rule: rules[1] } : undefined; };
say(JSON.stringify(rules), JSON.stringify(Number), JSON.stringify([ Number ], null, 2));
delete Number.toJSON;
say(JSON.stringify(rules[0]));
Function.prototype.toJSON = function (key) { return this.name + '@' + key; };
say(JSON.stringify(rules), JSON.stringify({ a: Math.max, b: () => 1 }));
give(Function.prototype, 'toJSON', () => { throw new RangeError('not this'); });
try { JSON.stringify(rules); } catch (e) { say(e.name, e.message, kept.in[1].x); }
delete Function.prototype.toJSON;
say(JSON.stringify(rules), JSON.stringify(kept));
// functions of the program with a text
const plus = x => x + 1, bound = plus.bind(null, 4);
plus.toJSON = () => 'plus';
bound.toJSON = function (key) { return [ key, this === bound, this() ]; };
class Unit { static toJSON() { return 'Unit'; } }
say(JSON.stringify({ plus, bound, Unit, b: 1 }), JSON.stringify([ new Rule('plus', plus), new Rule('bound', bound), new Rule('unit', Unit) ]), plus(1), bound());

const want = [
  '[{"name":"number","of":[1]},{"name":"max","of":[1]},{"name":"own","of":[1]},{"name":"none","check":null,"of":[1]}] 10',
  "{\"b\":[null,null],\"c\":1} undefined [\n null\n]",
  '{"list":[null],"rule":{"name":"none","check":null,"of":[1]}} function 1',
  '{"a":{"x":4,"in":[4,{"x":4}]},"b":[{"x":4,"in":[4,{"x":4}]}]} 1atrue,10true 8',
  "[{\"name\":\"number\",\"check\":{\"key\":\"check\",\"rule\":{\"name\":\"max\",\"of\":[1]}},\"of\":[1]},{\"name\":\"max\",\"of\":[1]},{\"name\":\"own\",\"of\":[1]},{\"name\":\"none\",\"check\":null,\"of\":[1]}] undefined [\n  {\n    \"key\": \"0\",\n    \"rule\": {\n      \"name\": \"max\",\n      \"of\": [\n        1\n      ]\n    }\n  }\n]",
  '{"name":"number","of":[1]}',
  '[{"name":"number","check":"Number@check","of":[1]},{"name":"max","check":"max@check","of":[1]},{"name":"own","check":"@check","of":[1]},{"name":"none","check":null,"of":[1]}] {"a":"max@a","b":"b@b"}',
  "RangeError not this 4",
  '[{"name":"number","of":[1]},{"name":"max","of":[1]},{"name":"own","of":[1]},{"name":"none","check":null,"of":[1]}] {"x":4,"in":[4,{"x":4}]}',
  '{"plus":"plus","bound":["bound",true,5],"Unit":"Unit","b":1} [{"name":"plus","check":"plus","of":[1]},{"name":"bound","check":["check",true,5],"of":[1]},{"name":"unit","check":"Unit","of":[1]}] 2 5'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
if (said.length !== want.length) throw new Error(said.length + ' lines');
console.log('ok');
