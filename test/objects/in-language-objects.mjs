// `in` on objects of the language: what can have been put there decides
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const FROM = Symbol.for('from'), late = Symbol('late'), byDefine = Symbol('defined'), onProto = Symbol('proto'), taken = Symbol('taken'), copied = Symbol('copied');
const n = process.argv.length;
const from = (x, v) => x && typeof x === 'object' && FROM in x ? x[FROM](v) : new x.constructor(v);
say(from(new Date(n), 5).getTime(), from(new Map(), [ [ 1, 2 ] ]).size, from({ [FROM]: v => 'own ' + v }, 7));

const dates = [ new Date(1), new Date(2) ];
const has = (x, k) => k in x;
say(dates.map(d => late in d).join(), 'getTime' in dates[0], 'nothing' in dates[0], 'toString' in dates[1], has(dates[1], 'getTime'), has(dates[1], 'none'));
dates[n > 100 ? 0 : 1][late] = 1;
say(dates.map(d => late in d).join(), dates.map(d => d[late]).join());

const things = [ new Date(3), new Map([ [ 1, 1 ] ]), new Set([ 1 ]), new Uint8Array(2), { a: 1 }, [ 1 ], /x/, () => 1 ];
say(things.map(x => byDefine in x).join(), things.map(x => 'length' in x).join(), things.map(x => 'size' in x).join());
Object.defineProperty(things[n - n], byDefine, { value: 'yes' });
Object.defineProperty(things[n - n + 3], byDefine, { get() { return this.length; } });
say(things.map(x => byDefine in x).join(), things[0][byDefine], things[3][byDefine]);

say(onProto in new Date(4), onProto in new Set());
(n > 100 ? Map : Date).prototype[onProto] = true;
say(onProto in new Date(4), onProto in new Set());

Object.assign(dates[0], { [copied]: 1, extra: 2 });
say(copied in dates[0], copied in dates[1], 'extra' in dates[0], 'extra' in dates[1]);

class Day extends Date { get [taken]() { return 1; } }
const days = [ new Day(5), new Date(5) ];
say(days.map(d => taken in d).join());
const other = new Date(6);
say(taken in other);
Object.setPrototypeOf(other, n > 100 ? null : Day.prototype);
say(taken in other, 'getTime' in other);
Object.setPrototypeOf(other, null);
say(taken in other, 'getTime' in other);
for (const x of [ 1, 'text', null, undefined, true ]) try { say(FROM in x); } catch (e) { say(e.name); }

const want = [
  '5 1 own 7',
  'false,false true false true true false',
  'false,true ,1',
  'false,false,false,false,false,false,false,false false,false,false,true,false,true,false,true false,true,true,false,false,false,false,false',
  'true,false,false,true,false,false,false,false yes 2',
  'false false',
  'true false',
  'true false true false',
  'true,false',
  'false',
  'true true',
  'false false',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
