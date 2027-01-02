// dates as numbers, text and json, with the methods that convert them changed in between
let failed = 0;
const check = (name, got, want) => {
  if (got === want || (got !== got && want !== want)) return;
  failed++;
  console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};
const thrown = fn => {
  try {
    fn();
  } catch (e) {
    return e.constructor.name;
  }
  return 'nothing';
};
const proto = Date.prototype;
// all the ways to read a date
const numbers = d => `${+d} ${d - 1} ${d * 1} ${d - d} ${d < 5} ${d >= 5} ${Number(d)} ${Math.max(d, 1)} ${d == +d}`;
const texts = d => [ String(d), `${d}`, d + '', '' + d, [ d ] + '' ].join('|');
const five = '5 4 5 0 false true 5 5 false';
const textOf = t => {
  const s = proto.toString.call(new Date(t));
  return [ s, s, s, s, s ].join('|');
};

for (let i = 0; i < 3; i++) {
  check('numbers', numbers(new Date(5)), five);
  check('texts', texts(new Date(5)), textOf(5));
  check('invalid', numbers(new Date(NaN)), 'NaN NaN NaN NaN false false NaN NaN false');
  check('invalid text', String(new Date(NaN)) + new Date(NaN), 'Invalid DateInvalid Date');
  check('plus a number', new Date(5) + 1, proto.toString.call(new Date(5)) + '1');
  check('two dates', new Date(7) - new Date(5), 2);
  check('compare', new Date(7) > new Date(5), true);
  check('same time', new Date(7) == new Date(7), false);
  check('equals its text', new Date(7) == String(new Date(7)), true);
  check('hints', [ 'number', 'string', 'default' ].map(hint => typeof new Date(7)[Symbol.toPrimitive](hint)).join(), 'number,string,string');
  check('wrong hint', thrown(() => new Date(7)[Symbol.toPrimitive]('x')), 'TypeError');
  check('as a key', Object.keys({ [new Date(7)]: 1 })[0], String(new Date(7)));
}

// own methods, properties and prototypes
const own = new Date(5);
own.extra = 1;
check('own property', numbers(own), five);
check('own property, text', texts(own), textOf(5));
own.valueOf = () => 50;
check('own valueOf', numbers(own), '50 49 50 0 false true 50 50 false');
check('own valueOf, text', texts(own), textOf(5));
own.toString = () => 'mine';
check('own toString', texts(own), 'mine|mine|mine|mine|mine');
own[Symbol.toPrimitive] = () => 'not written';
check('the prototype has a read-only one', texts(own), 'mine|mine|mine|mine|mine');
Object.defineProperty(own, Symbol.toPrimitive, { value: hint => hint === 'number' ? 1 : hint });
check('own toPrimitive', numbers(own), '1 0 1 0 true false 1 1 false');
check('own toPrimitive, text', texts(own), 'string|string|default|default|string');
check('others stay as they are', numbers(new Date(5)), five);
class Day extends Date {
  toString() { return 'day ' + super.getTime(); }
}
check('subclass', numbers(new Day(5)), five);
check('subclass, text', texts(new Day(5)), 'day 5|day 5|day 5|day 5|day 5');
class Later extends Date {
  valueOf() { return super.valueOf() + 100; }
}
check('subclass with valueOf', new Later(5) - new Date(5), 100);
const bare = Object.setPrototypeOf(new Date(5), null);
check('without a prototype', thrown(() => String(bare)) + thrown(() => +bare), 'TypeErrorTypeError');
const other = Object.setPrototypeOf(new Date(5), { toString: () => 'other', valueOf: () => 9 });
check('other prototype', `${other} ${+other} ${other + ''}`, 'other 9 9');
const like = Object.setPrototypeOf({}, proto);
check('not a date', thrown(() => +like) + thrown(() => String(like)), 'TypeErrorTypeError');

// builtin methods replaced and put back
for (let round = 0; round < 2; round++) {
  const valueOf = proto.valueOf, toString = proto.toString, before = toString.call(new Date(5));
  proto.valueOf = function () { return valueOf.call(this) + 1000; };
  check('valueOf replaced', numbers(new Date(5)), '1005 1004 1005 0 false true 1005 1005 false');
  check('valueOf replaced, text', String(new Date(5)), before);
  proto.valueOf = valueOf;
  check('valueOf put back', numbers(new Date(5)), five);
  proto.toString = () => 'replaced';
  check('toString replaced', texts(new Date(5)), 'replaced|replaced|replaced|replaced|replaced');
  proto.toString = toString;
  check('toString put back', texts(new Date(5)), textOf(5));

  const toPrimitive = Object.getOwnPropertyDescriptor(proto, Symbol.toPrimitive);
  check('toPrimitive', `${toPrimitive.writable} ${toPrimitive.enumerable} ${toPrimitive.configurable}`, 'false false true');
  Object.defineProperty(proto, Symbol.toPrimitive, { value: hint => hint === 'number' ? 3 : 'p' });
  check('toPrimitive replaced', numbers(new Date(5)), '3 2 3 0 true false 3 3 false');
  check('toPrimitive replaced, text', texts(new Date(5)), 'p|p|p|p|p');
  delete proto[Symbol.toPrimitive];
  check('toPrimitive deleted', `${+new Date(5)} ${new Date(5) + 1} ${new Date(5)}`, '5 6 ' + before);
  Object.defineProperty(proto, Symbol.toPrimitive, toPrimitive);
  check('toPrimitive put back', numbers(new Date(5)), five);
  check('toPrimitive put back, text', texts(new Date(5)), textOf(5));
}

