// what a table of functions gives for any text
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const log = [];
class Shape { constructor(name) { this.name = name; } toString() { log.push('to text'); return 'shape ' + this.name; } }
class Quiet { constructor(n) { this.n = n; } add(o) { return new Quiet(this.n + o.n); } }
const table = {
  double(x) { return x.n * 2; },
  text(x, y) { return y + x.n; },
  give(x) { return x; }
};
const run = (how, ...args) => { try { const r = table[how](...args); return typeof r + ' ' + String(typeof r === 'object' && r !== null ? r.constructor?.name + ' ' + (r === args[0]) + ' ' + (r === table) : r); } catch (e) { return e.name; } };
const one = (how, x, y) => { try { const r = table[how](x, y); return typeof r + ' ' + (r === x) + ' ' + (r === table) + ' ' + (typeof r === 'object' ? 'object' : String(r).slice(0, 20)); } catch (e) { return e.name; } };
const names = [ 'double', 'text', 'give', 'constructor', 'hasOwnProperty', 'isPrototypeOf', 'propertyIsEnumerable', 'toString', 'toLocaleString', 'valueOf', '__lookupGetter__', '__lookupSetter__', '__defineGetter__', 'missing' ];
for (const n of names) {
  const q = new Quiet(5);
  say(n, '|', one(n, q, 'y'), '|', q.add(q).n, '|', one(n, new Shape('a'), 'y'));
}
say(log.join());
for (const n of names) say(n, '|', run(n), '|', run(n, 'double'), '|', run(n, 7), '|', run(n, null));
const own = { get size() { return 3; }, set size(v) { log.push('set ' + v); }, toString() { return 'own'; }, plain: 1 };
for (const n of [ '__lookupGetter__', '__lookupSetter__', 'toLocaleString', 'valueOf' ]) { const g = own[n]('size'); say(n, typeof g, typeof g === 'function' ? g.call(own, 4) : g === own ? 'itself' : g); }
say(log.slice(-1)[0], table[names[7]].call([]), table[names[4]].call({ double: 1 }, 'double'), table[names[9]].call(names) === names);
const total = {};
for (const w of 'a constructor b a toString valueOf a'.split(' ')) total[w] = typeof total[w] === 'number' ? total[w] + 1 : 1;
say(Object.entries(total).join(' '));

const want = [
  'double | number false false 10 | 10 | number false false NaN',
  'text | string false false y5 | 10 | string false false yundefined',
  'give | object true false object | 10 | object true false object',
  'constructor | object true false object | 10 | object true false object',
  'hasOwnProperty | boolean false false false | 10 | boolean false false false',
  'isPrototypeOf | boolean false false false | 10 | boolean false false false',
  'propertyIsEnumerable | boolean false false false | 10 | boolean false false false',
  'toString | string false false [object Object] | 10 | string false false [object Object]',
  'toLocaleString | string false false [object Object] | 10 | string false false [object Object]',
  'valueOf | object false true object | 10 | object false true object',
  '__lookupGetter__ | undefined false false undefined | 10 | undefined false false undefined',
  '__lookupSetter__ | undefined false false undefined | 10 | undefined false false undefined',
  '__defineGetter__ | TypeError | 10 | TypeError',
  'missing | TypeError | 10 | TypeError',
  'to text,to text,to text,to text',
  'double | TypeError | number NaN | number NaN | TypeError',
  'text | TypeError | number NaN | number NaN | TypeError',
  'give | undefined undefined | string double | number 7 | object null',
  'constructor | object Object false false | object String false false | object Number false false | object Object false false',
  'hasOwnProperty | boolean false | boolean true | boolean false | boolean false',
  'isPrototypeOf | boolean false | boolean false | boolean false | boolean false',
  'propertyIsEnumerable | boolean false | boolean true | boolean false | boolean false',
  'toString | string [object Object] | string [object Object] | string [object Object] | string [object Object]',
  'toLocaleString | string [object Object] | string [object Object] | string [object Object] | string [object Object]',
  'valueOf | object Object false true | object Object false true | object Object false true | object Object false true',
  '__lookupGetter__ | undefined undefined | undefined undefined | undefined undefined | undefined undefined',
  '__lookupSetter__ | undefined undefined | undefined undefined | undefined undefined | undefined undefined',
  '__defineGetter__ | TypeError | TypeError | TypeError | TypeError',
  'missing | TypeError | TypeError | TypeError | TypeError',
  '__lookupGetter__ function 3',
  '__lookupSetter__ function undefined',
  'toLocaleString string own',
  'valueOf object itself',
  'set 4 [object Array] true true',
  'a,3 constructor,1 b,1 toString,1 valueOf,1'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
