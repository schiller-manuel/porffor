// statements that list objects of the language don't see what is only added to those afterwards
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const keys = o => { say(JSON.stringify(Object.keys(o))); };
Reflect.a = 1; keys(Reflect); Reflect.b = 1; keys(Reflect);
Array.a = 1; keys(Array); Array.b = 1; keys(Array);
const text = o => { say(JSON.stringify(o)); };
Math.a = 1; text(Math); Math.b = 1; text(Math);
const copy = o => { say(JSON.stringify({ ...o })); }, rest = ({ a, ...r }) => { say(JSON.stringify(r)); }, each = o => { const l = []; for (const k in o) l.push(k); say(l.join()); };
Reflect.c = 1; copy(Reflect); Reflect.d = 1; copy(Reflect);
Math.c = 1; rest(Math); Math.d = 1; rest(Math);
JSON.a = 1; each(JSON); JSON.b = 1; each(JSON);
const show = (o, k) => { const d = Object.getOwnPropertyDescriptor(o, k); say(d?.value, typeof d?.get, d?.configurable, d?.enumerable); };
Object.defineProperty(Reflect, 'has', { value: 1 }); show(Reflect, 'has'); Object.defineProperty(Reflect, 'has', { get: () => 2 }); show(Reflect, 'has');
Array.prototype.a = 1; show(Array.prototype, 'a'); Array.prototype.a = 2; show(Array.prototype, 'a'); delete Array.prototype.a; show(Array.prototype, 'a');
globalThis.zz = 1; show(globalThis, 'zz'); globalThis.zz = 2; show(globalThis, 'zz');
say(JSON.stringify(Object.keys(Reflect))); Reflect.e = 1; say(JSON.stringify(Object.keys(Reflect)));
say(JSON.stringify(Math)); Math.e = 1; say(JSON.stringify(Math));
const few = [ 1, 2 ], many = (...a) => a.length; say(many(...few), [ ...few, 3 ].join()); Reflect.f = 1; keys(Reflect);

const want = [
  '["a"]',
  '["a","b"]',
  '["a"]',
  '["a","b"]',
  '{"a":1}',
  '{"a":1,"b":1}',
  '{"a":1,"b":1,"c":1}',
  '{"a":1,"b":1,"c":1,"d":1}',
  '{"b":1,"c":1}',
  '{"b":1,"c":1,"d":1}',
  'a',
  'a,b',
  '1 undefined true false',
  'undefined function true false',
  '1 undefined true true',
  '2 undefined true true',
  'undefined undefined undefined undefined',
  '1 undefined true true',
  '2 undefined true true',
  '["a","b","c","d"]',
  '["a","b","c","d","e"]',
  '{"a":1,"b":1,"c":1,"d":1}',
  '{"a":1,"b":1,"c":1,"d":1,"e":1}',
  '2 1,2,3',
  '["a","b","c","d","e","f"]'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
