// what Object.create makes when its prototypes change later, go through general code or are of many kinds
const said = [], log = (...x) => said.push(x.map(String).join(' ')), n = process.argv.length;
class Point { constructor(x, y) { this.x = x; this.y = y; } sum() { return this.x + this.y; } get twice() { return this.sum() * 2; } }

{
  const q = new Point(n, 3), o = Object.create(q);
  const k = [ 'x', 'y', 'z', 'sum' ][process.argv.length - 2 + (n > 99)];
  q[k] = 50;
  log('by any name', o.x, o.y, o.sum(), o[k], k in o, Object.hasOwn(o, k), Object.hasOwn(q, k));
}
{
  class A { constructor(v) { this.v = v; } }
  const q = new A(n), o = Object.create(q);
  Object.setPrototypeOf(q, { late: 'yes' });
  log('new prototype above', o.v, o.late, o instanceof A);
}
{
  class A { constructor(v) { this.v = v; } }
  const q = new A(n), r = new A(n + 1), o = Object.create(q);
  o.w = 1;
  Object.setPrototypeOf(o, r);
  log('another prototype', o.v, o.w, Object.getPrototypeOf(o) === r);
}
{
  const q = { a: n, b: { c: 1 } }, o = Object.create(q);
  o.b.c = 7;
  log('shared inside', q.b.c, Object.keys(o).length);
  Object.defineProperty(q, 'a', { get() { return this === o ? 'heir' : 'self'; } });
  log('defined later', o.a, q.a);
}
{
  const q = { a: n }, o = Object.create(q);
  Object.defineProperty(o, 'a', { value: 'own', enumerable: false });
  log('defined on the heir', o.a, q.a, Object.keys(o).length);
}
{
  const q = { a: n, z: 0 }, list = [ Object.create(q), { a: 'own' }, Object.create(q) ];
  list[0].a = 1.5;
  log('mixed list', list.map(x => x.a).join(), list.filter(x => Object.hasOwn(x, 'a')).length);
  list.sort((x, y) => (x.a > y.a) - (x.a < y.a));
  log(typeof list[0].a, JSON.stringify(list));
}
{
  const q = { a: n, inner: { deep: [ 1, 2 ] } }, o = Object.create(q);
  o.own = { t: 1 };
  const s = structuredClone(o), t = { ...o }, u = Object.assign({}, o);
  log('copies', JSON.stringify(s), JSON.stringify(t), JSON.stringify(u), s.a, t.a);
  const { own, ...rest } = o, { a, inner } = o;
  log('taken apart', own.t, Object.keys(rest).length, a, inner.deep.length);
}
{
  const q = { count: 0, add() { this.count++; return this; } }, o = Object.create(q);
  o.add().add().add();
  log('count', o.count, q.count, JSON.stringify(o));
  o.count = o.count + 1; o.count += n;
  log('count', o.count, q.count);
  const p = Object.create(q);
  p.count++;
  log('count', p.count, q.count, p.hasOwnProperty('count'), Object.create(q).hasOwnProperty('count'));
}
{
  const q = { a: n }, o = Object.create(q);
  o.a = undefined;
  log('undefined is own', o.a, 'a' in o, Object.hasOwn(o, 'a'), Object.keys(o).join());
  delete o.a;
  log('gone', o.a, Object.hasOwn(o, 'a'));
}
{
  const s = Symbol('s'), q = { [s]: n, a: 1 }, o = Object.create(q);
  log('symbol', o[s], s in o, Object.getOwnPropertySymbols(o).length);
  o[s] = 9;
  log('symbol', o[s], q[s], Object.getOwnPropertySymbols(o).length);
}
{
  const q = Object.create(Object.create(null)), o = Object.create({});
  q.a = n; o.a = n;
  log('without Object.prototype', q.a, q.toString, typeof o.toString, 'hasOwnProperty' in q, 'hasOwnProperty' in o);
}
{
  const make = (p, k) => { const o = Object.create(p); if (k) o.late = k; return o; };
  const q = { late: 'inherited' }, l = [ 0, 1, 0, 2 ].map(k => make(q, k));
  log('sometimes', l.map(o => o.late).join(), l.map(o => Object.keys(o).length).join(), l.map(o => Object.hasOwn(o, 'late')).join());
}
{
  const p = Object.create, q = { a: n };
  log('taken', p(q).a, [ q, { a: 1 } ].map(x => p(x)).map(x => x.a).join(), Reflect.apply(Object.create, null, [ q ]).a, Object.create.call(null, q).a, Object.create.apply(null, [ q ]).a, Object.create.bind(null, q)().a);
  try { [ q ].map(Object.create.bind(Object, q)); } catch (e) { log(e.constructor.name); }
}
{
  const q = new Point(1, n), o = Object.create(q, undefined);
  log('undefined given', o.x, o.twice);
  const w = n > 99 ? { z: { value: 1 } } : undefined;
  log('maybe', Object.create(q, w).y);
  const p = [ q ][n - 2];
  try { log(Object.create(p).x); } catch (e) { log(e.constructor.name); }
  try { log(Object.create([ q ][0]).x); } catch (e) { log(e.constructor.name); }
  try { log(Object.create(n > 99 ? q : undefined).x); } catch (e) { log(e.constructor.name); }
  try { log(Object.create(n > 99 ? q : 'text').x); } catch (e) { log(e.constructor.name); }
}
{
  // more kinds than are kept apart
  const pick = k => [ { a: k, b: 'a' + k }, { a: k, b: 'b' + k }, { a: k, b: 'c' + k }, { a: k, b: 'd' + k }, { a: k, b: 'e' + k }, { a: k, b: 'f' + k }, { a: k, b: 'g' + k }, { a: k, b: 'h' + k }, { a: k, b: 'i' + k }, { a: k, b: 'j' + k }, { a: k, b: 'k' + k }, { a: k, b: 'l' + k }, { a: k, b: 'm' + k }, { a: k, b: 'n' + k }, { a: k, b: 'o' + k }, { a: k, b: 'p' + k }, { a: k, b: 'q' + k }, { a: k, b: 'r' + k }, { a: k, b: 's' + k }, { a: k, b: 't' + k }, { a: k, b: 'u' + k }, { a: k, b: 'v' + k }, { a: k, b: 'w' + k }, { a: k, b: 'x' + k }, { a: k, b: 'y' + k }, { a: k, b: 'z' + k } ];
  const protos = [], heirs = [];
  let s = '';
  for (let i = 0; i < 2; i++) for (const p of pick(i + n)) { const o = Object.create(p); o.x = i; s += o.a + o.b + o.x + ' '; heirs.push(o); protos.push(p); }
  log('many kinds', s);
  for (const p of protos) p.a = 'late' + p.b;
  log('changed', heirs.map(o => o.a + o.x).join());
}
const proto = { a: 's' + 3, b: [ 1, 2 ], c: 1.5, d() { return 'inherited'; }, e: null, f: 'é' + 'ü' };
const make = (p, k) => { const o = Object.create(p); if (k & 1) o.a = k; if (k & 2) o.b = k; if (k & 4) o.c = k; if (k & 8) o.d = () => 'own'; if (k & 16) o.e = k; if (k & 32) o.f = k; return o; };
for (const k of [ 0, 1, 2, 4, 8, 16, 32, 63 ]) { const o = make(proto, k * (n > 1)); log(o.a, o.b, o.c, o.d(), o.e, o.f); }
{
  // sinks make the functions general
  const list = [], p = { m() { return 1 + n; }, k: 'k' }, q = i => { const o = Object.create(p); if (i % 2) o.m = () => 2; return o; };
  list.push(p.m, 5, 'x'); list.sort();
  log(q(1).m(), q(2).m(), list.length);
}
{
  const at = k => 'abz'[k % 3], p = { a: 2, b: n / 4 }, o = Object.create(p), q = Object.create(o);
  o.z = 'own';
  log('names', o[at(n)], o[at(n + 1)], o[at(n + 2)], q[at(n)], q[at(n + 1)], q[at(n + 2)]);
  const keys = 'a,b,z,toString,__proto__,c'.concat(process.argv[5] ?? '').split(',');
  for (const k of keys) log(k, typeof o[k], k in o, k in q, typeof q[k], Object.hasOwn(q, k));
  p.b = 'changed';
  for (const k of keys.slice(0, 3)) log(k, o[k], q[k]);
}
{
  const F = v => { class A { constructor(x) { this.x = x; } who() { return v; } } A.prototype.shared = v; return A; };
  const A = F('one' + n), B = F('two' + n), keys = 'x,who,shared,constructor'.concat(process.argv[5] ?? '').split(',');
  for (const o of [ new A(1), new B(2) ]) for (const k of keys) log(k, typeof o[k], k in o, k === 'shared' ? o[k] : '');
}

