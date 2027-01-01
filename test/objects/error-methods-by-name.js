// methods of errors by names only known at runtime
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const keys = process.argv.length > 90 ? [ 'x' ] : [ 'toString', 'constructor', 'name', 'message', 'none' ];
class Failed extends RangeError { constructor(m, o) { super(m, o); this.extra = { deep: 1 }; } get name() { return 'F' + this.extra.deep; } }
const part = { toString() { return 'part ' + (this.n = (this.n ?? 0) + 1); } };
const all = [ new Error('a'), new TypeError('b', { cause: { why: 1 } }), new Failed('c'), Object.create(new Error('d'), { name: { value: 'own' } }), new AggregateError([ 1 ], 'e'), Object.assign(new SyntaxError(), { message: part }) ];
const shown = v => v instanceof Error ? [ v.name, v.message, v.cause?.why ?? 'no cause', v instanceof TypeError ].join(':') : typeof v + ' ' + v;
for (const k of keys) for (const e of all) {
  const v = e[k];
  try { say(k, typeof v, shown(typeof v === 'function' ? e[k](part, { cause: { why: k + 2 } }) : v)); } catch (x) { say(k, x.name); }
}
say(part.n, all[2].extra.deep, all[1].cause.why);
const { toString } = Error.prototype;
for (const x of [ { name: 'N', message: 'm' }, { get name() { return part; } }, [ 1 ], () => 1, { message: '' }, new Map() ]) say(toString.call(x));
for (const x of [ 1, 'text', null, undefined ]) try { say(toString.call(x)); } catch (e) { say(e.name); }
Error.prototype[keys[4]] = function (n) { return this.message + n; };
for (const e of all) say(e[keys[4]](7), typeof TypeError.prototype[keys[4]]);
Failed.prototype[keys[0]] = () => 'mine';
say(String(all[2]), all[2][keys[0]](), all[1][keys[0]](), Object.prototype.toString.call(all[2]));

const want = [
  'toString function string Error: a',
  'toString function string TypeError: b',
  'toString function string F1: c',
  'toString function string own: d',
  'toString function string AggregateError: e',
  'toString function string SyntaxError: part 1',
  'constructor function Error:part 2:constructor2:false',
  'constructor function TypeError:part 3:constructor2:true',
  'constructor TypeError',
  'constructor function Error:part 4:constructor2:false',
  'constructor TypeError',
  'constructor function SyntaxError:part 5:constructor2:false',
  'name string string Error',
  'name string string TypeError',
  'name string string F1',
  'name string string own',
  'name string string AggregateError',
  'name string string SyntaxError',
  'message string string a',
  'message string string b',
  'message string string c',
  'message string string d',
  'message string string e',
  'message object object part 6',
  'none undefined undefined undefined',
  'none undefined undefined undefined',
  'none undefined undefined undefined',
  'none undefined undefined undefined',
  'none undefined undefined undefined',
  'none undefined undefined undefined',
  '6 1 1',
  'N: m',
  'part 7',
  'Error',
  '',
  'Error',
  'Error',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'a7 function',
  'b7 function',
  'c7 function',
  'd7 function',
  'e7 function',
  'part 87 function',
  'mine mine TypeError: b [object Error]'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
