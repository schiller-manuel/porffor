const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
{
// known only when it runs
const n = Number(process.argv.length > 0) + 1;
function P(x) { this.x = x; } function Q() {}
Q.prototype = Object.create(P.prototype);
const make = f => f.bind(null, n), other = (o, f) => o instanceof f;
const p = new P(n), q = new Q(), bp = make(P), bq = make(Q), bb = make(bp);
say(p instanceof bp, q instanceof bp, p instanceof bq, q instanceof bq, p instanceof bb, {} instanceof bb);
for (const f of [ P, Q, bp, bq, bb, Object, Object.bind(null), Array.bind(null), Map.bind() ]) say(other(p, f), other(q, f), other([], f), other({}, f), other(null, f), other(5, f), other(new Map(), f), other(Object.create(null), f));
say(new bp() instanceof P, new bp().x, new bp() instanceof bp, new bb() instanceof bb, new bb() instanceof P);
class R { #a = n; get a() { return this.#a; } m() {} static s() {} }
const br = R.bind(null); say(new R() instanceof br, new br() instanceof br, new br().a, new (class extends R {})() instanceof br);
{ const bp = R.bind(null); bp.prototype = R.prototype; class S extends bp {} const s = new S(); say(s instanceof bp, s instanceof R, s instanceof S, s.a, new R() instanceof S); }
}
{
// proxies, other targets
const n = Number(process.argv.length > 0) + 1;
class A {} const p = new Proxy(A, {}), bp = p.bind(null), pb = new Proxy(A.bind(null), {});
const is = (o, f) => { try { return o instanceof f; } catch (e) { return e.constructor.name; } };
say(is(new A(), p), is(new A(), bp), is(new A(), pb), is({}, bp), is({}, pb), is(5, pb));
const seen = []; const q = new Proxy(A, { get(t, k) { seen.push(String(k)); return t[k]; } }); const bq = q.bind(null); seen.length = 0; say(is(new A(), bq), seen.join());
const list = [ A, A.bind(null), A.bind(null, 1, 2), A.bind(null).bind(null) ]; say(list.map(f => is(new A(), f)).join(), list.map(f => is(new Map(), f)).join());
function T() { return new.target === undefined ? 'called' : new.target === T ? 'made' : 'other'; } const bt = T.bind(null);
say(bt(), typeof new bt(), is(new bt(), bt), Reflect.construct(bt, [], A) instanceof A, bt.length, bt.name);
function U(...a) { this.a = a; } const bu = U.bind(null, n, 2); say(new bu(3, 4).a.join(), is(new bu(), bu), bu.length, is(new bu(1), U));
function V() { this.n = arguments.length; } const bv = V.bind(null, n); say(new bv(3, 4).n, is(new bv(), bv), is(Object.create(V.prototype), bv));
}

const want = [
  'true true false true true false',
  'true true false false false false false false',
  'false true false false false false false false',
  'true true false false false false false false',
  'false true false false false false false false',
  'true true false false false false false false',
  'true true true true false false true false',
  'true true true true false false true false',
  'false false true false false false false false',
  'false false false false false false true false',
  'true 2 true true true',
  'true true 2 true',
  'true true true 2 false',
  'true true TypeError false TypeError false',
  'true Symbol(Symbol.hasInstance),prototype',
  'true,true,true,true false,false,false,false',
  'called object true true 0 bound T',
  '2,2,3,4 true 0 true',
  '3 true true'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
