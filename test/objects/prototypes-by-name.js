// writing __proto__ under a name only known at run time moves an object, and everything asked about its prototype afterwards says so
const bad = [];
const check = (what, got, want) => { if (got !== want) bad.push(`${what}: got ${got}, want ${want}`); };
const names = JSON.parse('["first","__proto__","last"]');
const given = JSON.parse('{"first":1,"__proto__":{"inherited":3},"last":2}');
const plain = Object.prototype;
const about = o => [ Object.keys(o).join(), String(o.inherited), Object.getPrototypeOf(o) === plain, o instanceof Object, plain.isPrototypeOf(o) ].join(' ');

// one object in one place
{
  const parent = { inherited: 1 }, o = {};
  for (const k of names) o[k] = parent;
  check('a literal', [ Object.keys(o).join(), Object.getPrototypeOf(o) === parent, o.inherited, parent.isPrototypeOf(o), Object.getPrototypeOf(o) === plain ].join(' '), 'first,last true 1 true false');
}

// all ways to copy, by writing or by defining
check('JSON.parse', about(given), 'first,__proto__,last undefined true true true');
check('assign', about(Object.assign({}, given)), 'first,last 3 false true true');
check('spread', about({ ...given }), 'first,__proto__,last undefined true true true');
{ const { first, ...rest } = given; check('rest', about(rest), '__proto__,last undefined true true true'); }
check('fromEntries', about(Object.fromEntries(Object.entries(given))), 'first,__proto__,last undefined true true true');
{ const o = {}; for (const [ k, v ] of Object.entries(given)) o[k] = v; check('a loop over entries', about(o), 'first,last 3 false true true'); }
{ const o = {}; for (const k in given) o[k] = given[k]; check('for in', about(o), 'first,last 3 false true true'); }
{ const o = {}; Object.keys(given).forEach(k => { o[k] = given[k]; }); check('forEach', about(o), 'first,last 3 false true true'); }
check('reduce', about(Object.keys(given).reduce((r, k) => { r[k] = given[k]; return r; }, {})), 'first,last 3 false true true');
{ const o = {}; for (const k of names) Object.defineProperty(o, k, { value: given[k], enumerable: true }); check('defineProperty', about(o), 'first,__proto__,last undefined true true true'); }
{ const o = {}; for (const k of names) o[k] = 5; check('a number', about(o), 'first,last undefined true true true'); }
{ const o = {}; for (const k of names) o[k] = null; check('null', `${Object.keys(o)} ${Object.getPrototypeOf(o)} ${o instanceof Object}`, 'first,last null false'); }

// instances
class A { constructor(from) { for (const k in from) this[k] = from[k]; } what() { return 'A'; } }
class B { what() { return 'B'; } }
class C { constructor(from) { Object.assign(this, from); } }
{
  const a = new A(JSON.parse('{"x":1,"y":2}'));
  check('an instance', [ Object.keys(a).join(), a.what(), a instanceof A, Object.getPrototypeOf(a) === A.prototype ].join(' '), 'x,y A true true');
  const b = new A(given);
  check('an instance with another prototype', [ Object.keys(b).join(), b.inherited, typeof b.what, b instanceof A, Object.getPrototypeOf(b) === A.prototype ].join(' '), 'first,last 3 undefined false false');
  const c = new A({ x: 5, [names[1]]: B.prototype });
  check('an instance of another class', [ Object.keys(c).join(), c.what(), c instanceof A, c instanceof B, Object.getPrototypeOf(c) === B.prototype ].join(' '), 'x B false true true');
  const d = new C(given);
  check('an instance by assign', [ Object.keys(d).join(), d.inherited, d instanceof C, d.constructor === C ].join(' '), 'first,last 3 false false');
  const e = new C({ x: 1 });
  check('an instance by assign that stays', [ e.x, e instanceof C, e.constructor === C, Object.getPrototypeOf(e) === C.prototype ].join(' '), '1 true true true');
}

if (bad.length) throw new Error(bad.join('\n'));
console.log('ok');
