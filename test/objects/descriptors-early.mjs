const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); };
const s = Symbol('s'), a = { x: 1, get y() { return this.x + 1; }, set z(v) { this.x = v; }, [s]: 4 };
Object.defineProperty(a, 'h', { value: 9 });
const d = Object.getOwnPropertyDescriptors(a);
say(Object.keys(d).join(), JSON.stringify(d), typeof d.y.get, typeof d.z.set, d.z.get, d[s].value, Object.getOwnPropertySymbols(d).length);
const b = Object.defineProperties({}, d), c = Object.create(Object.getPrototypeOf(a), Object.getOwnPropertyDescriptors(a));
b.z = 10; c.z = 20; say(b.y, c.y, b.h, c.h, Object.keys(b).join(), b[s], c[s]);
function merge(...defs) { const all = {}; for (const def of defs) Object.assign(all, Object.getOwnPropertyDescriptors(def)); return Object.defineProperties({}, all); }
const m = merge({ type: 'object', shape: { a: 1 } }, { checks: [ 1, 2 ] }, { type: 'array', get lazy() { const v = [ this.type ]; Object.defineProperty(this, 'lazy', { value: v }); return v; } });
say(JSON.stringify(m), m.lazy === m.lazy, m.checks.length, Object.keys(m).join());
class Schema { constructor(def) { this.def = def; } check(...c) { return new this.constructor(merge(this.def, { checks: [ ...(this.def.checks ?? []), ...c ] })); } }
const one = new Schema({ type: 'string' }), two = one.check('min').check('max', 'email'); say(two.def.type, two.def.checks.join(), one.def.checks);
let n = 0; for (let i = 0; i < 3 + process.argv.length * 0; i++) { const t = two.check('c' + i); n += t.def.checks.length; } say(n, JSON.stringify(two));
const can = (() => { try { const F = Function; new F(''); return true; } catch (e) { return e instanceof SyntaxError ? 'no' : e; } })(); say(can === true || can === 'no');

const want = [
  'x,y,z,h {"x":{"value":1,"writable":true,"enumerable":true,"configurable":true},"y":{"enumerable":true,"configurable":true},"z":{"enumerable":true,"configurable":true},"h":{"value":9,"writable":false,"enumerable":false,"configurable":false}} function function undefined 4 1',
  '11 21 9 9 x,y,z 4 4',
  '{"type":"array","shape":{"a":1},"checks":[1,2],"lazy":["array"]} true 2 type,shape,checks,lazy',
  'string min,max,email undefined',
  '12 {"def":{"type":"string","checks":["min","max","email"]}}',
  'true'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
