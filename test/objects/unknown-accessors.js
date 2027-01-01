// properties defined with getters and setters nothing is known about
const n = process.argv.length; // 2, only known when it runs
let failed = 0;
const check = (name, got, want) => {
  if (got === want) return;
  failed++;
  console.log(`${name}: got ${got}, expected ${want}`);
};
const unknown = JSON.parse('{}'); // nothing is known about what is read from it
unknown.get = function () { return this.x + 5; };
unknown.set = function (v) { this.x = v * 2; };
const both = () => ({ get: unknown.get, set: unknown.set, enumerable: true });

const one = { x: 1 };
Object.defineProperty(one, 'p', { get: unknown.get, set: unknown.set, enumerable: true });
check('get', one.p, 6);
one.p = 10;
check('set', one.x, 20);
check('get after', one.p, 25);
check('as text', JSON.stringify(one), '{"x":20,"p":25}');

const names = { x: 2 };
for (const k of [ 'p', 'q', 'r' ].slice(n - 1)) Object.defineProperty(names, k, { get: unknown.get, set: unknown.set, enumerable: true });
check('names made at runtime', `${names.p} ${names.q} ${names.r}`, 'undefined 7 7');
names.q = 3;
check('set by such a name', names.x, 6);
check('its keys', Object.keys(names).join(), 'x,q,r');

const many = { x: 3 };
Object.defineProperties(many, { p: { get: unknown.get, set: unknown.set }, q: { get: unknown.get } });
many.p = 4;
check('many', `${many.x} ${many.p} ${many.q}`, '8 13 13');

const old = { x: 4 };
old.__defineGetter__('p', unknown.get);
old.__defineSetter__('p', unknown.set);
old.p = 5;
check('the old way', `${old.x} ${old.p}`, '10 15');

const passed = { x: 5 };
Object.defineProperty(passed, 'p', both());
passed.p = 6;
check('a description from elsewhere', `${passed.x} ${passed.p}`, '12 17');

const from = { x: 6, y: 7 }, to = {};
function read(k) { return this[k]; }
for (const k of Object.getOwnPropertyNames(from)) Object.defineProperty(to, k, { get: read.bind(from, k), enumerable: true });
from.y = 8;
check('bound getters', `${to.x} ${to.y}`, '6 8');

class K { x = 7; }
Object.defineProperty(K.prototype, 'p', { get: unknown.get, set: unknown.set });
const k = new K();
check('of a class', k.p, 12);
k.p = 4;
check('set of a class', `${k.x} ${k.p}`, '8 13');

if (failed) throw new Error(`${failed} failed`);
console.log('ok');
