// functions have no text, unless they or what they inherit from have a toJSON
const check = (name, actual, expected) => {
  if (actual !== expected) throw new Error(name + ': got ' + actual + ', expected ' + expected);
};
const late = process.argv.length > 0, pick = (a, b) => late ? a : b;
const louder = (k, v) => typeof v === 'string' ? v + '!' : typeof v === 'number' ? v + 1 : v;

const f = () => 1;
f.toJSON = k => 'at ' + k;
check('member', JSON.stringify({ f, g: [ f ] }), '{"f":"at f","g":["at 0"]}');
check('element', JSON.stringify([ f ]), '["at 0"]');
check('alone', JSON.stringify(f), '"at "');
check('indented', JSON.stringify({ f }, null, 1), '{\n "f": "at f"\n}');
check('replaced', JSON.stringify({ f, l: [ f ] }, louder), '{"f":"at f!","l":["at 0!"]}');

class K { static size = 1; static toJSON() { return { size: this.size }; } }
check('class', JSON.stringify({ K, l: [ K ] }), '{"K":{"size":1},"l":[{"size":1}]}');
check('replaced class', JSON.stringify({ K, l: [ K ] }, louder), '{"K":{"size":2},"l":[{"size":2}]}');

const named = () => 2;
named[pick('toJSON', 'other')] = () => 5;
check('name found late', JSON.stringify({ named, l: [ named ] }), '{"named":5,"l":[5]}');
check('replaced, name found late', JSON.stringify({ named, l: [ named ] }, louder), '{"named":6,"l":[6]}');

const bound = function () { return this; }.bind(3);
bound.toJSON = () => 'bound';
check('bound', JSON.stringify({ bound, l: [ bound ] }), '{"bound":"bound","l":["bound"]}');
check('replaced, bound', JSON.stringify({ bound, l: [ bound ] }, louder), '{"bound":"bound!","l":["bound!"]}');
Math.max.toJSON = () => 'max';
check('one of the language', JSON.stringify({ max: Math.max, l: [ Math.max ] }), '{"max":"max","l":["max"]}');
check('replaced, one of the language', JSON.stringify({ max: Math.max, l: [ Math.max ] }, louder), '{"max":"max!","l":["max!"]}');

const plain = () => 3;
plain.toJSON = 'no function';
check('without', JSON.stringify({ plain, a: [ plain, Math.min ], b: 1 }), '{"a":[null,null],"b":1}');
check('alone, without', JSON.stringify(plain), undefined);
check('of the language', JSON.stringify({ x: { toJSON: Object.prototype.toString } }), '{"x":"[object Object]"}');
