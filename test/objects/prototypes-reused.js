// prototypes die and new ones take their place in memory: a write that was cached for the old one must still find the setters and read-only properties of the new one
const check = (name, actual, expected) => {
  if (actual !== expected) throw new Error(`${name}: got ${actual}, expected ${expected}`);
};

let set = 0;
const onSet = { set b(v) { set = v; } };
const prototypes = [
  () => ({}),
  () => ({ set b(v) { set = v; } }),
  () => Object.create(onSet),
  () => Object.defineProperty({}, 'b', { value: 0 }),
  () => Object.create(Object.freeze({ b: 0 })),
  () => Object.create({})
];

function Group(v) { this.a = v; this.b = v; this.c = v; }
const writes = {
  'one by one': (o, v) => { o.a = v; o.b = v; o.c = v; },
  'as a group': (o, v) => { Group.call(o, v); },
  'by name': (o, v) => { for (const key of [ 'a', 'b', 'c' ]) o[key] = v; },
  'copied': (o, v) => { try { Object.assign(o, { a: v, b: v }); } catch (e) { if (!(e instanceof TypeError)) throw e; } o.c = v; }
};
const names = Object.keys(writes);

const live = [];
for (let i = 1; i < 120000; i++) {
  const kind = (i >> 2) % prototypes.length, name = names[i & 3], what = `${name}, prototype ${kind}, round ${i}`;
  const proto = prototypes[kind](), o = Object.create(proto);
  set = 0;
  writes[name](o, i);
  check(what + ', keys', Object.keys(o).join(), kind === 0 || kind === 5 ? 'a,b,c' : 'a,c');
  check(what + ', setter', set, kind === 1 || kind === 2 ? i : 0);
  // some stay, so that not all addresses are free again
  if (i % 7 === 0) live[i % 50] = o;
}

// the same with constructors whose prototype is replaced
function Made(v) { this.a = v; this.b = v; }
class Sub extends Made { constructor(v) { super(v); this.c = v; this.d = v; } }
for (let i = 1; i < 40000; i++) {
  const setter = i % 3 === 0;
  Made.prototype = setter ? { set b(v) { set = v; } } : { other: i };
  Object.setPrototypeOf(Sub.prototype, i % 5 === 0 ? { set d(v) { set = -v; } } : { more: i });
  set = 0;
  check('constructor', Object.keys(new Made(i)).join() + set, setter ? 'a' + i : 'a,b0');
  set = 0;
  check('subclass', Object.keys(new Sub(i)).join() + set, i % 5 === 0 ? 'a,b,c' + -i : 'a,b,c,d0');
}
