// other prototypes through functions of the language that set __proto__
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const run = process.argv.length > 0, key = process.argv.length > 90 ? 'x' : '__proto__';
const p = { b: 1 };
const a = {}; Reflect.set(run ? a : {}, key, p);
say('Reflect.set, unknown name', Object.getPrototypeOf(a) === p, a.b);
const b = {}; (run ? b : {})[key] = p;
say('o[k] = v', Object.getPrototypeOf(b) === p, b.b);
const set = Object.getOwnPropertyDescriptor(Object.prototype, '__proto__').set;
const d = {}; set.call(run ? d : {}, p);
say('setter', Object.getPrototypeOf(d) === p, d.b);
const e = {}; Reflect.set({}, '__proto__', p, run ? e : {});
say('receiver', Object.getPrototypeOf(e) === p, e.b);
const f = {}; Reflect.apply(Reflect.set, null, [ run ? f : {}, '__proto__', p ]);
say('apply', Object.getPrototypeOf(f) === p, f.b);
const g = { t: 1 }; (g.t ? g : a).__proto__ = p;
say('plain', Object.getPrototypeOf(g) === p, g.b);
const h = {}; const { set: put } = Reflect; put(run ? h : {}, '__proto__', null);
say('null', Object.getPrototypeOf(h) === null, 'toString' in h);
const all = Object.getOwnPropertyDescriptors(Object.prototype), i = {}; all['__proto__'].set.call(run ? i : {}, p);
say('all descriptors', Object.getPrototypeOf(i) === p, i.b);
const j = {}; Object.prototype.__lookupSetter__('__proto__').call(run ? j : {}, p);
say('looked up', Object.getPrototypeOf(j) === p, j.b);
const move = [ Object.setPrototypeOf, Reflect.set ][run ? 0 : 1], k = {}; move(run ? k : {}, p);
say('one of them', Object.getPrototypeOf(k) === p, k.b);
class Box { constructor(o) { this.o = o; } proto() { return Object.getPrototypeOf(this.o); } }
const l = { z: 1 }, box = new Box(l), was = box.proto() === Object.prototype;
globalThis.keep = { put: Object.setPrototypeOf };
globalThis[run ? 'keep' : 'other'].put(l, p);
say('through globals', was, box.proto() === p, l.b);

const want = [
  'Reflect.set, unknown name true 1',
  'o[k] = v true 1',
  'setter true 1',
  'receiver true 1',
  'apply true 1',
  'plain true 1',
  'null true false',
  'all descriptors true 1',
  'looked up true 1',
  'one of them true 1',
  'through globals true true 1'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
