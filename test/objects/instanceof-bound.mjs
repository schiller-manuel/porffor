const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
{
class A {} class B extends A {} class C {}
const is = Function.prototype[Symbol.hasInstance];
const bound = A.bind(null), twice = bound.bind(null, 1), b = new B(), c = new C();
say(b instanceof bound, c instanceof bound, b instanceof twice, c instanceof twice, is.call(bound, b), is.call(twice, c), bound[Symbol.hasInstance](b));
say(1 instanceof bound, null instanceof bound, 'x' instanceof twice, undefined instanceof twice);
say(new bound() instanceof A, new bound() instanceof bound, new twice() instanceof B);
}
{
// what has no instances
const tries = (o, f) => { try { return o instanceof f; } catch (e) { return e.constructor.name; } };
const arrow = (() => {}).bind(null), method = ({ m() {} }).m.bind(null), as = (async () => {}).bind(null), builtin = Math.max.bind(null), called = Function.prototype.call.bind(Array.prototype.slice);
for (const f of [ arrow, method, as, builtin, called, {}, 5, null, undefined, 'x' ]) say(tries({}, f), tries([], f), tries(1, f), tries(null, f));
const given = () => {}; given.prototype = { a: 1 };
const bg = given.bind(null); say(tries(Object.create(given.prototype), bg), tries({}, bg));
function* g() {} const h = g.bind(null); say(tries(g(), h), tries(h(), h), tries(h(), g), tries({}, h));
async function* ag() {} const ah = ag.bind(null); say(tries(ag(), ah), tries(ah(), ah), tries({}, ah));
}
{
// asked in a way of its own
class Even { static [Symbol.hasInstance](n) { return n % 2 === 0; } }
const be = Even.bind(null), bbe = be.bind(null);
say(2 instanceof be, 3 instanceof be, 4 instanceof bbe, 5 instanceof bbe);
function F() {} const bf = F.bind(null); Object.defineProperty(bf, Symbol.hasInstance, { value: () => true }); say(5 instanceof bf, {} instanceof bf);
function G() {} Object.defineProperty(G, Symbol.hasInstance, { value: () => 'yes' }); say(5 instanceof G.bind(), G.bind() instanceof G);
function H() {} const bh = H.bind(null); bh.prototype = Array.prototype; say([] instanceof bh, new H() instanceof bh);
const bh2 = H.bind(null); H.prototype = Array.prototype; say([] instanceof bh2, new H() instanceof bh2, new bh2() instanceof bh2);
function K() {} const bk = K.bind(null); K.prototype = 5; try { say({} instanceof bk); } catch (e) { say(e.constructor.name); } say(5 instanceof bk);
say('prototype' in bh2, bh2.prototype, Object.getOwnPropertyNames(bh2).join(), Reflect.ownKeys(bh2).length, Object.getOwnPropertySymbols(bh2).length);
}

const want = [
  'true false true false true false true',
  'false false false false',
  'true true false',
  'TypeError TypeError false false',
  'TypeError TypeError false false',
  'TypeError TypeError false false',
  'TypeError TypeError false false',
  'TypeError TypeError false false',
  'TypeError TypeError TypeError TypeError',
  'TypeError TypeError TypeError TypeError',
  'TypeError TypeError TypeError TypeError',
  'TypeError TypeError TypeError TypeError',
  'TypeError TypeError TypeError TypeError',
  'true false',
  'true true true false',
  'true true false',
  'true false true false',
  'true true',
  'true true',
  'false true',
  'true true true',
  'TypeError',
  'false',
  'false undefined length,name 2 0'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
