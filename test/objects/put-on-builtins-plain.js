// without any function or object among what is stored
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const keep = JSON.parse('{"list":[],"names":["fo","ba"],"n":1}');
const give = x => { keep.list.push(x); return x; };
const put = (o, k, v) => { o[k] = v; };
const d = give(new Date(5)), l = give([ 1, 2, 3 ]), m = give(new Map([ [ 1, 2 ] ])), f = give(function f1(a) { return a; });
const s = Symbol('own'), t = Symbol('two');
say('foo' in d, d.foo, l.foo, m.bar, f.bar, 'foo' in l, 'bar' in f, 'bar' in m, s in d, d[s], l[t], f[t], m[s]);
put(keep.list[0], keep.names[0] + 'o', 41); put(keep.list[1], keep.names[0] + 'o', 'x'); put(keep.list[2], keep.names[1] + 'r', true); put(keep.list[3], keep.names[1] + 'r', 2.5);
say('foo' in d, d.foo, l.foo, m.bar, f.bar, 'foo' in l, 'bar' in f, 'bar' in m, s in d, d[s], l[t], f[t], m[s]);
put(keep.list[0], keep.n ? s : t, 1); put(keep.list[1], keep.n ? t : s, 2); put(keep.list[2], keep.n ? s : t, 3); put(keep.list[3], keep.n ? t : s, 4);
say(s in d, d[s], l[t], f[t], m[s], t in d, d.foo + 1, f.bar * 2);
const tag = (x, ...rest) => { keep.list.push(x); return x; }, x = tag`a${1}b\n`;
say(x.raw.join('|'), x.length, x.raw === keep.list[4].raw, x.index, 'raw' in x);
const hit = give(/b(?<z>c)/.exec('abcd')); say(hit.index, hit.input, hit.groups.z, hit.indices, hit.length);
function named() {} give(named); say(named.name, named.length, typeof named.prototype, named.displayName, named.arguments === null || named.arguments === undefined);
Object.prototype.__defineGetter__.call(keep.list[0], keep.names[0] + 'g', () => 'got'); say(d.fog, l.fog);
Object.defineProperty(keep.list[1], t, { value: 'defined' }); Object.defineProperty(keep.list[0], keep.n ? t : s, { get: () => 'symbol getter' });
say(l[t], d[t], m[t]);

const want = [
  'false undefined undefined undefined undefined false false false false undefined undefined undefined undefined',
  'true 41 x true 2.5 true true true false undefined undefined undefined undefined',
  'true 1 2 4 3 false 42 5',
  "a|b\\n 2 true undefined true",
  '1 abcd c undefined 2',
  'named 0 object undefined true',
  'got undefined',
  'defined symbol getter undefined'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
