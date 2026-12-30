// functions of constructors and namespaces by names only known at runtime
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const unknown = process.argv.length > 90;
const used = [ Math.max, Math.floor, Number.isInteger, Number.parseFloat, Array.isArray, Array.of, Array.from, Object.keys, Object.values, Object.entries, Object.assign, Object.freeze, Object.create, String.fromCharCode, JSON.stringify, Reflect.ownKeys, Date.UTC, BigInt.asIntN, Symbol.for, Promise.resolve ];
class Item { constructor(a, b) { this.a = a; this.b = b; } get sum() { return this.a + this.b; } }
const text = v => {
  if (v === undefined || v === null) return String(v);
  if (typeof v === 'function') return 'f';
  if (typeof v === 'symbol') return v.toString();
  if (typeof v !== 'object') return typeof v === 'string' ? JSON.stringify(v) : String(v);
  if (typeof v.then === 'function') return 'promise';
  if (Array.isArray(v)) return '[' + v.map(text).join(' ') + ']';
  return '{' + Object.keys(v).map(k => k + ':' + text(v[k])).join(' ') + '}';
};
const calls = [
  [ Math, [ 'max', 'min', 'floor', 'none' ], () => [ 3.5, 7 ] ],
  [ Number, [ 'isInteger', 'parseFloat', 'isNaN', 'none' ], () => [ '4.5' ] ],
  [ Array, [ 'isArray', 'of', 'from', 'none' ], () => [ [ new Item(1, 2), new Item(3, 4) ] ] ],
  [ Object, [ 'keys', 'values', 'entries', 'freeze', 'none' ], () => [ new Item(5, 6) ] ],
  [ Object, [ 'assign', 'create' ], () => [ new Item(7, 8) ] ],
  [ String, [ 'fromCharCode', 'none' ], () => [ 65, 66 ] ],
  [ JSON, [ 'stringify', 'none' ], () => [ new Item('x', [ 1 ]) ] ],
  [ Reflect, [ 'ownKeys', 'getPrototypeOf', 'none' ], () => [ new Item(1, 1) ] ],
  [ Date, [ 'UTC', 'none' ], () => [ 2020, 1 ] ],
  [ BigInt, [ 'asIntN', 'asUintN' ], () => [ 8, 255n ] ],
  [ Symbol, [ 'for', 'none' ], () => [ 'key' ] ],
  [ Promise, [ 'resolve', 'none' ], () => [ 1 ] ],
];
if (unknown) calls[0][1].push(process.argv[90]);
for (const [ on, names, give ] of calls) for (const k of names) {
  let r;
  try { r = text(on[k](...give())); } catch (e) { r = e.name; }
  say(k, r);
}
// what goes in comes out, and can be changed there
const list = [ new Item(1, 2), new Item(3, 4) ];
const [ from, assign, values, freeze ] = unknown ? [ 'x', 'x', 'x', 'x' ] : [ 'from', 'assign', 'values', 'freeze' ];
const copy = Array[from](list);
copy[0].a = 10;
say(list[0].sum, copy.length, copy[1] instanceof Item);
const both = Object[assign](list[1], { b: 40, extra: 'more' });
say(list[1].sum, both === list[1], both.extra, Object.keys(list[1]).join());
say(Object[values](list[0]).join(), Object[values]({ x: list[1] })[0].sum);
const still = Object[freeze](list[0]);
try { still.a = 5; } catch (e) { say(e.name); }
say(still.sum, Object.isFrozen(list[0]));
// with functions that are called
say(Array[from](list, x => x.sum).join(), Array[from]({ length: 3 }, (_, i) => i * i).join());
const getters = Object[assign]({}, { get late() { return list.length; } });
list.push(new Item(0, 0));
say(getters.late);
// constructors among many
const all = { Math, Number, Array, Object, String, JSON };
for (const [ a, b ] of [ [ 'Math', 'max' ], [ 'Number', 'isInteger' ], [ 'Array', 'isArray' ], [ 'Object', 'keys' ], [ 'JSON', 'stringify' ] ]) say(a, b, text(all[a][b]([ 1, 2 ])));

const want = [
  'max 7',
  'min 3.5',
  'floor 3',
  'none TypeError',
  'isInteger false',
  'parseFloat 4.5',
  'isNaN false',
  'none TypeError',
  'isArray true',
  'of [[{a:1 b:2} {a:3 b:4}]]',
  'from [{a:1 b:2} {a:3 b:4}]',
  'none TypeError',
  'keys ["a" "b"]',
  'values [5 6]',
  'entries [["a" 5] ["b" 6]]',
  'freeze {a:5 b:6}',
  'none TypeError',
  'assign {a:7 b:8}',
  'create {}',
  'fromCharCode "AB"',
  'none TypeError',
  "stringify \"{\\\"a\\\":\\\"x\\\",\\\"b\\\":[1]}\"",
  'none TypeError',
  'ownKeys ["a" "b"]',
  'getPrototypeOf {}',
  'none TypeError',
  'UTC 1580515200000',
  'none TypeError',
  'asIntN -1',
  'asUintN 255',
  'for Symbol(key)',
  'none TypeError',
  'resolve promise',
  'none TypeError',
  '12 2 true',
  '43 true more a,b,extra',
  '10,2 43',
  '12 true',
  '12,43 0,1,4',
  '2',
  'Math max NaN',
  'Number isInteger false',
  'Array isArray true',
  'Object keys ["0" "1"]',
  'JSON stringify "[1,2]"'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
