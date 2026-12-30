// spreads, Object.assign, values and entries of functions, arrays and objects with getters
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const keys = JSON.parse('["late","list","0"]');
const show = x => x === undefined ? 'undefined' : typeof x === 'object' ? JSON.stringify(x) : typeof x === 'function' ? 'f ' + x.name : typeof x + ' ' + String(x);
const all = o => Object.keys(o).map(k => k + '=' + show(o[k])).join(' ');
let log = [];
const src = { a: 1, get b() { log.push('b'); return { of: this.a }; }, set c(v) { log.push('c ' + v); }, set b(v) {}, [Symbol.for('s')]: 'sym' };
const one = { ...src }; say(all(one), one[Symbol.for('s')], log.join()); one.b = 5; one.c = 6; say(all(one), log.join());
one.b = { of: 'mine' }; say(one.b.of, src.b.of);
// functions with properties
const fn = (a, b) => a + b; fn.plugins = [ 'x' ]; fn.version = '1.2'; fn.list = { n: 1 };
const two = { ...fn }; say(all(two), two.name, two.length, two.prototype); two.list.n = 'shared'; say(fn.list.n);
class S { static x = 5; static m() {} static get g() { return this.x; } y = 1; } say(all({ ...S }), all(Object.assign({}, S)));
// arrays and texts
const arr = [ 1, { d: 2 } ]; arr.more = 'extra'; const three = { z: 0, ...arr }; say(all(three), three[1] === arr[1], three.length);
say(all({ ...'hi' }), all({ ...null, ...undefined, ...5, ...true }));
// Object.assign into setters, getters, arrays and functions
const target = { got: [], set a(v) { this.got.push(v); }, get a() { return this.got.length; } };
Object.assign(target, { a: 'first' }, { a: { deep: 1 } }, [ 'zero' ]); target.got[1].deep = 2; say(all(target), show(target.got));
const more = {}; more[keys[0]] = { l: 1 }; Object.assign(target, more); target.late.l = 'changed'; say(more.late.l);
const byName = {}; byName[JSON.parse('"a"')] = 'by name'; Object.assign(target, byName); say(show(target.got));
const f2 = Object.assign(function named() {}, src, { own: 3 }); say(all(f2), f2.b.of);
const l2 = Object.assign([ 1, 2, 3 ], [ 'x' ], { 2: 'two' }); say(show(l2), l2.length);
// values and entries
log = []; say(Object.values(src).map(show).join(), Object.entries(src).map(e => e[0] + show(e[1])).join(), log.join());
say(Object.values(fn).map(show).join(), Object.entries(S).join(), Object.values(arr).map(show).join(), Object.values('ab').join(), Object.entries(5).length);
const vals = Object.values({ p: new Date(0), get q() { return arr; } }); vals[1].push('pushed'); say(arr.length, vals[0].getTime());
// added later
src.d = 'new'; fn.w = 'new'; Object.defineProperty(src, keys[1], { get() { return [ this.d ]; }, enumerable: true, configurable: true });
say(all({ ...src }), all({ ...fn })); say(Object.values({ ...src, a: 0 }).map(show).join());
Object.defineProperty(src, 'a', { enumerable: false }); say(all({ ...src }), Object.values(src).length);
// order and overriding
say(all({ b: 'first', ...src, b: 'last' }), all({ get b() { return 'getter'; }, ...{ b: 'data' } }), all({ ...{ b: 'data' }, get b() { return 'getter'; } }));
const bad = { get no() { throw new RangeError('no'); } }; for (const f of [ () => ({ ...bad }), () => Object.assign({}, bad), () => Object.values(bad) ]) try { f(); } catch (e) { say(e.name, e.message); }

const want = [
  'a=number 1 b={"of":1} c=undefined sym b',
  'a=number 1 b=number 5 c=number 6 b',
  'mine 1',
  'plugins=["x"] version=string 1.2 list={"n":1} undefined undefined undefined',
  'shared',
  'x=number 5 x=number 5',
  '0=number 1 1={"d":2} z=number 0 more=string extra true undefined',
  '0=string h 1=string i ',
  '0=string zero got=["first",{"deep":2}] a=number 2 ["first",{"deep":2}]',
  'changed',
  '["first",{"deep":2},"by name"]',
  'a=number 1 b={"of":1} c=undefined own=number 3 1',
  '["x",2,"two"] 3',
  'number 1,{"of":1},undefined anumber 1,b{"of":1},cundefined b,b',
  '["x"],string 1.2,{"n":"shared"} x,5 number 1,{"d":2},string extra a,b 0',
  '3 0',
  'a=number 1 b={"of":1} c=undefined d=string new list=["new"] plugins=["x"] version=string 1.2 list={"n":"shared"} w=string new',
  'number 0,{"of":1},undefined,string new,["new"]',
  'b={"of":1} c=undefined d=string new list=["new"] 4',
  'b=string last c=undefined d=string new list=["new"] b=string data b=string getter',
  'RangeError no',
  'RangeError no',
  'RangeError no'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
