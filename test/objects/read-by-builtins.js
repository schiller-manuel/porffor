// built-ins read symbols and names of what they are given and remember where those were. in between they appear, change and go on objects,
// their classes, the classes' functions and the language's prototypes. a look at each object of the chain says what has to be found
let seed = 7, failed = 0, calls = 0, called = '';
const random = n => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x3c6ef372 | 0; return (seed >>> 8) % n; };
const pick = list => list[random(list.length)];

const look = (x, key) => {
  for (let o = Object(x); o; o = Object.getPrototypeOf(o)) {
    const d = Object.getOwnPropertyDescriptor(o, key);
    if (d) return 'value' in d ? d.value : d.get ? d.get.call(x) : undefined;
  }
};
const tried = f => { try { return String(f()); } catch (e) { return e instanceof TypeError ? 'TypeError' : 'another error'; } };
const isObject = x => Object(x) === x;

class Base {}
class Point extends Base { constructor() { super(); this.x = 1; } }
class List extends Array {}
class Deep extends List {}
class Other extends Array {}
const two = function (a, b) { return a; };
const crowded = {}, cut = { a: 1, b: 2, c: 3 };
for (let i = 0; i < 80; i++) crowded['key' + i] = i;
delete cut.a;

const kinds = [
  [ 'Object', [ { x: 1 }, new Point(), Object.create(null), Object.create(Object.create({ y: 1 })), Object.create(two), Object.create(Point), crowded, cut, Object.create(crowded) ] ],
  [ 'Array', [ [ 1, 2, 3 ], Object.freeze([ 1, 2 ]), Object.assign([ 1 ], { index: 0 }), List.from([ 1, 2, 3 ]), Deep.of(1, 2), Object.freeze(Deep.of(1)) ] ],
  [ 'Function', [ two, a => a, Base, Point, List, Deep, class extends Point {} ] ],
  [ 'AsyncFunction', [ async () => {} ] ],
  [ 'Date', [ new Date(0) ] ], [ 'RegExp', [ /x/g ] ], [ 'Error', [ new RangeError('e') ] ],
  [ 'Map', [ new Map([ [ 1, 2 ] ]) ] ], [ 'Set', [ new Set([ 1 ]) ] ], [ 'Uint8Array', [ new Uint8Array(2) ] ],
  [ 'String', [ 'text', 'täxt\u4e00', Object('of') ] ], [ 'Number', [ 5, -0.5, Object(1) ] ], [ 'Boolean', [ true, Object(false) ] ]
];
for (let i = 0; i < 24; i++) kinds[0][1].push(JSON.parse(`{"a${i}":1,"b${i % 5}":2}`));
const all = [], kindOf = new Map();
for (const [ kind, list ] of kinds) for (const x of list) { all.push(x); kindOf.set(x, kind); }
const arrays = kinds[1][1], functions = kinds[2][1];
// what these are called comes from their prototypes
const tagged = [ 'AsyncFunction', 'Map', 'Set', 'Uint8Array' ];
const calledOf = x => { const kind = kindOf.get(x); return kind === 'AsyncFunction' ? 'Function' : tagged.includes(kind) ? 'Object' : kind; };

const made = (x, n) => {
  let C = look(x, 'constructor');
  if (isObject(C)) { C = look(C, Symbol.species); if (C === null) C = undefined; }
  if (C === undefined) return Array.prototype;
  if (typeof C !== 'function') throw new TypeError();
  return Object.getPrototypeOf(new C(n));
};
const spreads = x => {
  const spread = isObject(x) ? look(x, Symbol.isConcatSpreadable) : false;
  return spread === undefined ? Array.isArray(x) : !!spread;
};
const primitive = (x, hint) => {
  if (!isObject(x)) return x;
  const to = look(x, Symbol.toPrimitive);
  if (to != null) {
    const r = to.call(x, hint);
    if (isObject(r)) throw new TypeError();
    return r;
  }
  for (let i = 0; i < 2; i++) {
    const f = x[(hint === 'string') === (i === 0) ? 'toString' : 'valueOf'];
    const r = typeof f === 'function' ? f.call(x) : x;
    if (!isObject(r)) return r;
  }
  throw new TypeError();
};
const nameOf = p => p === Array.prototype ? 'Array' : p === List.prototype ? 'List' : p === Deep.prototype ? 'Deep' : p === Other.prototype ? 'Other' : 'another';
const say = text => () => { called += text; return text; };