const want = [
  'by any name 50 3 53 50 true false true',
  'new prototype above 2 yes false',
  'another prototype 3 1 true',
  'shared inside 7 0',
  'defined later heir self',
  'defined on the heir own 2 0',
  'mixed list 1.5,own,2 2',
  'number [{"a":1.5},{"a":"own"},{}]',
  'copies {"own":{"t":1}} {"own":{"t":1}} {"own":{"t":1}} undefined undefined',
  'taken apart 1 0 2 2',
  'count 3 0 {"count":3}',
  'count 6 0',
  'count 1 0 true false',
  'undefined is own undefined true true a',
  'gone 2 false',
  'symbol 2 true 0',
  'symbol 9 2 1',
  'without Object.prototype 2 undefined function false true',
  'sometimes inherited,1,inherited,2 0,1,0,1 false,true,false,true',
  'taken 2 2,1 2 2 2 2',
  'TypeError',
  'undefined given 1 6',
  'maybe 2',
  '1',
  '1',
  'TypeError',
  'TypeError',
  'many kinds 2a20 2b20 2c20 2d20 2e20 2f20 2g20 2h20 2i20 2j20 2k20 2l20 2m20 2n20 2o20 2p20 2q20 2r20 2s20 2t20 2u20 2v20 2w20 2x20 2y20 2z20 3a31 3b31 3c31 3d31 3e31 3f31 3g31 3h31 3i31 3j31 3k31 3l31 3m31 3n31 3o31 3p31 3q31 3r31 3s31 3t31 3u31 3v31 3w31 3x31 3y31 3z31 ',
  'changed latea20,lateb20,latec20,lated20,latee20,latef20,lateg20,lateh20,latei20,latej20,latek20,latel20,latem20,laten20,lateo20,latep20,lateq20,later20,lates20,latet20,lateu20,latev20,latew20,latex20,latey20,latez20,latea31,lateb31,latec31,lated31,latee31,latef31,lateg31,lateh31,latei31,latej31,latek31,latel31,latem31,laten31,lateo31,latep31,lateq31,later31,lates31,latet31,lateu31,latev31,latew31,latex31,latey31,latez31',
  's3 1,2 1.5 inherited null éü',
  '1 1,2 1.5 inherited null éü',
  's3 2 1.5 inherited null éü',
  's3 1,2 4 inherited null éü',
  's3 1,2 1.5 own null éü',
  's3 1,2 1.5 inherited 16 éü',
  's3 1,2 1.5 inherited null 32',
  '63 63 63 own 63 63',
  '2 3 3',
  'names own 2 0.5 own 2 0.5',
  'a number true true number false',
  'b number true true number false',
  'z string true true string false',
  'toString function true true function false',
  '__proto__ object true true object false',
  'c undefined false false undefined false',
  'a 2 2',
  'b changed changed',
  'z own own',
  'x number true ',
  'who function true ',
  'shared string true one2',
  'constructor function true ',
  'x number true ',
  'who function true ',
  'shared string true two2',
  'constructor function true '
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