// json
const json = x => JSON.stringify(x);
const first = '1970-01-01T00:00:00.005Z';
for (let i = 0; i < 3; i++) {
  check('json', json(new Date(5)), `"${first}"`);
  check('json in an object', json({ a: 1, at: new Date(5), b: [ new Date(5), new Date(NaN) ] }), `{"a":1,"at":"${first}","b":["${first}",null]}`);
  check('json with an indent', JSON.stringify([ new Date(5) ], null, 2), `[\n  "${first}"\n]`);
  check('json with keys', JSON.stringify({ at: new Date(5), b: 1 }, [ 'at' ]), `{"at":"${first}"}`);
  check('json with a function', JSON.stringify({ at: new Date(5) }, function (key, value) { return key === 'at' ? `${typeof value} ${this.at instanceof Date} ${value}` : value; }), `{"at":"string true ${first}"}`);
  check('json of far years', json([ new Date(-62198755200000), new Date(8.64e15), new Date(-8.64e15) ]), '["-000001-01-01T00:00:00.000Z","+275760-09-13T00:00:00.000Z","-271821-04-20T00:00:00.000Z"]');
  check('toJSON', `${new Date(5).toJSON()} ${new Date(NaN).toJSON()}`, `${first} null`);
}
const withJson = new Date(5), withIso = new Date(5), withExtra = new Date(5);
withJson.toJSON = key => 'own ' + key;
withIso.toISOString = () => 'own iso';
withExtra.extra = 1;
check('own toJSON', json({ x: withJson }), '{"x":"own x"}');
check('own toISOString', json(withIso), '"own iso"');
check('own property', json(withExtra), `"${first}"`);
class Iso extends Date {
  toISOString() { return 'sub ' + super.toISOString(); }
}
check('subclass, json', json([ new Iso(5), new Day(5) ]), `["sub ${first}","${first}"]`);
for (let round = 0; round < 2; round++) {
  const toISOString = proto.toISOString, valueOf = proto.valueOf, toJSON = proto.toJSON;
  proto.toISOString = () => 'changed';
  check('toISOString replaced', json([ new Date(5) ]) + new Date(5).toJSON(), '["changed"]changed');
  proto.toISOString = toISOString;
  proto.valueOf = () => Infinity;
  check('valueOf replaced, json', json([ new Date(5) ]) + new Date(5).toJSON(), '[null]null');
  proto.valueOf = valueOf;
  proto.toJSON = function () { return this.getTime(); };
  check('toJSON replaced', json([ new Date(5) ]), '[5]');
  delete proto.toJSON;
  check('toJSON deleted', json([ new Date(5) ]), '[{}]');
  Object.defineProperty(proto, 'toJSON', { value: toJSON, writable: true, configurable: true });
  check('all put back', json([ new Date(5) ]), `["${first}"]`);
}
check('toJSON of others', proto.toJSON.call({ toISOString: () => 'x' }) + ' ' + proto.toJSON.call({ valueOf: () => NaN, toISOString: () => 'x' }), 'x null');
check('toJSON of a plain object', thrown(() => proto.toJSON.call({})), 'TypeError');

// copies
const source = new Date(1.7e12);
check('copy', new Date(source).getTime(), 1.7e12);
check('copy of an invalid date', new Date(new Date(NaN)).getTime(), NaN);
const strange = new Date(5);
strange.valueOf = strange.toString = () => 7;
check('copy ignores methods', new Date(strange).getTime(), 5);
check('object with valueOf', new Date({ valueOf: () => 9 }).getTime(), 9);
check('object with text', new Date({ toString: () => first, valueOf: undefined }).getTime(), 5);
check('boxed number', new Date(Object(11)).getTime(), 11);
check('boxed text', new Date(Object(first)).getTime(), 5);
check('null, true, undefined', `${new Date(null).getTime()} ${new Date(true).getTime()} ${new Date(undefined).getTime()}`, '0 1 NaN');
check('symbol', thrown(() => new Date(Symbol())) + thrown(() => new Date(1n)), 'TypeErrorTypeError');
check('called', typeof Date(1), 'string');
check('new.target', Object.getPrototypeOf(Reflect.construct(Date, [ 5 ], Array)) === Array.prototype, true);
check('built from another one', Reflect.construct(Date, [ 2024, 1, 3 ], Day).toString(), 'day ' + new Date(2024, 1, 3).getTime());
check('sorted', [ new Date(3), new Date(1), new Date(2) ].sort((a, b) => a - b).map(Number).join(), '1,2,3');

if (failed) throw new Error(`${failed} checks failed`);
console.log('ok');
