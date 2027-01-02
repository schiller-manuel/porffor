// symbols among names only known at run time
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const out = [], put = (...x) => out.push(x.map(y => typeof y === 'symbol' ? y.toString() : typeof y === 'function' ? 'fn' : JSON.stringify(y) ?? 'undefined').join(' '));
const late = process.argv.length === 2, tag = Symbol('tag'), other = Symbol.for('other');
const pick = (a, b) => late ? a : b;
// none
{
  const o = { a: 1 };
  o[pick('b', 'c')] = 2;
  put(Object.getOwnPropertySymbols(o), Object.getOwnPropertySymbols(o).length, Reflect.ownKeys(o));
  for (const s of Object.getOwnPropertySymbols(o)) put('never', s);
  put(o[Symbol.iterator], o[Symbol.toPrimitive], o[tag], tag in o);
  try { for (const x of o) put(x); } catch (e) { put(e instanceof TypeError); }
}
// one that is known, one that isn't
{
  const o = { a: 1, [tag]: 5 };
  o[pick('b', 'c')] = 2;
  put(Object.getOwnPropertySymbols(o).length, Object.getOwnPropertySymbols(o)[0], o[tag], Reflect.ownKeys(o).length);
  const p = { a: 1 };
  p[pick(tag, other)] = 7;
  put(Object.getOwnPropertySymbols(p).length, Object.getOwnPropertySymbols(p)[0], p[tag], p[other], Reflect.ownKeys(p).length);
}
// only later
{
  const o = {}, seen = [];
  o[pick('x', 'y')] = 1;
  for (let i = 0; i < 3; i++) {
    seen.push(Object.getOwnPropertySymbols(o).length, Reflect.ownKeys(o).length, o[tag], [ ...Object.getOwnPropertySymbols(o) ].map(String).join());
    if (i === 0) o[pick(tag, 'z')] = 'later';
    if (i === 1) o[pick(other, 'z')] = 'more';
  }
  put(seen);
}
// an iterator under a name only known at run time
{
  const o = { n: 3 };
  o[pick('kind', 'none')] = 'k';
  let r = [];
  try { r = [ ...o ]; } catch (e) { put(e instanceof TypeError); }
  o[pick(Symbol.iterator, 'x')] = function* () { for (let i = 0; i < this.n; i++) yield i; };
  put([ ...o ], r);
  const q = {};
  for (const [ k, v ] of [ [ 'n', 2 ], [ Symbol.iterator, function* () { yield this.n; } ] ]) q[k] = v;
  for (const x of q) put('q', x);
}
// copies take them over
{
  const o = {}, keys = [ 'a', 'b', tag ];
  for (const k of keys) o[k] = typeof k;
  const a = { ...o }, b = Object.assign({ z: 1 }, o), c = Object.assign({ get b() { return 'getter'; }, set b(v) { put('set', v); } }, o), { a: gone, ...rest } = o;
  put(a[tag], b[tag], c[tag], rest[tag], gone, Object.getOwnPropertySymbols(a).length, Object.getOwnPropertySymbols(b).length, Object.getOwnPropertySymbols(rest).length, c.b);
  const t = {};
  for (const k of keys.slice(0, 2)) t[k] = 1;
  const u = { ...t }, v = Object.assign({}, t, [ 7, 8 ]);
  put(u[tag], Object.getOwnPropertySymbols(u).length, v, v.length, v[tag], v[1], v['1'], v.a);
  put(Object.getOwnPropertySymbols(Object.getOwnPropertyDescriptors(o)).length, Object.getOwnPropertySymbols(Object.getOwnPropertyDescriptors(t)).length, Object.getOwnPropertyDescriptors(o)[tag].value);
  put(Object.getOwnPropertySymbols(Object.fromEntries(keys.map(k => [ k, 1 ]))).length, Object.fromEntries(keys.map(k => [ k, k === tag ? 'yes' : 'no' ]))[tag]);
}
// accessors under them
{
  const o = {};
  for (const k of [ 'a', tag ]) Object.defineProperty(o, k, { get() { return 'got ' + typeof k; }, enumerable: true, configurable: true });
  put(o[tag], o.a, Object.getOwnPropertySymbols(o).length, Reflect.ownKeys(o).length, { ...o }[tag]);
  const p = {};
  for (const k of [ 'a', 'b' ]) Object.defineProperty(p, k, { get() { return 'got ' + k; }, enumerable: true });
  put(p[tag], p.a, Object.getOwnPropertySymbols(p).length, { ...p });
  class A { get [pick(tag, 'x')]() { return 'class'; } static [pick(other, 'y')] = 'static'; [pick(tag, 'y') === tag ? other : 'n'] = 'field'; }
  const x = new A();
  put(x[tag], x[other], A[other], Object.getOwnPropertySymbols(x).length, Object.getOwnPropertySymbols(A.prototype).length, Object.getOwnPropertySymbols(A).length);
}
// inherited
{
  const p = {};
  p[pick(tag, 'x')] = 'above';
  const o = Object.create(p);
  o[pick('own', 'x')] = 1;
  put(o[tag], tag in o, Object.getOwnPropertySymbols(o).length, Object.getOwnPropertySymbols(p).length);
}
// made enumerable later
{
  const o = {};
  Object.defineProperty(o, 'hidden', { value: 1, writable: true, configurable: true });
  const before = { ...o }, a = Object.assign({}, o);
  put(before.hidden, a.hidden, Object.values(o), Object.entries(o));
  Object.defineProperty(o, 'hidden', { enumerable: true });
  const after = { ...o }, b = Object.assign({}, o);
  put(after.hidden, b.hidden, Object.values(o), Object.entries(o));
  const d = {};
  Object.defineProperty(d, 'k', { value: 1, writable: true, configurable: true });
  put({ ...d }.k);
  delete d.k;
  d.k = 2;
  put({ ...d }.k, Object.values(d), Object.assign({}, d).k);
}
say(out.join('\n'));

const want = [
  "[] 0 [\"a\",\"b\"]\nundefined undefined undefined false\ntrue\n1 Symbol(tag) 5 3\n1 Symbol(tag) 7 undefined 2\n[0,1,null,\"\",1,2,\"later\",\"Symbol(tag)\",2,3,\"later\",\"Symbol(tag),Symbol(other)\"]\ntrue\n[0,1,2] []\n\"q\" 2\n\"set\" \"string\"\n\"symbol\" \"symbol\" \"symbol\" \"symbol\" \"string\" 1 1 1 \"getter\"\nundefined 0 {\"0\":7,\"1\":8,\"a\":1,\"b\":1} undefined undefined 8 8 1\n1 0 \"symbol\"\n1 \"yes\"\n\"got symbol\" \"got string\" 1 2 \"got symbol\"\nundefined \"got a\" 0 {\"a\":\"got a\",\"b\":\"got b\"}\n\"class\" \"field\" \"static\" 1 1 1\n\"above\" true 0 1\nundefined undefined [] []\n1 1 [1] [[\"hidden\",1]]\nundefined\n2 [2] 2"
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
