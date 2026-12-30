// what is put on the global object at runtime is found however it is asked for
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class P { constructor(x) { this.x = x; this.y = 'y' + x; } sum() { return this.x + 1; } }
const late = process.argv.length > 0;
if (late) globalThis.pt = new P(3);
for (const k of ['p' + 't', 'zz']) { const v = globalThis[k]; say(k, v && v.x, v && v.sum()); }
for (const k in globalThis) if (k.length === 2) say(k, globalThis[k].x);
say(Object.values(globalThis).filter(v => v && v.y)[0].sum(), Object.entries(globalThis).filter(v => v[0] === 'pt').map(v => v[1].y));
say(Object.getOwnPropertyDescriptor(globalThis, 'pt').value.sum(), Object.assign({}, globalThis).pt.y, { ...globalThis }.pt.sum());
say(Reflect.get(globalThis, 'p' + 't').x, Reflect.ownKeys(globalThis).includes('pt'), Object.hasOwn(globalThis, 'pt'));

Object.defineProperty(globalThis, 'qq', { value: new P(5), writable: true, configurable: true, enumerable: false });
const read = (o, k) => o[k];
say(read(globalThis, 'qq').x, read(globalThis, 'q' + 'q').sum(), read({ qq: 4 }, 'qq'), qq.y);
globalThis.qq = { x: 'other', sum() { return this.x + '!'; } };
say(read(globalThis, 'qq').x, read(globalThis, 'q' + 'q').sum(), qq.sum());
delete globalThis.qq;
say(typeof qq, 'qq' in globalThis);

// under its own name, and what the language asks of any object
const root = typeof global === 'object' && global.Object === Object && global;
root.lib = { P, make: x => new P(x) };
say(lib.make(2).sum(), root.lib.P === P, globalThis['l' + 'ib'].make(3).y);
if (late) globalThis.toString = function () { return 'mine ' + this.pt.x; };
if (late) globalThis.valueOf = () => new P(6).x;
say(String(globalThis), globalThis * 2, `${global}`);
if (late) globalThis.then = f => f(new P(8));
say((await globalThis).sum());
delete globalThis.then;

// the global object where nobody can follow it
const held = JSON.parse('[1, 2]');
held.push(globalThis);
const g = held[late ? 2 : 0];
say(g.pt.x, g.pt.sum(), g['p' + 't'].y);
g.pt.x = 'changed';
say(globalThis.pt.x, pt.sum());
globalThis.rr = new P(9);
say(g.rr.sum(), g['r' + 'r'].y);
process.kept = pt;
say(process.kept === globalThis.pt, globalThis.process.kept.y);

const want = [
  'pt 3 4',
  'zz undefined undefined',
  'pt 3',
  '4 ["y3"]',
  '4 y3 4',
  '3 true true',
  '5 6 4 y5',
  'other other! other!',
  'undefined false',
  '3 true y3',
  'mine 3 12 mine 3',
  '9',
  '3 4 y3',
  'changed changed1',
  '10 y9',
  'true y3'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
