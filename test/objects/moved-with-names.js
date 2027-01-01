// a prototype set later has setters, getters and names for keys only known at runtime
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const key = s => JSON.parse(JSON.stringify([ s ]))[0];
const show = (...l) => say(l.join(' '));
const make = () => Object.create(Object.prototype);
const test = (how, o, base) => {
  Object.defineProperty(base, 'later', { set(v) { this.seen = v; }, get() { return 'got ' + this.seen; }, enumerable: true, configurable: true });
  o[key('later')] = 'one';
  show(how, o.seen, o[key('later')], Object.keys(o).join(), key('later') in o, Object.hasOwn(o, key('later')));
  const l = [];
  for (const k in o) l.push(k);
  show(how, l.join());
  const c = {};
  for (const k in o) c[k] = o[k];
  show(how, Object.keys(c).join(), c.later, c.seen);
};
{ const base = {}, o = Object.setPrototypeOf(make(), base); test('setPrototypeOf', o, base); }
{ const base = {}, o = make(); o.__proto__ = base; test('__proto__', o, base); }
{ const base = {}, middle = make(), o = Object.create(middle); Object.setPrototypeOf(middle, base); test('further up', o, base); }
{ const base = {}, middle = {}, o = { own: 1 }; Object.setPrototypeOf(o, middle); Object.setPrototypeOf(middle, base); test('both', o, base); }
{
  const base = {}, o = { a: 1 }, list = [ 3, 4, 5 ];
  Object.setPrototypeOf(o, base);
  base[7] = 'seven';
  for (const n of list) base[n] = n * 2;
  show(o[list.length], o[7], o[key('4')], o[list[0]], o[8]);
}
{
  const up = { from: 1 }, o = { a: 1 };
  Object.setPrototypeOf(o, up);
  up[key('late')] = 2;
  const out = {};
  for (const k in o) out[k] = o[k] * 2;
  show(Object.keys(out).join(), out.late, out.from, out.a, o[key('late')], key('late') in o);
}
{
  const s = Symbol('s'), up = { [s]: 'by symbol' }, o = {};
  Object.setPrototypeOf(o, up);
  const l = [ s, Symbol.iterator ];
  show(o[l[0]], o[l[1]], l[0] in o);
}

const want = [
  'setPrototypeOf one got one seen true false',
  'setPrototypeOf seen,later',
  'setPrototypeOf seen,later got one one',
  '__proto__ one got one seen true false',
  '__proto__ seen,later',
  '__proto__ seen,later got one one',
  'further up one got one seen true false',
  'further up seen,later',
  'further up seen,later got one one',
  'both one got one own,seen true false',
  'both own,seen,later',
  'both own,seen,later got one one',
  '6 seven 8 6 ',
  'a,from,late 4 2 2 2 true',
  'by symbol  true'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
