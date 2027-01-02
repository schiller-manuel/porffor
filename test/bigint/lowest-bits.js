// functions get only the lowest 64 bits of a big integer when that's all they ask for
const run = JSON.parse('true'), M = 2n ** 64n - 1n;
let failed = 0;
const check = (name, got, want) => {
  if (Object.is(got, want)) return;
  if (++failed < 20) console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};
const S = x => BigInt.asIntN(64, x), U = x => BigInt.asUintN(64, x);
// the same number of a size that nobody knows
const any = x => BigInt(`${x}`);
const ENDS = [ 0n, 1n, 3n, 10n, 63n, 64n, 2n ** 32n, 2n ** 41n, 2n ** 53n, 2n ** 61n, 2n ** 62n - 1n, 2n ** 62n, 2n ** 63n - 1n, 2n ** 63n, 2n ** 63n + 1n, M, 2n ** 64n, 2n ** 90n + 5n ];
const all = [];
for (const x of ENDS) if (run) all.push(any(x), any(-x));
const cut = x => { const m = any(2n ** 64n), r = x % m; return r < 0n ? r + m : r; };
const cutSigned = x => { const r = cut(x); return r > any(2n ** 63n - 1n) ? r - any(2n ** 64n) : r; };
const W = 2n ** 64n, abs = x => x < 0n ? -x : x, whole = x => x + 1n;
const low = (x, y) => y > 9n ? U(x + y) : S(x * 5n) + 1n, given = (x = 5n) => U(x * 7n), first = (...l) => U(l[0] * 3n) + BigInt(l.length), down = (x, n) => n ? down(x * 3n + 1n, n - 1) : U(x);
const caught = x => { const f = () => x; return U(x) + f(); }, tested = x => U(x) + (x > 5n ? 1n : 0n), renamed = x => { x = x * x; if (run) x++; return U(x); };
function counted(x) { return U(x) + BigInt(arguments.length); }
function twice(x) { return U(x) + arguments[0]; }
function* steps(x) { yield U(x); yield x; }
class Cut { constructor(x) { this.k = U(x); } mix(x) { return U(x * this.k) ^ 1n; } get own() { return this.k; } static of(x) { return S(x ^ x << 3n); } }
class Kept extends Cut { mix(x) { return x * this.k; } }
const both = (x, y) => `${x} ${U(y)}`, ping = (x, n) => n > 0 ? pong(x + 1n, n - 1) : x, pong = (x, n) => ping(x * 3n, n), there = (x, n) => back(x * 3n, n), back = (x, n) => n > 0 ? there(x + 1n, n - 1) : x;
BigInt.prototype.own = function () { 'use strict'; return this; };
const cutter = new Cut(31n), either = [ cutter, new Cut(-3n) ], mixers = [ cutter, new Kept(5n) ];
// no list of more than 24 functions: what those get isn't known
const PASSED = [
  (a, b) => low(a * b, b), (a, b) => given(a * b) + given(), (a, b) => first(a * b, a, b), (a, b) => down(a * b, 3), (a, b) => caught(a * b), (a, b) => tested(a * b), (a, b) => renamed(a * b), (a, b) => counted(a * b),
  (a, b) => twice(a * b), (a, b) => { const [ x, y ] = steps(a * b); return x + y; }, (a, b) => cutter.mix(a * b), (a, b) => either[b < 0n ? 1 : 0].mix(a * b), (a, b) => mixers[b < 0n ? 1 : 0].mix(a * b), (a, b) => Cut.of(a * b),
  (a, b) => new Cut(a * b).own, (a, b) => (b < 0n ? U : S)(a * b), (a, b) => (b < 0n ? U : whole)(a * b), (a, b) => U.call(null, a * b) + [ a * b ].map(U)[0] + U.apply(null, [ a * b ]),
  (a, b) => { const p = a * b; return both(p, p); }, (a, b) => (a * b).own(), (a, b) => ping(a * b, 3) + pong(a * b, 2), (a, b) => there(a * b, 2) + back(a * b, 3)
];
const ALL = [
  (a, b) => b > 9n ? cut(a * b + b) : cutSigned(a * b * 5n) + 1n, (a, b) => cut(a * b * 7n) + 35n, (a, b) => cut(a * b * 3n) + 3n, (a, b) => cut(a * b * 27n + 13n), (a, b) => cut(a * b) + any(a * b),
  (a, b) => cut(a * b) + (any(a * b) > 5n ? 1n : 0n), (a, b) => cut(a * a * any(b * b) + 1n), (a, b) => cut(a * b) + 1n, (a, b) => cut(a * b) + any(a * b), (a, b) => cut(a * b) + any(a * b), (a, b) => any(cut(a * b * 31n)) ^ 1n,
  (a, b) => any(cut(a * b * (b < 0n ? W - 3n : 31n))) ^ 1n, (a, b) => b < 0n ? any(a * b) * 5n : any(cut(a * b * 31n)) ^ 1n, (a, b) => cutSigned(any(a * b) ^ any(a * b * 8n)), (a, b) => cut(a * b),
  (a, b) => (b < 0n ? cut : cutSigned)(a * b), (a, b) => b < 0n ? cut(a * b) : any(a * b) + 1n, (a, b) => cut(a * b) * 3n,
  (a, b) => `${a * b} ${cut(a * b)}`, (a, b) => any(a * b), (a, b) => any(a * b) * 54n + 51n, (a, b) => any(a * b) * 54n + 51n
];
PASSED.forEach((f, i) => { const g = ALL[i]; for (const a of all) for (const b of all) check(`passed ${i} of ${a} and ${b}`, f(a, b), g(a, b)); });

