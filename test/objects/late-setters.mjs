// what is on a prototype decides about the first write to each object, whenever it got there
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const n = globalThis.process?.argv.length > 90 ? 2 : 1;
class F1 { constructor() { this.v = 5 * n; } set v(x) { this.got = x; } }
class F2 extends F1 { v = n; }
for (let i = 0; i < 3; i++) { const o = new F2(); o.v = i; say(`${o.v} ${o.got} ${Object.keys(o).join()}`); }
class G1 { constructor() { this.v = 5 * n; } }
class G2 extends G1 { get v() { return 'getter'; } set v(x) { this.got = x; } }
for (let i = 0; i < 3; i++) { const o = i % 2 ? new G1() : new G2(); say(`${o.v} ${o.got}`); }
const lit = i => { const o = { a: i }; o.b = i; return o; };
for (let i = 0; i < 3; i++) {
  if (i === n) Object.defineProperty(Object.prototype, 'b', { set(v) { this.c = v; }, configurable: true });
  say(JSON.stringify(lit(i)));
  delete Object.prototype.b;
}
const make = kind => {
  class P { constructor(v) { this.x = v; } }
  class Q extends P { constructor(v) { super(v); this.q = v; } }
  const a = new Q(1), p = kind === 'base' ? P.prototype : Q.prototype;
  if (kind === 'fixed') Object.defineProperty(p, 'x', { value: 7, writable: false });
  else if (kind === 'parent') Object.setPrototypeOf(P.prototype, { set x(v) { this.w = v; } });
  else Object.defineProperty(p, 'x', { set(v) { this.w = v; }, get() { return -this.w; } });
  let b = null, e = '';
  try { b = new Q(2); } catch (x) { e = x.name; }
  return `${a.x} ${a.w} ${b?.x} ${b?.w} ${b?.q} ${e}`;
};
for (const k of [ 'base', 'own', 'parent', 'fixed' ]) say(`${k}: ${make(k)}`);
const get = o => o.z;
const mk = i => { const o = { a: i }, r = get(o); Object.defineProperty(o, 'z', { value: i * 2 }); return `${r} ${get(o)}`; };
for (let i = 0; i < 3; i++) say(mk(i));
const read = o => o.w;
const mk2 = i => { const o = { a: i }, r = read(o); Object.defineProperty(o, 'w', { get() { return this.a * 3; } }); return `${r} ${read(o)}`; };
for (let i = 0; i < 3; i++) say(mk2(i));
const mk3 = i => {
  class P { constructor(v) { this.a = v; } }
  const o = new P(i), r = o.k;
  Object.defineProperty(P.prototype, 'k', { get() { return this.a * 3; }, configurable: true });
  const s = o.k;
  delete P.prototype.k;
  return `${r} ${s} ${o.k}`;
};
for (let i = 0; i < 3; i++) say(mk3(i));
const mk4 = i => {
  class P { constructor(v) { this.a = v; } }
  Object.setPrototypeOf(P.prototype, { m: 'above' });
  const o = new P(i), r = o.m;
  Object.defineProperty(P.prototype, 'm', { get() { return this.a; }, set(v) { this.a = v + 1; }, configurable: true });
  const s = o.m; o.m = 9;
  const t = o.m;
  delete P.prototype.m; o.m = i;
  return `${r} ${s} ${t} ${o.m} ${o.a}`;
};
for (let i = 0; i < 3; i++) say(mk4(i));

const want = [
  '0 5 got,v',
  '1 5 got,v',
  '2 5 got,v',
  'getter 5',
  '5 undefined',
  'getter 5',
  '{"a":0,"b":0}',
  '{"a":1,"c":1}',
  '{"a":2,"b":2}',
  'base: 1 undefined -2 2 2 ',
  'own: 1 undefined -2 2 2 ',
  'parent: 1 undefined undefined 2 2 ',
  'fixed: 1 undefined undefined undefined undefined TypeError',
  'undefined 0',
  'undefined 2',
  'undefined 4',
  'undefined 0',
  'undefined 3',
  'undefined 6',
  'undefined 0 undefined',
  'undefined 3 undefined',
  'undefined 6 undefined',
  'above 0 10 0 10',
  'above 1 10 1 10',
  'above 2 10 2 10'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
