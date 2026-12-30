// things added to values and reasons after or while a promise has them, and methods of promises replaced later
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const run = process.argv.length > 0;
class Item { constructor(n) { this.n = n; } show() { return 'item ' + this.n; } }
const log = (...a) => say(...a);
const item = new Item(1), p = Promise.resolve(item);
Item.prototype.show = function () { return 'new ' + this.n; };
item.extra = 'more';
log((await p).show(), (await p).extra);
const why = new Error('first'), bad = Promise.reject(why);
why.code = 'E1'; why.message = 'second';
try { await bad; } catch (e) { log(e.message, e.code, e === why); e.seen = [ 1, 2 ]; }
log(why.seen.join());
// names only known at runtime
const key = run ? 'th' + 'en' : 'x';
const odd = {}; odd[key] = ok => ok('by name');
log(await odd, await Promise.resolve(odd));
const plain = new Item(4);
log((await new Promise(r => r(plain))).n);
Item.prototype[run ? 'th' + 'en' : 'y'] = function (ok) { delete Item.prototype.then; ok({ n: 'then of ' + this.n }); };
log((await plain).n, (await plain).n);
// kept, handed on, called later or twice
const hold = {}; const kept = new Promise((a, b) => { hold.a = a; hold.b = b; });
hold[run ? 'b' : 'a'](new RangeError('held'));
log(await kept.catch(e => e.name + e.message), hold.a.name === '', hold.a.length, typeof hold.b);
const list = []; const ps = [ 1, 2, 3 ].map(n => new Promise(r => list.push(r)));
list.forEach((r, k) => r({ k, of: item }));
log((await Promise.all(ps)).map(x => x.k + x.of.show()).join());
const call = (f, ...a) => f(...a);
log(await new Promise((ok, no) => call(run ? ok : no, [ 5, 6 ], 'ignored')).then(x => x.join('-')));
log(await new Promise(function () { const [ , no ] = arguments; no.call(null, new TypeError('by call')); }).catch(e => e.message));
log(await new Promise(ok => ok.apply(undefined, [ new Item(9) ])).then(x => x.show()));
log(await new Promise(ok => setTimeout(ok.bind(null, 'bound'), 1)));
// a receiver nothing is known about
const any = JSON.parse('{"a":1}'); any.p = Promise.reject(new Item(6)); any.q = Promise.resolve(new Item(7));
log(await any[run ? 'p' : 'q'].catch(e => e.show()), await any.q.then(v => v.show()));
// other classes of promises
class Mine extends Promise { static made = 0; constructor(f) { super(f); Mine.made++; } get mine() { return true; } }
const m = new Mine(r => r(new Item(8)));
log((await m).show(), m.then(x => x).mine, Mine.made, Mine.resolve(1) instanceof Mine);
log(await Mine.reject(new Item(10)).catch(e => e.show()));
const was = Promise.prototype.then; let calls = 0;
Promise.prototype.then = function (a, b) { calls++; return was.call(this, a, b); };
log(await Promise.reject(new Item(12)).catch(e => e.show()), calls);
Promise.prototype.then = was;

const want = [
  'new 1 more',
  'second E1 true',
  '1,2',
  'by name by name',
  '4',
  'then of 4 4',
  'RangeErrorheld true 1 function',
  '0new 1,1new 1,2new 1',
  '5-6',
  'by call',
  'new 9',
  'bound',
  'new 6 new 7',
  'new 8 true 3 true',
  'new 10',
  'new 12 1'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