const RESTS = [
  (a, b) => abs(a * b) % W, (a, b) => (a * b % W + W) % W, (a, b) => a * b % W,
  (a, b) => abs(a * b) % 2n ** 32n + abs(a) % 1n + a * b % 2n ** 32n * W, (a, b) => U(a * b % (3n * W)) - abs(a * b) % 3n
];
const PARTS = [
  (a, b) => cut(abs(any(a * b))), (a, b) => cut(a * b), (a, b) => { const r = cut(abs(any(a * b))); return any(a * b) < 0n ? -r : r; },
  (a, b) => { const r = any(abs(any(a * b)) & 0xffffffffn); return any(a * b) < 0n ? r - r * W : r + r * W; }, (a, b) => cut(a * b) - any(abs(any(a * b))) % any(3n)
];
RESTS.forEach((f, i) => { const g = PARTS[i]; for (const a of all) for (const b of all) check(`rest ${i} of ${a} and ${b}`, f(a, b), g(a, b)); });
const none = (a, b) => { try { return U(a * b % 0n); } catch (e) { return e.constructor.name; } };
for (const a of all) check(`${a} % 0`, none(a, 3n), 'RangeError');

// objects of which nothing is known
const [ made ] = JSON.parse('[1]').map(() => ({ leaves: whole }));
const filled = JSON.parse('{}');
filled.leaves = whole;
const chosen = [ { leaves: whole }, new Map(), { leaves: U } ][run ? 0 : 2];
const map = structuredClone(new Map(all.flatMap(a => all.map(b => [ any(a) * any(b), `${any(a) * any(b)}` ]))));
// a method given by a getter, by a proxy, by the prototype and one that was replaced
const getters = { get leaves() { return whole; } }, others = { get leaves() { return run ? whole : U; } }, proxy = new Proxy({ leaves: U }, { get: () => whole });
class Leaves { leaves(x) { return U(x); } }
const under = new Leaves(), replaced = new Leaves();
if (run) { Object.setPrototypeOf(under, { leaves: whole }); replaced.leaves = whole; }
const named = { leaves: U };
if (run) named[[ 'lea', 'ves' ].join('')] = whole;
// functions of which nothing is known
const [ found ] = JSON.parse('[1]').map(() => whole), bound = whole.bind(null), other = [ U, whole ][+run];

