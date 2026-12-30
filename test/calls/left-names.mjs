// statements that can only run later write under names, or with functions of Object, which only they know:
// what comes after them has to see it, on the object itself, through other variables and on what inherits
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const late = process.argv.length; // 2, only known at runtime
const pick = (a, b) => late > 1 ? b : a;
const show = (label, ...list) => say([ label, ...list.map(x => JSON.stringify(x) ?? String(x)) ].join(' '));

const a = { x: 1, y: 2 };
a[pick('x', 'z')] = 3;
const az = a.z, ax = a.x;
show('constant', az, ax, a);

const b1 = { v: 1 }, b2 = { v: 2 };
let b = b1;
b[pick('w', 'v')] = 10;
const b1v = b1.v;
b = b2;
b[pick('w', 'v')] = 20;
const b2v = b2.v;
show('changing', b1v, b2v, b1, b2);

const c1 = { v: 1 }, c2 = { v: 2 };
let c = c1;
if (late > 1) c = c2;
c[pick('w', 'v')] = 30;
const c1v = c1.v, c2v = c2.v;
show('changed later', c1v, c2v, c1, c2);

const d1 = { v: 1 }, d2 = { v: 2 };
let d = d1;
function setD(value) { d[pick('w', 'v')] = value; }
setD(late);
const d1v = d1.v, d2v = d2.v;
d = d2;
setD(late + 1);
const d3v = d1.v, d4v = d2.v;
show('through a function', d1v, d2v, d3v, d4v);

const e = { p: 1 };
if (late > 1) Object.defineProperty(e, 'p', { get() { return 50; }, configurable: true, enumerable: true });
const ep = e.p, eq = e.q;
show('defined', ep, eq, e);

const f = { p: 1 };
if (late > 1) Object.assign(f, { p: late, q: 60 });
const fp = f.p, fq = f.q, fr = f.r;
show('assigned', fp, fq, fr, f);

const g = { p: 1 };
if (late > 1) Object.freeze(g);
let gone = 0;
try { g.p = 70; } catch { gone++; }
try { g.q = 71; } catch { gone++; }
const gf = Object.isFrozen(g);
show('frozen', gone, gf, g.p, g.q, g);

const h1 = { deep: 80 }, h = { p: 1 };
if (late > 1) Object.setPrototypeOf(h, h1);
const hd = h.deep, hp = h.p;
show('prototype', hd, hp, h);

const i1 = { deep: 90 }, i = { p: 1 };
if (late > 1) i.__proto__ = i1;
const id = i.deep;
show('__proto__', id, i);

const j = {}, mark = Symbol('mark'), other = Symbol('other');
j[mark] = late;
const jm = j[mark], jo = j[other];
show('symbols', jm, jo, Object.getOwnPropertySymbols(j).length);

const k = { one: 1, two: 2 };
let name = 'one';
k[name] = late;
name = 'two';
const k1 = k.one, k2 = k.two;
if (late > 1) name = 'one';
k[name] = late + 100;
const k3 = k.one, k4 = k.two;
show('names', k1, k2, k3, k4, k);

const n = [ 1, 2, 3 ];
n[pick(0, 1)] = 9;
const n0 = n[0], n1 = n[1], nl = n.length;
show('elements', n0, n1, nl, n);

const o = { z: 1 };
if (late > 1) o.y = 2;
o.x = 3;
show('order', Object.keys(o), o);

class Base { who() { return 'base'; } }
class Other { who() { return 'other'; } }
const q = new Base();
if (late > 1) Object.setPrototypeOf(q, Other.prototype);
const qw = q.who(), qb = q instanceof Base, qo = q instanceof Other;
show('class', qw, qb, qo);

class Above { get v() { return 'above'; } }
class Below extends Above {}
const below = new Below(), before = below.v;
Above.prototype[pick('w', 'u')] = late;
Object.defineProperty(Below.prototype, pick('w', 'v'), { value: 'between' });
const bv = below.v, bu = below.u;
show('inherited', before, bv, bu);

const r = { get v() { return 1; } };
if (late > 1) Object.defineProperties(r, { v: { value: 2 }, w: { value: 3, enumerable: true } });
const rv = r.v, rw = r.w;
show('several', rv, rw, r);

const names = [ 'alpha', 'beta' ], s = { alpha: 0, beta: 0, gamma: 0 };
for (const x of names) s[x] = late;
const sa = s.alpha, sb = s.beta, sg = s.gamma;
show('loop', sa, sb, sg);

const w = { v: 1 };
if (late > 1) delete w[pick('w', 'v')];
const wv = w.v, wh = 'v' in w, wo = Object.hasOwn(w, 'v');
show('deleted', wv, wh, wo);

const untouched = { v: 1 };
untouched.v++;
const uv = untouched.v;
show('untouched', uv, untouched);

const want = [
  'constant 3 1 {"x":1,"y":2,"z":3}',
  'changing 10 20 {"v":10} {"v":20}',
  'changed later 1 30 {"v":1} {"v":30}',
  'through a function 2 2 2 3',
  'defined 50 undefined {"p":50}',
  'assigned 2 60 undefined {"p":2,"q":60}',
  'frozen 2 true 1 undefined {"p":1}',
  'prototype 80 1 {"p":1}',
  '__proto__ 90 {"p":1}',
  'symbols 2 undefined 1',
  'names 2 2 102 2 {"one":102,"two":2}',
  'elements 1 9 3 [1,9,3]',
  'order ["z","y","x"] {"z":1,"y":2,"x":3}',
  'class "other" false true',
  'inherited "above" "between" 2',
  'several 2 3 {"v":2,"w":3}',
  'loop 2 2 0',
  'deleted undefined false false',
  'untouched 2 {"v":2}'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
