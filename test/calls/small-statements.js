const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); };
var log = [];
var debug = typeof process === 'object' && process.env && process.env.NODE_DEBUGX && /\bsemver\b/i.test(process.env.NODE_DEBUGX) ? function() { log.push([].slice.call(arguments)); } : function(a, b) { if (process.argv.length > 50) log.push(a, b); };
var re = [], src = [], t = {}, R = 0, reps = [ [ '\\s', 1 ], [ '\\d', 256 ], [ '[a-z]', 250 ] ];
var safer = function(value) { for (const [ token, max ] of reps) value = value.split(token + '*').join(token + '{0,' + max + '}').split(token + '+').join(token + '{1,' + max + '}'); return value; };
var token = function(name, value, g) { const safe = safer(value), index = R++; debug(name, index, value); t[name] = index; src[index] = value; re[index] = new RegExp(safe, g ? 'g' : undefined); };
token('NUM', '0|[1-9]\\d*'); token('ID', '\\d*[a-z]+'); token('MAIN', `(${src[t.NUM]})\\.(${src[t.NUM]})`); token('PRE', `(?:-(${src[t.ID]})*)`, true); token('FULL', `^v?${src[t.MAIN]}${src[t.PRE]}?$`);
say(Object.keys(t).join(), src.length, R, re[t.FULL].source, re[t.PRE].flags, re[t.FULL].exec('v1.20-abc').slice(0, 4).join('|'));
// a statement left inside a function that does not make anything
var started = 0, names = [];
function start(name, n) { started++; names.push(name); process.stdout.write(''); if (n > 1) names.push(name + n); return started; }
var first = start('a', 1), second = start('b', 2);
say(first, second, names.join());
function Counter() { this.n = 0; } Counter.prototype.up = function(by) { this.n += by; debug('up', by); return this; };
var c = new Counter().up(2).up(3); say(c.n, log.length);
// what it writes is seen by what comes after
var state = { a: 1 }; function poke(k, v) { note(k); state[k] = v; return state.a; }
var seen = []; function note(k) { seen.push(k + process.argv.length * 0); }
var x1 = poke('a', 5), x2 = poke('b', 6); say(x1, x2, seen.join(), JSON.stringify(state));
let order = ''; function step(x) { order += x; order += typeof process.pid === 'number' ? '!' : '?'; order += x; } step('1'); step('2'); say(order);
function thrower(x) { null.foo; } try { thrower(1); } catch (e) { say(e instanceof TypeError); }
function Names() {} Names.a = 1; class K { static z = 1; static q() {} } say(Object.getOwnPropertyNames(Names).join(), Object.getOwnPropertyNames(K).join(), Object.getOwnPropertyNames(() => {}).join());
var arr = [ 1, 2 ]; Object.defineProperty(arr, '__id', { value: 7 }); say(arr.__id, Object.keys(arr).join(), arr.length, JSON.stringify(arr)); arr.push(3); say(arr.join(), arr.__id);
var g = [ { p: 1 } ]; Object.defineProperty(g[0], '__id', { value: 8 }); g[0].q = 2; say(g[0].__id, Object.keys(g[0]).join(), JSON.stringify(g));

const want = [
  "NUM,ID,MAIN,PRE,FULL 5 5 ^v?(0|[1-9]\\d{0,256})\\.(0|[1-9]\\d{0,256})(?:-(\\d{0,256}[a-z]{1,250})*)?$ g v1.20-abc|1|20|abc",
  '1 2 a,b,b2',
  '5 0',
  '5 5 a0,b0 {"a":5,"b":6}',
  '1!12!2',
  'true',
  'length,name,prototype,a length,name,prototype,q,z length,name',
  '7 0,1 2 [1,2]',
  '1,2,3 7',
  '8 p,q [{"p":1,"q":2}]'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
