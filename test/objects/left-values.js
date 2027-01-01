// strict modules: order of property names, getters, frozen things, destructuring, spread, and values that change later
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); };
const now = () => process.argv.length > 0 ? 1 : 2, seen = [];
const o1 = {}; o1.a = 1; o1.b = now(); o1.c = 3; o1.a = 4; o1.d = o1.b + o1.c;
const o2 = { x: 1, y: now(), ...{ z: 3, x: 5 }, get w() { return this.y + 1; } };
const o3 = Object.assign({}, o1, { e: now() }, o2);
const { a, b: { length = 'none' } = 'text', ...others } = o1;
const [ p, , q = now(), ...r ] = [ 1, 2, undefined, 4, 5 ];
let total = 0; for (const v of Object.values(o1)) total += v;
total += now();
const f1 = Object.freeze({ n: now(), list: [ now(), 2 ] }), f2 = Object.freeze([ 1, 2, 3 ]);
const sealed = Object.seal({ s: now() });
function Counter() { this.n = now(); Counter.made = (Counter.made ?? 0) + 1; }
Counter.prototype.up = function () { return ++this.n; };
Counter.prototype.kind = 'counter';
const c1 = new Counter(), c2 = new Counter(); c1.up();
Counter.prototype.down = function () { return --this.n; };
const registry = new Map([ [ 'now', now ], [ 'c1', c1 ] ]); registry.set('late', now() + 1); registry.delete('now'); registry.set('now', 5);
const set = new Set([ 1, now(), 2 ]); set.add(3);
let counter = 0; const id = () => ++counter;
const ids = [ id(), id(), now() + id(), id() ];
let late = now(); const readLate = () => late; late++; const was = readLate(); late = 10;
var hoisted = typeof usedBefore, hoistedVar = laterVar; var laterVar = now(); function usedBefore() { return laterVar; }
let tdz; try { tdz = notYet; } catch (e) { tdz = e.name; } let notYet = now();
const chain = o1?.b?.toFixed?.(1) ?? 'nothing', none = o1.zz?.y.z;
const tagged = ((s, ...v) => s.raw.join('|') + v.join())`a${now()}b\n${2}c`;
const arr = []; arr[3] = now(); arr.push('end'); arr.length = 6; delete arr[4];
class A { static #count = now(); static next() { return ++A.#count; } #p = now(); get p() { return this.#p; } set p(v) { this.#p = v * 2; } static { seen.push('static ' + A.#count); } [`k${now()}`]() { return 'computed'; } }
const inst = new A(); inst.p = 4; A.next();
const sym = Symbol('s'); const withSym = { [sym]: now(), plain: 1 }; withSym[Symbol.toPrimitive] = () => 'prim';
const gen = (function* () { let i = now(); while (i < 4) yield i++; })(); const firstOfGen = gen.next().value;
const nested = { deep: { deeper: { v: now() } }, list: [ { v: 1 }, { v: now() } ] }; nested.deep.deeper.w = 2; nested.list[1].w = 3; nested.list[0].v++;
const text = 'a-b-c'.split('-').map((x, i) => x + i * now()).join('+');
const big = { ...nested, own: nested.deep === nested['de' + 'ep'] };
export let exported = now(); export const setExported = v => { exported = v; }; setExported(exported + 5);
delete o1.c; o1.c = 'back';
say(JSON.stringify([ o1, o2, o3, a, length, others, p, q, r, total ]), Object.keys(o1).join());
say(JSON.stringify([ f1, f2, sealed ]), Object.isFrozen(f1), Object.isFrozen(f2), Object.isSealed(sealed), Object.isFrozen(sealed));
try { f1.n = 5; say('no error'); } catch (e) { say(e.name); }
try { f2.push(4); say('no error'); } catch (e) { say(e.name); }
try { sealed.t = 5; say('no error'); } catch (e) { say(e.name); }
sealed.s = 9; say(sealed.s, f1.list.push(3), f1.list.length);
say(Counter.made, c1.n, c2.n, c1.down(), c2.up(), c1.kind, Object.keys(c1).join(), JSON.stringify(c1), Object.keys(Counter.prototype).join());
say([ ...registry.keys() ].join(), registry.get('late'), registry.get('now'), registry.get('c1') === c1, [ ...set ].join(), ids.join(), counter, id());
say(late, readLate(), was, hoisted, hoistedVar, usedBefore(), tdz, notYet, chain, none, tagged);
say(JSON.stringify(arr), arr.length, 4 in arr, 5 in arr, inst.p, A.next(), inst.k1(), seen.join(), withSym[sym], `${withSym}`, Object.getOwnPropertySymbols(withSym).length);
say(firstOfGen, [ ...gen ].join(), JSON.stringify(nested), text, big.own, big.deep === nested.deep, exported);

const want = [
  '[{"a":4,"b":1,"d":4,"c":"back"},{"x":5,"y":1,"z":3,"w":2},{"a":4,"b":1,"c":3,"d":4,"e":1,"x":5,"y":1,"z":3,"w":2},4,"none",{"c":3,"d":4},1,1,[4,5],13] a,b,d,c',
  '[{"n":1,"list":[1,2]},[1,2,3],{"s":1}] true true true false',
  'TypeError',
  'TypeError',
  'TypeError',
  '9 3 3',
  '2 2 1 1 2 counter n {"n":1} up,kind,down',
  'c1,late,now 2 5 true 1,2,3 1,2,4,4 4 5',
  "10 10 2 function undefined 1 ReferenceError 1 1.0 undefined a|b\\n|c1,2",
  '[null,null,null,1,null,null] 6 false false 8 3 computed static 1 1 prim 2',
  '1 2,3 {"deep":{"deeper":{"v":1,"w":2}},"list":[{"v":2},{"v":1,"w":3}]} a0+b1+c2 true true 6'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
