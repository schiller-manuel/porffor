// Modules whose functions run while the program starts and do something then
// that can't be known before, in the middle of making everything else.
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); };
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
const log = [];
const note = (...a) => { log.push(a.join(' ')); return a[a.length - 1]; };
const now = () => Date.now() > 0 ? 1 : 2;

// order of effects around a statement that waits
var require_order = __commonJS({ "lib/order.js"(exports, module) {
  var count = 0;
  const next = () => ++count;
  exports.first = next();
  exports.time = now() + next();
  exports.second = next();
  let a = next(), b = now() * 10 + next(), c = next();
  exports.abc = [ a, b, c ];
  exports.count = count;
  exports.get = () => count;
  module.exports.again = function again() { return exports.first + exports.time + exports.second + next(); };
} });

// let, const and class in statements that wait, and closures over them
var require_scopes = __commonJS({ "lib/scopes.js"(exports) {
  const started = now();
  let level = started === 1 ? 'one' : 'two';
  class Base { constructor(x) { this.x = x; this.level = level; } get twice() { return this.x * 2; } static make(x) { return new this(x); } }
  class Later extends Base { constructor(x) { super(x + started); } sum() { return this.x + this.twice; } }
  const Mixed = (B => class extends B { mixed() { return `${this.x}:${this.level}`; } })(started ? Later : Base);
  exports.Base = Base; exports.Later = Later; exports.Mixed = Mixed;
  exports.up = () => (level = level + '!');
  exports.level = () => level;
  {
    let level = 'inner' + started, n = 0;
    const bump = () => `${level} ${++n}`;
    exports.bump = bump;
    bump();
  }
  if (started) { const only = [ started, 'only' ]; exports.only = () => only.join(); } else exports.only = null;
  switch (started) {
    case 1: { let k = 'case one'; exports.kind = () => k; break; }
    default: exports.kind = () => 'default';
  }
  for (const n of [ 1, 2, 3 ]) { const m = n * started; (exports.steps ??= []).push(() => m + n); }
  for (let i = 0; i < 3; i++) (exports.turns ??= []).push(() => i * started);
  let k = 3; while (k-- > started) (exports.whiles ??= []).push(k);
  exports.labelled = 0;
  outer: for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { if (j === i) continue outer; if (i === 3) break outer; exports.labelled += started; }
} });

// thrown and caught
var require_errors = __commonJS({ "lib/errors.js"(exports) {
  const risky = x => { if (x === now()) throw new RangeError('risky ' + x); return x; };
  try { exports.a = risky(2); exports.b = risky(1); exports.c = 'not reached'; } catch (e) { exports.caught = e.message; } finally { exports.finally = note('finally', now()); }
  exports.after = 'after';
  let missing;
  try { missing = require_missing(); } catch (e) { missing = e.message; }
  exports.missing = missing;
} });
var tries = 0;
var require_missing = __commonJS({ "lib/missing.js"(exports) {
  tries++;
  exports.partly = true;
  throw new Error('missing module ' + now());
} });

// a function both used while starting and later with something else
var require_shared = __commonJS({ "lib/shared.js"(exports, module) {
  const cache = new Map(), list = [];
  function add(name, make) { if (cache.has(name)) return cache.get(name); const v = make(name); cache.set(name, v); list.push(name); return v; }
  add('a', n => n + 1);
  add('b', n => n + now());
  add('c', n => ({ n, at: now() }));
  add('a', () => 'never');
  add('d', n => list.length);
  module.exports = { add, list, cache, size: cache.size, get names() { return list.join(); } };
} });

// one factory, several modules
const makeModule = name => { const self = { name, id: note('id', now() + name.length), parts: [] }; self.add = p => (self.parts.push(p), self); return self; };
const m1 = makeModule('one'), m2 = makeModule('three').add('x'), m3 = makeModule('five!').add('y').add('z');

// calls out of loops, more often than statements are left one by one
const table = {};
let index = 0;
const token = (name, value, isGlobal) => { const i = index++; note('token', name, i, now()); table[name] = i; token.source[i] = value; token.regex[i] = new RegExp(value, isGlobal ? 'g' : undefined); };
token.source = []; token.regex = [];
for (const [ n, v ] of Object.entries({ NUM: '0|[1-9]\\d*', WORD: '[a-z]+', ANY: '.', DOT: '\\.', DASH: '-', PLUS: '\\+', GT: '>', LT: '<', EQ: '=', TILDE: '~', CARET: '\\^' })) token(n, v);
token('MAIN', `(${token.source[table.NUM]})\\.(${token.source[table.NUM]})`);
token('MAING', token.source[table.MAIN], true);

const order = require_order(), scopes = require_scopes(), errors = require_errors(), shared = require_shared();
say(JSON.stringify(order), order.get(), order.again(), order.get(), require_order() === order);
const { Base, Later, Mixed } = scopes, x = new Mixed(5), y = Later.make(2);
say(new Base(1).twice, y.sum(), y instanceof Base, x.mixed(), x.twice, x instanceof Later, scopes.up(), scopes.level(), new Base(2).level);
say(scopes.bump(), scopes.bump(), scopes.only(), scopes.kind(), scopes.steps.map(f => f()).join(), scopes.turns.map(f => f()).join(), scopes.whiles.join(), scopes.labelled);
say(JSON.stringify(errors), tries);
try { require_missing(); say('no error'); } catch (e) { say(e.message); }
say(tries, JSON.stringify(require_missing()), tries);
say(shared.size, shared.names, shared.add('b'), JSON.stringify(shared.add('c')), shared.add('d'), shared.add('e', n => n + n), shared.names, shared.cache.size);
say(JSON.stringify([ m1, m2, m3 ]), m1.add(1).parts.length);
say(Object.keys(table).join(), index, token.regex[table.MAIN].exec('v12.34').join(), '1.2 3.4'.replace(token.regex[table.MAING], '<$2.$1>'), token.regex[table.CARET].test('^'));
say(log.length, log.join('|'));

const want = [
  '{"first":1,"time":3,"second":3,"abc":[4,15,6],"count":6} 6 14 7 true',
  '2 9 true 6:one 12 true one! one! one!',
  'inner1 2 inner1 3 1,only case one 2,4,6 0,1,2 2,1 3',
  '{"a":2,"caught":"risky 1","finally":1,"after":"after","missing":"missing module 1"} 1',
  'no error',
  '1 {"partly":true} 1',
  '4 a,b,c,d b1 {"n":"c","at":1} 3 ee a,b,c,d,e 5',
  '[{"name":"one","id":4,"parts":[]},{"name":"three","id":6,"parts":["x"]},{"name":"five!","id":6,"parts":["y","z"]}] 1',
  'NUM,WORD,ANY,DOT,DASH,PLUS,GT,LT,EQ,TILDE,CARET,MAIN,MAING 13 12.34,12,34 <2.1> <4.3> true',
  '17 id 4|id 6|id 6|token NUM 0 1|token WORD 1 1|token ANY 2 1|token DOT 3 1|token DASH 4 1|token PLUS 5 1|token GT 6 1|token LT 7 1|token EQ 8 1|token TILDE 9 1|token CARET 10 1|token MAIN 11 1|token MAING 12 1|finally 1'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
