// spread, rest, Object.assign, keys, values, entries and getOwnPropertyNames of objects whose fields are known
'use strict';

const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`);
};
const throws = f => { try { f(); return 'nothing'; } catch (e) { return e.name; } };
const runs = process.argv.length, yes = runs > 0, no = runs < 0; // only known at runtime
const show = o => Object.keys(o).map(k => k + ':' + String(o[k])).join(' ');
const seen = [];
globalThis.see = o => { seen.push(o); return o; };

const person = i => ({ id: i, name: 'n' + i, age: i * 7 % 50, ok: i % 2 === 0, none: null, score: i / 4 });
class Point { constructor(x, y) { this.x = x; this.y = y; } sum() { return this.x + this.y; } get twice() { return this.sum() * 2; } }

{
  const p = person(runs + 1), n = runs + 1;
  check('keys', Object.keys(p).join(), 'id,name,age,ok,none,score');
  check('names', Object.getOwnPropertyNames(p).join(), 'id,name,age,ok,none,score');
  check('values', Object.values(p).join(), [ n, 'n' + n, n * 7 % 50, n % 2 === 0, '', n / 4 ].join());
  check('entries', Object.entries(p).map(([ k, v ]) => k + '=' + v).join(), `id=${n},name=n${n},age=${n * 7 % 50},ok=${n % 2 === 0},none=null,score=${n / 4}`);
  let text = '';
  for (const [ k, v ] of Object.entries(p)) text += k + typeof v + ' ';
  check('entries in a loop', text, 'idnumber namestring agenumber okboolean noneobject scorenumber ');
  const list = Object.keys(p);
  list.push('more');
  list[0] = 'first';
  check('lists are new', list.join() + Object.keys(p).join(), 'first,name,age,ok,none,score,moreid,name,age,ok,none,score');
  const pairs = Object.entries(p);
  pairs[0][1] = 'changed';
  pairs[1].length = 1;
  check('pairs are new', `${pairs[0]} ${pairs[1]} ${p.id}`, `id,changed name ${n}`);
  check('sum', Object.values({ a: n, b: 2, c: 0.5 }).reduce((x, y) => x + y, 0), n + 2.5);
  check('through call', `${Object.values.call(null, { a: n, b: 'b' + n })} ${Object.entries.call(null, { a: n, b: 'b' + n })} ${show(Object.assign.call(null, {}, { a: n, b: 'b' + n }))}`, `${n},b${n} a,${n},b,b${n} a:${n} b:b${n}`);
  check('empty', `${Object.keys({}).length}${Object.values({}).length}${Object.entries({}).length}${JSON.stringify({ ...{} })}`, '000{}');
}
{
  // order
  const p = { b: runs, 2: 'two', a: 1, 1: 'one' };
  check('numbers first', Object.keys(p).join() + Object.values(p).join(), `1,2,b,aone,two,${runs},1`);
  check('order after a spread', show({ z: 0, ...p, b: 5, c: 6 }), '1:one 2:two z:0 b:5 a:1 c:6');
  check('order of two', show({ ...{ x: runs, y: 1 }, ...{ y: 2, w: 3, x: 4 } }), 'x:4 y:2 w:3');
  const { a, ...rest } = p;
  check('order of the rest', show(rest) + a, `1:one 2:two b:${runs}1`);
  const q = Object.assign({ y: 0 }, { x: runs }, { y: 5, v: 1 });
  check('order after assign', show(q), `y:5 x:${runs} v:1`);
  const pick = yes ? { c: 1, d: runs } : { d: 1, c: runs };
  check('order known at runtime', show({ ...pick }) + Object.keys(pick), `c:1 d:${runs}c,d`);
}
{
  // several classes
  const shapes = [ { kind: 'circle', r: runs }, { kind: 'square', side: 2 }, new Point(runs, 4) ];
  let text = '';
  for (const s of shapes) {
    text += Object.keys(s) + '|' + Object.values(s) + '|' + show({ tag: 1, ...s }) + '|';
    const { kind, ...others } = s;
    text += kind + show(others) + ';';
  }
  check('each class', text, `kind,r|circle,${runs}|tag:1 kind:circle r:${runs}|circler:${runs};kind,side|square,2|tag:1 kind:square side:2|squareside:2;x,y|${runs},4|tag:1 x:${runs} y:4|undefinedx:${runs} y:4;`);
  const merged = shapes.map(s => ({ ...s, n: 1 }));
  check('a field only some have', merged.map(s => `${s.r}${'r' in s}${Object.hasOwn(s, 'side')}`).join(), `${runs}truefalse,undefinedfalsetrue,undefinedfalsefalse`);
  check('no methods', `${merged[2].sum} ${typeof { ...new Point(1, 2) }.twice}`, 'undefined undefined');
}
{
  // getters run once each and in order, setters of the target too
  let log = '';
  const make = n => ({ a: n, get b() { log += 'b'; return this.a + 1; }, c: 'c', get d() { log += 'd'; this.c = 'later'; return n; }, e: 5 });
  check('getters', show({ ...make(runs) }) + log, `a:${runs} b:${runs + 1} c:c d:${runs} e:5bd`);
  log = '';
  check('getters in values', Object.values(make(runs)).join() + log, `${runs},${runs + 1},c,${runs},5bd`);
  log = '';
  check('getters in entries', Object.entries(make(1)).join() + log, 'a,1,b,2,c,c,d,1,e,5bd');
  log = '';
  const { a, ...rest } = make(2);
  check('getters in a rest', show(rest) + log + a, 'b:3 c:c d:2 e:5bd2');
  log = '';
  let unused = { ...make(1), z: 1 };
  { const { a, ...rest } = make(1); unused = null; }
  check('getters of copies nobody reads', log, 'bdbd');
  log = '';
  check('no getter for names', Object.keys(make(1)).join() + log, 'a,b,c,d,e');
  const early = { get x() { this.y = 'changed'; return runs; }, y: 'first' };
  check('changed by a getter', show({ ...early }), `x:${runs} y:changed`);
  class Target { constructor() { this.got = ''; } set size(v) { this.got += 'size' + v; } get size() { return -1; } }
  const t = new Target();
  check('setters', Object.assign(t, { size: runs, other: 2 }, { size: 9 }) === t && t.got + ' ' + t.other + t.size, `size${runs}size9 2-1`);
  check('spread defines', { ...{ size: runs } }.size, runs);
  const over = { get v() { return 'getter'; }, ...{ v: runs } };
  check('in place of a getter', over.v, runs);
  over.v = 2;
  check('and can be written', over.v, 2);
  check('only a getter', throws(() => Object.assign({ get v() { return 1; } }, { v: runs })), 'TypeError');
}
{
  // null, undefined and other values
  const maybe = yes ? null : { q: 1 }, none = yes ? undefined : person(1), num = runs, flag = no;
  check('nothing to copy', show({ a: runs, ...maybe, ...none, ...num, ...flag }), `a:${runs}`);
  check('text', show({ ...'hi' }), '0:h 1:i');
  check('nothing to assign', show(Object.assign({ a: runs }, maybe, none, num, flag)), `a:${runs}`);
  check('keys of nothing', throws(() => Object.keys(maybe)) + throws(() => Object.values(none)) + throws(() => Object.entries(maybe)) + throws(() => Object.getOwnPropertyNames(none)), 'TypeErrorTypeErrorTypeErrorTypeError');
  check('assign to nothing', throws(() => Object.assign(maybe, { a: runs })), 'TypeError');
  check('rest of nothing', throws(() => { const { a, ...rest } = maybe; return rest; }) + throws(() => { const { ...rest } = none; return rest; }), 'TypeErrorTypeError');
  const some = no ? null : { q: runs };
  check('something after all', show({ ...some }) + Object.keys(some), `q:${runs}q`);
}
{
  // fields that are there only sometimes
  const options = i => { const o = { a: i }; if (i % 2) o.b = i * 2; return o; };
  let text = '';
  for (let i = 0; i < 4; i++) { const o = options(i + runs - runs), c = { b: 'default', ...o }, { a, ...rest } = o; text += `${Object.keys(o)} ${c.b} ${'b' in { ...o }} ${show(rest)}${a};`; }
  check('sometimes', text, 'a default false 0;a,b 2 true b:21;a default false 2;a,b 6 true b:63;');
  const { b, ...left } = options(1);
  check('taken out', `${b} ${'b' in left} ${left.b}`, '2 false undefined');
  const gone = { a: runs, b: 2, c: 3 };
  delete gone.b;
  check('deleted', show({ ...gone }) + Object.keys(gone).length, `a:${runs} c:32`);
}
{
  // rest
  const f = ({ id, name, ...rest }) => rest, r = f(person(runs));
  check('rest', show(r), `age:${runs * 7 % 50} ok:${runs % 2 === 0} none:null score:${runs / 4}`);
  r.more = 1;
  r.age = 'x';
  check('added to it', show(r), `age:x ok:${runs % 2 === 0} none:null score:${runs / 4} more:1`);
  const key = yes ? 'id' : 'name', { [key]: id, ...others } = person(3);
  check('a name made at runtime', id + show(others), '3name:n3 age:21 ok:false none:null score:0.75');
  let o = { a: runs, b: 2, c: 3 }, text = '';
  for (let i = 0; i < 3; i++) { const { a, ...rest } = o; text += a + show(rest) + ';'; o = rest; }
  check('again and again', text, `${runs}b:2 c:3;undefinedb:2 c:3;undefinedb:2 c:3;`);
  let stack = { n: 0 };
  for (let i = 1; i < 4; i++) { const { n, ...rest } = stack; stack = { n: n + i, ['k' + i]: i, ...rest }; }
  check('names made at runtime', show(stack), 'n:6 k3:3 k2:2 k1:1');
  const { ...all } = new Point(runs, 1);
  check('all of it', `${show(all)} ${all instanceof Point} ${all.sum}`, `x:${runs} y:1 false undefined`);
  const nested = ({ p: { x, ...inner }, ...outer }) => x + show(inner) + show(outer);
  check('nested', nested({ p: { x: runs, y: 2, z: 3 }, q: 4 }), `${runs}y:2 z:3q:4`);
}
{
  // Object.assign
  class Options { constructor(given) { this.size = 1; this.name = 'none'; Object.assign(this, given); } }
  const o = new Options({ name: 'n' + runs, color: 'red' });
  check('assigned to this', `${show(o)} ${o instanceof Options} ${new Options({}).color}`, `size:1 name:n${runs} color:red true undefined`);
  class Late { constructor(given) { Object.assign(this, given); this.last = this.first + 1; } }
  check('before other fields', show(new Late({ first: runs, second: 2 })), `first:${runs} second:2 last:${runs + 1}`);
  const base = { a: 1, b: { deep: runs } }, copy = Object.assign({}, base, { a: 2 });
  check('a copy', `${copy.a} ${base.a} ${copy.b === base.b}`, '2 1 true');
  const target = { a: runs };
  check('gives the target', Object.assign(target, { b: 2 }) === target && target.b, 2);
  check('frozen', throws(() => Object.assign(Object.freeze({ a: runs }), { a: 2 })) + throws(() => Object.assign(Object.freeze({ a: runs }), { b: 2 })), 'TypeErrorTypeError');
  const f = () => runs;
  check('to a function', Object.assign(f, { title: 'f', count: runs })() + f.title + f.count, `${runs}f${runs}`);
  const list = [ runs, 2 ];
  check('to an array', Object.assign(list, { 1: 'x', 3: 'y' }).length + list.join(), `4${runs},x,,y`);
  check('from an array', show(Object.assign({}, [ runs, 'b' ])), `0:${runs} 1:b`);
  check('to itself', show(Object.assign(target, target)), `a:${runs} b:2`);
  check('one argument', Object.assign(target) === target && throws(() => Object.assign()), 'TypeError');
}
{
  // symbols and names that mean something
  const sign = Symbol('sign'), o = { a: runs, [sign]: 's' };
  check('symbols are copied', `${{ ...o }[sign]} ${Object.assign({}, o)[sign]} ${Object.keys({ ...o })}`, 's s a');
  const { a, ...rest } = o;
  check('symbols are left', rest[sign] + a, 's' + runs);
  const p = { ['__proto__']: runs, b: 1 }, q = { ...p };
  check('own __proto__', `${Object.keys(q)} ${Object.getPrototypeOf(q) === Object.prototype}`, '__proto__,b true');
  check('assigned __proto__', Object.getPrototypeOf(Object.assign({}, { ['__proto__']: null, b: runs })), null);
  const hidden = Object.defineProperty({ a: runs, b: 2 }, 'b', { enumerable: false });
  check('hidden', `${show({ ...hidden })} ${Object.keys(hidden)} ${Object.getOwnPropertyNames(hidden)}`, `a:${runs} a a,b`);
  check('functions', `${Object.keys(function f(a, b) {})} ${Object.getOwnPropertyNames((a, b) => a).join()}`, ' length,name');
}
{
  // copies stay what they are when code nothing is known about gets them
  const p = person(4), c = { ...p, tag: 'c' }, { id, ...r } = p, l = Object.values(p), e = Object.entries(p), a = Object.assign({}, p, { z: 1 });
  for (const x of [ c, r, l, e, a ]) see(x);
  seen[0].name = 'other'; seen[1].age = -1; seen[2][0] = 'v'; seen[3][0][1] = 'w'; seen[4].id = 'z';
  check('seen', `${c.name} ${r.age} ${l[0]} ${e[0]} ${a.id} ${show(p)}`, 'other -1 v id,w z id:4 name:n4 age:28 ok:true none:null score:1');
  const unknown = see(JSON.parse('{ "x": 1, "name": "json" }'));
  check('known and unknown', show({ ...p, ...unknown, y: 2 }) + show({ ...unknown, ...p }), 'id:4 name:json age:28 ok:true none:null score:1 x:1 y:2x:1 name:n4 id:4 age:28 ok:true none:null score:1');
  const { x, ...others } = unknown;
  check('rest of unknown', x + show(others), '1name:json');
  const either = yes ? p : unknown;
  check('one or the other', show({ ...either }) + Object.keys(either).length + Object.values(either).length, 'id:4 name:n4 age:28 ok:true none:null score:166');
}
{
  // the sign of zero
  const o = { a: runs, z: -0 }, { a, ...rest } = o;
  check('minus zero', [ rest, { ...o }, Object.assign({}, o), { z: Object.values(o)[1] }, { z: Object.entries(o)[1][1] } ].map(x => 1 / x.z).join(), '-Infinity,-Infinity,-Infinity,-Infinity,-Infinity');
  const left = (({ a, ...rest }) => rest)({ a: runs, z: -0 }), one = { a: runs, z: -0 }, two = { a: runs, z: -0 }, list = Object.values({ a: runs, z: -0 }), pairs = Object.entries({ a: runs, z: -0 });
  check('minus zero in what others see', [ see(left), see({ ...one }), see(Object.assign({}, two)), { z: see(list)[1] }, { z: see(pairs)[1][1] } ].map(x => 1 / x.z).join(), '-Infinity,-Infinity,-Infinity,-Infinity,-Infinity');
}
{
  // many
  let sum = 0, last;
  for (let i = 0; i < 3000; i++) {
    const p = person(i), { id, name, ...rest } = { ...p, extra: 'e' + i };
    last = Object.assign({ made: i }, rest);
    sum += id + last.made + Object.keys(last).length + Object.entries(rest).length;
    if (i % 500 === 0) seen.push(last);
  }
  check('many', `${sum} ${show(last)} ${seen.at(-1).extra}`, `${2999 * 3000 + 3000 * 11} made:2999 age:${2999 * 7 % 50} ok:false none:null score:${2999 / 4} extra:e2999 e2500`);
}
console.log('ok');