const ops = [
  // key, values, whom to ask, what the built-in gives, what it has to be, whose chain has the key
  [ Symbol.toStringTag, [ 'One', 'Two', 'zwölf', '\u4e00', 5, undefined ], all,
    x => Object.prototype.toString.call(x),
    x => { const tag = look(x, Symbol.toStringTag); return `[object ${typeof tag === 'string' ? tag : calledOf(x)}]`; } ],
  [ Symbol.isConcatSpreadable, [ true, false, 0, 'yes', undefined ], all,
    x => { const r = [].concat(x); return `${r.length} ${r.length === 1 && r[0] === x}`; },
    x => {
      const none = [], n = isObject(made(none, 0)) && (spreads(none) ? 0 : 1);
      return spreads(x) ? `${n + Math.max(0, Math.trunc(x.length) || 0)} false` : `${n + 1} ${n === 0}`;
    } ],
  [ 'constructor', [ Array, List, Other, undefined, {}, { [Symbol.species]: null }, { [Symbol.species]: Other }, 1 ], arrays,
    x => nameOf(Object.getPrototypeOf(x.slice(0, 1))), x => nameOf(made(x, 1)) ],
  [ 'constructor', [ Array, Other, undefined ], arrays,
    x => nameOf(Object.getPrototypeOf(x.map(y => y))), x => nameOf(made(x, x.length)) ],
  [ Symbol.species, [ Array, Other, Deep, null, undefined, 1 ], arrays,
    x => nameOf(Object.getPrototypeOf(x.filter(y => y > 1))), x => nameOf(made(x, 0)), x => Object.getOwnPropertyDescriptor(Object.getPrototypeOf(x), 'constructor')?.value ],
  [ Symbol.toPrimitive, [ say('first'), say('second'), undefined, null, 5 ], all,
    x => `${x}`,
    x => String(primitive(x, 'string')) ],
  [ Symbol.hasInstance, [ () => true, () => 0, undefined, null, 5 ], functions,
    x => cut instanceof x,
    x => {
      const has = look(x, Symbol.hasInstance);
      if (has != null) return !!has.call(x, cut);
      if (!isObject(x.prototype)) throw new TypeError();
      return Object.prototype.isPrototypeOf.call(x.prototype, cut);
    } ],
  [ 'toISOString', [ say('now'), say('then'), undefined, 1 ], all,
    x => Date.prototype.toJSON.call(x, ''),
    x => { const n = primitive(Object(x), 'number'); return typeof n === 'number' && !Number.isFinite(n) ? null : look(x, 'toISOString').call(x); } ],
  [ Symbol.dispose, [ say('closed'), say('left'), undefined, null ], all,
    x => { const s = new DisposableStack(); s.use(x); s.dispose(); const r = called; called = ''; return r; },
    x => { if (!isObject(x)) throw new TypeError(); look(x, Symbol.dispose).call(x); const r = called; called = ''; return r; } ]
];

const changes = [];
const undo = at => {
  const [ o, key, was ] = changes[at];
  changes[at] = changes[changes.length - 1];
  changes.length--;
  if (key === 'above') Object.setPrototypeOf(o, was);
    else if (was) Object.defineProperty(o, key, was);
    else delete o[key];
};
const change = (o, key, value) => {
  if (!isObject(o) || changes.some(x => x[0] === o && x[1] === key)) return;
  const was = Object.getOwnPropertyDescriptor(o, key);
  const how = random(4), enumerable = random(2) === 0;
  const desc = how === 0 ? { get() { calls++; return value; }, configurable: true, enumerable } : how === 1 ? { set() {}, configurable: true, enumerable } : { value, configurable: true, enumerable, writable: random(2) === 0 };
  if (Reflect.defineProperty(o, key, desc)) changes.push([ o, key, was ]);
};
const chain = x => { const r = []; for (let o = isObject(x) ? x : Object.getPrototypeOf(x); o; o = Object.getPrototypeOf(o)) r.push(o); return r; };
const moves = [ [ Deep, [ List, Other, two, Function.prototype ] ], [ Point, [ Base, two, Function.prototype ] ], [ Point.prototype, [ Base.prototype, cut, {} ] ], [ Deep.prototype, [ List.prototype, Array.prototype, Other.prototype ] ] ];

const check = (op, x) => {
  for (let i = 0; i < 2; i++) {
    calls = 0; called = '';
    const got = tried(() => op[3](x)), reads = calls;
    calls = 0; called = '';
    const want = tried(() => op[4](x));
    if (got !== want || reads !== calls) {
      if (failed++ < 10) {
        let changed = '';
        for (const c of changes) changed += ` ${String(c[1])}`;
        console.log(`${String(op[0])} of ${kindOf.get(x)} ${all.indexOf(x)}: got ${got} with ${reads} reads, want ${want} with ${calls}. changed:${changed}`);
      }
    }
  }
};

for (let step = 0; step < 6000; step++) {
  const op = pick(ops), x = pick(op[2]);
  check(op, x);
  const what = random(5);
  if (what < 2) {
    const from = op[5] ? op[5](x) : x;
    if (from != null) change(pick(chain(from)), op[0], pick(op[1]));
  } else if (what === 2 && random(4) === 0) {
    const [ o, above ] = pick(moves);
    if (!changes.some(c => c[0] === o && c[1] === 'above')) {
      changes.push([ o, 'above', Object.getPrototypeOf(o) ]);
      Object.setPrototypeOf(o, pick(above));
    }
  }
  check(op, x);
  if (changes.length > 5 || random(6) === 0 && changes.length) undo(random(changes.length));
  check(op, pick(op[2]));
}
while (changes.length) undo(0);
for (const op of ops) for (const x of op[2]) check(op, x);
if (failed) { console.log(failed + ' differences'); process.exit(1); }
console.log('ok');
