// errors made text by methods and properties of their own
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const names = JSON.parse('["toString","message","name","late"]');
const show = e => `${e}` + ' ' + String(e) + ' ' + (e + '!');
class Coded extends Error {
  constructor(m, code) { super(m); this.code = code; }
  toString() { return this.code + ': ' + this.message; }
}
class Named extends TypeError {
  get name() { return 'Named' + this.n; }
  constructor(n) { super('numbered'); this.n = n; }
}
say(show(new Coded('went wrong', 5)), show(new Named(3)), show(new RangeError('far')));
const own = new Error('plain');
Object.defineProperty(own, 'toString', { value: function () { return '<' + this.message + '>'; }, configurable: true });
say(show(own));
const got = new Error('x');
Object.defineProperty(got, 'message', { get() { return { toString: () => 'made ' + this.more }; } });
got.more = [ 1, 2 ];
say(show(got));
const late = new Error('before');
late[names[1]] = 'after';
say(show(late));
late[names[0]] = () => 'own now';
say(show(late));
const obj = new Error();
obj.name = { toString() { return 'object as name'; } };
obj.message = { valueOf: () => 1, toString: () => 'text' };
say(show(obj));
for (const bad of [ () => Symbol('s'), () => ({}) ]) {
  const e = new Error('b');
  e.toString = bad;
  try { say(`${e}`); } catch (x) { say(x.name); }
}
const hint = new Error('h');
hint[Symbol.toPrimitive] = h => h + ' asked';
say(show(hint));
const any = JSON.parse('[{"a":1},[1,[2]],"s",4]');
for (const x of [ ...any, new Coded('mixed', 1), new Named(1) ]) say(show(x));
const e = new Coded('shared', 1);
any.push(e);
any[4].code = 'changed';
say(show(e));
Error.prototype[names[2]] = 'Renamed';
say(show(new Error('later')), show(new RangeError('kept')));
Error.prototype.toString = function () { return 'all: ' + this.message; };
say(show(new Error('replaced')), show(new Coded('not', 2)), show(new Named(9)));

const want = [
  '5: went wrong 5: went wrong 5: went wrong! Named3: numbered Named3: numbered Named3: numbered! RangeError: far RangeError: far RangeError: far!',
  '<plain> <plain> <plain>!',
  'Error: made 1,2 Error: made 1,2 Error: made 1,2!',
  'Error: after Error: after Error: after!',
  'own now own now own now!',
  'object as name: text object as name: text object as name: text!',
  'TypeError',
  'TypeError',
  'string asked string asked default asked!',
  '[object Object] [object Object] [object Object]!',
  '1,2 1,2 1,2!',
  's s s!',
  '4 4 4!',
  '1: mixed 1: mixed 1: mixed!',
  'Named1: numbered Named1: numbered Named1: numbered!',
  'changed: shared changed: shared changed: shared!',
  'Renamed: later Renamed: later Renamed: later! RangeError: kept RangeError: kept RangeError: kept!',
  'all: replaced all: replaced all: replaced! 2: not 2: not 2: not! all: numbered all: numbered all: numbered!'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
