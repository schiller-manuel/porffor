// what the program puts on the prototypes of the language gives texts as well
const check = (name, actual, expected) => {
  if (actual !== expected) throw new Error(name + ': got ' + actual + ', expected ' + expected);
};
const longer = (k, v) => typeof v === 'string' ? v + '!' : typeof v === 'number' ? v + 1 : v;

const f = function () {}, g = () => 1;
BigInt.prototype.toJSON = function () { return Number(this); };
check('bigint', JSON.stringify({ a: 5n, l: [ 6n ], f }), '{"a":5,"l":[6]}');
check('replaced bigint', JSON.stringify({ a: 5n, l: [ 6n ], f }, longer), '{"a":6,"l":[7]}');

const { toISOString } = Date.prototype;
Date.prototype.toISOString = function () { return this.getTime() / 4; };
check('date', JSON.stringify({ d: new Date(8) }), '{"d":2}');
check('replaced date', JSON.stringify({ d: new Date(8) }, longer), '{"d":3}');
Date.prototype.toISOString = toISOString;
check('date as it was', JSON.stringify({ d: new Date(8) }, longer), '{"d":"1970-01-01T00:00:00.008Z!"}');

Function.prototype.toJSON = function (k) { return 'f ' + k; };
check('function', JSON.stringify({ f, m: Math.max, l: [ g ] }), '{"f":"f f","m":"f m","l":["f 0"]}');
check('replaced function', JSON.stringify({ f, m: Math.max, l: [ g ] }, longer), '{"f":"f f!","m":"f m!","l":["f 0!"]}');
