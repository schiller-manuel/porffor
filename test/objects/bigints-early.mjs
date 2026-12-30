const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const big = BigInt("9223372036854775807");
const ranges = { int64: [ BigInt("-9223372036854775808"), big ], uint64: [ 0n, BigInt("18446744073709551615") ] };
const small = { a: 5n, b: -7n, z: 0n, sum: 5n * 6n + 1n, neg: -big, huge: 2n ** 80n, text: `${big}`, kind: typeof big, truth: 0n ? 'yes' : 'no', cmp: 3n < 4, eq: 3n == 3, same: 3n === 3n, hex: (255n).toString(16), as: BigInt.asIntN(8, 255n), un: BigInt.asUintN(8, -1n) };
class Held { static max = 77n; v = big; add(n) { return this.v + n; } }
const h = new Held();
const m = new Map([ [ 'a', 1n ], [ 'b', 2n ] ]);
const list = [ 1n, 2n, big, 'x', 1.5 ];
say(ranges.int64[0], ranges.int64[1], ranges.uint64[1], ranges.uint64[0]);
for (const k in small) say(k, typeof small[k], String(small[k]));
say(Held.max, h.v, h.add(1n), m.get('a') + m.get('b'), list);
say(JSON.stringify([ 'int64' ].map(k => ranges[k].map(String))));
try { BigInt('zz'); } catch (e) { say(e.name); }
try { BigInt(1.5); } catch (e) { say(e.name); }
try { +big; } catch (e) { say(e.name); }
try { big + 1; } catch (e) { say(e.name); }
let total = 0n;
for (const x of ranges.uint64) total += x;
say(total, big === ranges.int64[1], big == 9223372036854775807n);

const want = [
  '-9223372036854775808n 9223372036854775807n 18446744073709551615n 0n',
  'a bigint 5',
  'b bigint -7',
  'z bigint 0',
  'sum bigint 31',
  'neg bigint -9223372036854775807',
  'huge bigint 1208925819614629174706176',
  'text string 9223372036854775807',
  'kind string bigint',
  'truth string no',
  'cmp boolean true',
  'eq boolean true',
  'same boolean true',
  'hex string ff',
  'as bigint -1',
  'un bigint 255',
  '77n 9223372036854775807n 9223372036854775808n 3n ["1n","2n","9223372036854775807n","x",1.5]',
  '[["-9223372036854775808","9223372036854775807"]]',
  'SyntaxError',
  'RangeError',
  'TypeError',
  'TypeError',
  '18446744073709551615n true true'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
