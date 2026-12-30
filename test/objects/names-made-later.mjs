const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const out = [];
const put = (...x) => out.push(x.map(v => typeof v === 'function' ? 'fn ' + v.name : typeof v === 'symbol' ? v.toString() : JSON.stringify(v)).join(' '));
const late = process.argv.length;

// names of a prototype only seen by for…in
function Base() { this.own = 1; }
Object.defineProperty(Base.prototype, 'hidden', { value: 1, configurable: true, writable: true });
const visit = o => { const r = []; for (const k in o) r.push(k); return r; };
const b = new Base();
put(visit(b), visit(Base.prototype));
if (late > 1) Object.defineProperty(Base.prototype, 'hidden', { enumerable: true });
put(visit(b), visit(Base.prototype), Object.keys(Base.prototype));

// deleted and set again
const d = {};
Object.defineProperty(d, 'x', { value: 1, configurable: true });
d.y = 2;
put(Object.keys(d), visit(d));
if (late > 1) { delete d.x; d.x = 3; }
put(Object.keys(d), visit(d));
const drop = (o, k) => { delete o[k]; };
const e = {};
Object.defineProperty(e, 'a', { value: 1, configurable: true });
put(Object.keys(e));
drop(e, late > 1 ? 'a' : 'b');
e.a = 5;
put(Object.keys(e), visit(e));

// a class with a static method that a static field takes the place of
class A { static x() {} static y() {} static x = 1; }
put(Object.keys(A), visit(A), Object.getOwnPropertyNames(A).includes('y'));
class B { get p() { return 1; } q() {} }
put(visit(new B()), visit(B.prototype), Object.getOwnPropertyNames(B.prototype));
if (late > 1) Object.defineProperty(B.prototype, 'p', { enumerable: true });
put(visit(new B()), visit(B.prototype));

// some objects of a kind have it enumerable
const make = n => { const o = { base: n }; Object.defineProperty(o, 'maybe', { value: n, enumerable: n % 2 === 0, configurable: true }); return o; };
for (let n = 0; n < 4; n++) put(Object.keys(make(n)), visit(make(n)), Reflect.ownKeys(make(n)));

// names only known later
const given = {};
for (const w of [ 'one', 'two', String(late) ]) given[w] = w.length;
put(visit(given), Object.keys(given), Object.entries(given));

// nothing to go over
const bind = (from, to) => { let n = 0; for (const k in from) { if (!Object.prototype.hasOwnProperty.call(from, k)) continue; if (!(k in to)) to[k] = from[k].bind(to); n++; } return n; };
function None() {}
function Some() {}
Some.prototype.hello = function () { return 'hello ' + this.name; };
const n1 = new None(), s1 = new Some();
s1.name = 'some';
put(bind(None.prototype, n1), Object.keys(n1), bind(Some.prototype, s1), Object.keys(s1), bind(Some.prototype, n1), Object.keys(n1), typeof n1.hello);
n1.name = 'none';
put(n1.hello(), s1.hello());

// comparisons leave names out
const names = [];
const src = { a: 1, inst: () => 1, b: 'x', skip: Symbol('s'), c: [ 1 ] };
const to = {};
for (const k of Object.keys(src)) { if (k === 'inst' || k === 'skip') { names.push(k); continue; } to[k] = src[k]; }
put(names, to, Object.keys(to));
for (const k in src) if (k !== 'a' && k !== 'b' && k !== 'c') put(k, typeof src[k]);
let one = null;
for (const k of Object.keys({ only: 1 })) if (k !== 'only') one = k;
put(one);
const g = Object.create({ up: 1, over: 2 }, { over: { value: 1 }, mine: { value: 2, enumerable: true } });
put(visit(g), Object.keys(g), Object.getOwnPropertyNames(g));
Object.setPrototypeOf(g, { other: 1 });
put(visit(g));
const nul = Object.create(null); nul.k = 1; put(visit(nul), Object.keys(nul));
Object.prototype.extra = 1; put(visit(nul), visit(g), visit({})); delete Object.prototype.extra; put(visit({}));
say(out.join('\n'));

const want = [
  "[\"own\"] []\n[\"own\",\"hidden\"] [\"hidden\"] [\"hidden\"]\n[\"y\"] [\"y\"]\n[\"y\",\"x\"] [\"y\",\"x\"]\n[]\n[\"a\"] [\"a\"]\n[\"x\"] [\"x\"] true\n[] [] [\"constructor\",\"p\",\"q\"]\n[\"p\"] [\"p\"]\n[\"base\",\"maybe\"] [\"base\",\"maybe\"] [\"base\",\"maybe\"]\n[\"base\"] [\"base\"] [\"base\",\"maybe\"]\n[\"base\",\"maybe\"] [\"base\",\"maybe\"] [\"base\",\"maybe\"]\n[\"base\"] [\"base\"] [\"base\",\"maybe\"]\n[\"2\",\"one\",\"two\"] [\"2\",\"one\",\"two\"] [[\"2\",1],[\"one\",3],[\"two\",3]]\n0 [] 1 [\"name\"] 1 [\"hello\"] \"function\"\n\"hello none\" \"hello some\"\n[\"inst\",\"skip\"] {\"a\":1,\"b\":\"x\",\"c\":[1]} [\"a\",\"b\",\"c\"]\n\"inst\" \"function\"\n\"skip\" \"symbol\"\nnull\n[\"mine\",\"up\"] [\"mine\"] [\"over\",\"mine\"]\n[\"mine\",\"other\"]\n[\"k\"] [\"k\"]\n[\"k\"] [\"mine\",\"other\",\"extra\"] [\"extra\"]\n[]"
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