for (const a of all) for (const b of all) {
  const want = any(a) * any(b), name = `${a} * ${b}`;
  check(`map ${name}`, map.get(a * b), `${want}`);
  check(`made ${name}`, made.leaves(a * b), want + 1n);
  check(`filled ${name}`, filled.leaves(a * b), want + 1n);
  check(`chosen ${name}`, chosen.leaves(a * b), want + 1n);
  check(`getters ${name}`, getters.leaves(a * b), want + 1n);
  check(`others ${name}`, others.leaves(a * b), want + 1n);
  check(`proxy ${name}`, proxy.leaves(a * b), want + 1n);
  check(`under ${name}`, under.leaves(a * b), want + 1n);
  check(`replaced ${name}`, replaced.leaves(a * b), want + 1n);
  check(`named ${name}`, named.leaves(a * b), want + 1n);
  check(`found ${name}`, found(a * b), want + 1n);
  check(`bound ${name}`, bound(a * b), want + 1n);
  check(`other ${name}`, other(a * b), want + 1n);
}

// what is loaded: elements, fields and captured variables, beyond the end too
class Holder { constructor(x) { this.x = x; } low(y) { return U(this.x * y); } both(y) { return `${U(this.x * y)} ${this.x}`; } next(y) { this.x = this.x * y + 1n; return this.x & M; } }
const lows = (l, i, y) => (l[i] ^ y) * 31n & M, lowSum = (l, y) => { let r = y; for (let i = 0; i < l.length; i++) r = S(r * 31n + l[i]); return r; }, lowBoth = (l, i, y) => `${U(l[i] + y)} ${l[i]}`;
const beyond = (l, i, y) => { try { return `${U(l[i] + y)}`; } catch (e) { return e.constructor.name; } };
// the slow version may need all of it
let captured = any(5);
const gone = x => x === undefined, few = [ 1n, 2n, 5n ], late = (l, i, j, y) => { const x = l[i]; captured = y; const z = few[j]; return gone(z) ? x + 1n : U(x * y + z); };
const hold = x => { captured = x; }, lowCaptured = y => U(captured * y), then = y => { captured = captured * y + 1n; return captured & M; };
all.forEach((x, i) => {
  for (const y of [ 1n, -3n, 0x9e3779b97f4a7c15n, W + 7n ]) {
    const name = `loaded ${x} with ${y}`, z = any(x) * any(y), o = new Holder(x);
    check(name, `${lows(all, i, y)} ${lowBoth(all, i, y)}`, `${cut((any(x) ^ any(y)) * any(31))} ${cut(any(x) + any(y))} ${x}`);
    check(`late ${name}`, `${late(all, i, 1, y)} ${late(all, i, 3, y)}`, `${cut(z + any(2))} ${any(x) + any(1)}`);
    check(`field ${name}`, `${o.low(y)} ${o.both(y)} ${o.next(y)} ${o.next(y)}`, `${cut(z)} ${cut(z)} ${x} ${cut(z + any(1))} ${cut((z + any(1)) * any(y) + any(1))}`);
    hold(x);
    check(`captured ${name}`, `${lowCaptured(y)} ${then(y)} ${then(y)} ${captured}`, `${cut(z)} ${cut(z + any(1))} ${cut((z + any(1)) * any(y) + any(1))} ${(z + any(1)) * any(y) + any(1)}`);
  }
});
check('beyond', `${beyond(all, 3, 5n)} ${beyond(all, 99, 5n)}`, `${cut(any(all[3]) + any(5))} TypeError`);
{
  let r = any(7);
  for (const x of all) r = cutSigned(r * any(31) + any(x));
  check('sum of all', lowSum(all, 7n), r);
}
console.log(failed ? `${failed} failed` : 'ok');
if (failed) throw new Error(failed + ' failed');
