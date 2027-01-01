// values put on dates and lists that went where nothing is followed, under names only known at runtime
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const keep = JSON.parse('{"list":[],"names":["foo","bar","getTime","0","5","x"],"n":1}');
const give = x => { keep.list.push(x); keep[keep.names[5] + keep.list.length] = x; return x; };
const put = (o, k, v) => { o[k] = v; };
const d = give(new Date(5)), e = give(new Date(7)), l = give([ 1, 2, 3 ]), m = give(new Map([ [ 1, 2 ] ])), f = give(function f1(a) { return a; });
say('foo' in d, d.foo, 'bar' in e, e.bar, l.foo, m.bar, f.foo, 'foo' in l, 'foo' in f, 'foo' in m);
put(keep.list[0], keep.names[0], 41);
put(keep.list[1], keep.names[1], 'text');
put(keep.list[2], keep.names[0], true);
put(keep.list[3], keep.names[1], null);
put(keep.list[4], keep.names[0], 2.5);
say('foo' in d, d.foo, 'bar' in e, e.bar, l.foo, m.bar, f.foo, 'foo' in l, 'foo' in f, 'foo' in m);
const s = Symbol('own'), t = Symbol.for('shared');
say(s in d, d[s], t in e, e[t], l[s], f[t]);
put(keep.list[0], keep.n === 1 ? s : t, 'by symbol');
put(keep.list[1], keep.n === 1 ? t : s, 77);
put(keep.list[2], keep.n === 1 ? s : t, 78);
put(keep.list[4], keep.n === 1 ? t : s, 79);
say(s in d, d[s], t in e, e[t], l[s], f[t], typeof d.getTime(), e.getTime());

const want = [
  'false undefined false undefined undefined undefined undefined false false false',
  'true 41 true text true null 2.5 true true false',
  'false undefined false undefined undefined undefined',
  'true by symbol true 77 78 79 number 7'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
