// several properties a new object has already, from its class's fields or an earlier write, written one after the other
const run = process.argv.length < 5 ? 1 : 0;
const hidden = JSON.parse('{}');
let log = [];
const show = o => Reflect.ownKeys(o).map(key => {
  const d = Reflect.getOwnPropertyDescriptor(o, key);
  return String(key) + ('value' in d ? '=' + (d.value === o ? 'itself' : JSON.stringify(d.value) ?? String(d.value)) : ':accessor') + (d.writable === false ? '!' : '');
}).join(' ');
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + got + ', want ' + want);
};
const fails = f => {
  try { return show(f()); } catch (e) { return e.constructor.name; }
};

class Point { x; y; constructor(x, y) { this.x = x; this.y = y; } }
class Started { a = 1; b = 'b'; c = null; constructor(v) { this.a = v; this.b = [ v ]; this.c = -v; } sum() { return this.a + this.b[0] + this.c; } }
class Turned { a; b; c; constructor(v, w, x) { this.c = v; this.b = w; this.a = x; } }
class Apart { a; b; c; d; constructor(v, w) { this.a = v; this.c = w; this.b = v; this.d = 'd'; } }
class Partly { a; b; constructor(v) { this.a = v; this.b = v; this.c = v; this.d = v; this.a = 'a'; this.b = 'b'; this.c = 'c'; } }
class Below extends Point { z; w = 'w'; constructor(v, w) { super(v, w); this.z = v; this.w = w; this.x = 'x'; this.y = 'y'; } }
class Named { 'some key'; 5; ['com' + 'puted']; #own = 0; constructor(v) { this['some key'] = v; this[5] = v; this.computed = v; this.#own = v; } get own() { return this.#own; } }
class Ref { constructor(v) { this.dep = null; this.ref = true; this.shallow = false; this.raw = v; this.value = { v }; this.shallow = v === 1; this.ref = 'ref'; } }
function Branches(v) {
  if (v % 2) { this.a = v; this.b = 1; } else { this.b = 2; this.a = v; }
  this.a = -v; this.b = -1;
  if (v % 3) { this.c = v; this.d = v; }
  this.c = 'c'; this.d = 'd';
}
const literal = v => { const o = { e: 0 }; o.a = v; o.b = v; o.a = 'a'; o.b = o; return o; };
Object.assign(hidden, { Point, Started, Turned, Apart, Partly, Below, Named, Ref, Branches, literal });
for (let i = 0; i < 12 * run; i++) {
  check(show(new hidden.Point(i, 'y')), `x=${i} y="y"`, 'Point');
  const s = new hidden.Started(i);
  check(show(s), `a=${i} b=[${i}] c=${i ? -i : 0}`, 'Started');
  check(s.sum(), i, 'sum');
  check(Object.is(s.c, -i), true, 'zero');
  check(show(new hidden.Turned(i, i + 1, i + 2)), `a=${i + 2} b=${i + 1} c=${i}`, 'Turned');
  check(show(new hidden.Apart(i, i + 1)), `a=${i} b=${i} c=${i + 1} d="d"`, 'Apart');
  check(show(new hidden.Partly(i)), `a="a" b="b" c="c" d=${i}`, 'Partly');
  check(show(new hidden.Below(i, [ i ])), `x="x" y="y" z=${i} w=[${i}]`, 'Below');
  const named = new hidden.Named(i);
  check(show(named) + named.own, `5=${i} some key=${i} computed=${i}${i}`, 'Named');
  check(show(new hidden.Ref(i)), `dep=null ref="ref" shallow=${i === 1} raw=${i} value={"v":${i}}`, 'Ref');
  check(show(new hidden.Branches(i)), i % 2 ? `a=${-i} b=-1 c="c" d="d"` : `b=-1 a=${i ? -i : 0} c="c" d="d"`, 'Branches');
  check(show(hidden.literal(i)), 'e=0 a="a" b=itself', 'literal');
}

// objects a base class gives back: those that have the keys in another order, or not as plain data
hidden.Base = function Base() { return hidden.next; };
class After extends hidden.Base { constructor(v, a, b, c) { super(); this.a = v; this.b = v; this.c = v; hidden.between?.(this); this.a = a; this.b = b; this.c = c; } }
class Declares extends hidden.Base { a; b; c; constructor(v, a, b, c) { super(); hidden.between?.(this); this.a = a; this.b = b; this.c = c; } }
Object.assign(hidden, { After, Declares });
const first = [
  [ () => ({}), i => `a=${i + 1} b=${i + 2} c=${i + 3}` ],
  [ () => ({ c: 0, b: 0, a: 0 }), i => `c=${i + 3} b=${i + 2} a=${i + 1}` ],
  [ () => ({ z: 0, a: 0, b: 0, c: 0 }), i => `z=0 a=${i + 1} b=${i + 2} c=${i + 3}` ],
  [ () => ({ a: 0, z: 0, b: 0, c: 0 }), i => `a=${i + 1} z=0 b=${i + 2} c=${i + 3}` ],
  [ () => [ 7 ], i => `0=7 length=1 a=${i + 1} b=${i + 2} c=${i + 3}` ],
  [ () => new Proxy({}, {}), i => `a=${i + 1} b=${i + 2} c=${i + 3}` ],
  [ () => new Map(), i => `a=${i + 1} b=${i + 2} c=${i + 3}` ],
  [ () => { const o = {}; for (let n = 0; n < 200; n++) o['k' + n] = n; for (let n = 0; n < 200; n++) delete o['k' + n]; return o; }, i => `a=${i + 1} b=${i + 2} c=${i + 3}` ],
  [ () => { const o = { a: 0, b: 0, c: 0 }; delete o.a; return o; }, null ]
];
for (const C of [ 'After', 'Declares' ]) for (let i = 0; i < 90 * run; i++) {
  const [ make, want ] = first[i < 45 ? i % 9 : i / 5 % 9 | 0];
  hidden.next = make();
  check(fails(() => new hidden[C](i, i + 1, i + 2, i + 3)), want ? want(i) : `b=${i + 2} c=${i + 3} a=${i + 1}`, `${C} given back ${i}`);
}
// what happens between the writes
const between = [
  [ null, i => `a=${i + 1} b=${i + 2} c=${i + 3}` ],
  [ o => { Object.freeze(o); }, () => 'TypeError' ],
  [ o => { Object.defineProperty(o, 'b', { writable: false }); }, () => 'TypeError' ],
  [ o => { Object.defineProperty(o, 'b', { get() { return 0; }, set(v) { log.push(`${this.a} ${v} ${this.c}`); } }); }, i => `a=${i + 1} b:accessor c=${i + 3}` ],
  [ o => { delete o.a; }, i => `b=${i + 2} c=${i + 3} a=${i + 1}` ],
  [ o => { delete o.c; }, i => `a=${i + 1} b=${i + 2} c=${i + 3}` ],
  [ o => { o.d = 'd'; }, i => `a=${i + 1} b=${i + 2} c=${i + 3} d="d"` ],
  [ o => { Object.preventExtensions(o); }, i => `a=${i + 1} b=${i + 2} c=${i + 3}` ],
  [ o => { Object.setPrototypeOf(o, { set a(v) { log.push('no'); } }); }, i => `a=${i + 1} b=${i + 2} c=${i + 3}` ],
  [ o => { Object.create(o).a; hidden.child = Object.create(o); }, i => `a=${i + 1} b=${i + 2} c=${i + 3}` ]
];
for (const C of [ 'After', 'Declares' ]) for (let i = 0; i < 100 * run; i++) {
  const [ f, want ] = between[i < 50 ? i % 10 : i / 5 % 10 | 0];
  log = [];
  hidden.next = {};
  hidden.between = f;
  check(fails(() => new hidden[C](i, i + 1, i + 2, i + 3)), want(i), `${C} changed between ${i}`);
  check(log.join(), f === between[3][0] ? `${i + 1} ${i + 2} ${C === 'After' ? i : 'undefined'}` : '', `log of ${C} ${i}`);
}
hidden.between = null;
if (run) check(hidden.child.a + hidden.child.b + hidden.child.c, 303, 'child');

// many shapes, whose keys stand in many places, next to each other
for (let round = 0; round < 3; round++) for (const C of [ 'After', 'Declares' ]) {
  const list = [], given = [];
  for (let i = 0; i < 320 * run; i++) {
    const o = {}, kind = (i >> 1) % 40, text = [];
    const add = key => { o[key] = i; text.push(key); };
    for (let n = 0; n < kind % 4; n++) add(`k${kind}${n}`);
    add('a');
    if (kind % 3 === 1) add(`between${kind}`);
    add('b'); add('c');
    if (kind % 5 === 1) add(`behind${kind}`);
    list.push(o);
    given.push(text.map(key => `${key}=${key === 'a' ? i + 1 : key === 'b' ? i + 2 : key === 'c' ? i + 3 : i}`).join(' '));
  }
  list.forEach((o, i) => { hidden.next = o; new hidden[C](i, i + 1, i + 2, i + 3); });
  list.forEach((o, i) => check(show(o), given[i], `${C} next to others ${i}`));
}

// old objects get new values
{
  const ballast = 'x'.repeat(12000000); // collections that only look at what is new start above 8 MB
  const waste = () => {
    let last;
    for (let i = 0; i < 60000 * run; i++) last = { i, list: [ i, i ], text: 'waste ' + i };
    return last;
  };
  class Holds extends hidden.Base { constructor(v) { super(); this.a = 0; this.b = 0; hidden.nothing?.(); this.a = { v }; this.b = [ v ]; } }
  hidden.Holds = Holds;
  const old = Array.from({ length: 900 * run }, (_, i) => { const o = {}; o.a = i; o.b = i; return o; });
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < 5; i++) waste();
    old.forEach((o, i) => { if (i % 4 === round) { hidden.next = o; new hidden.Holds(i); } });
    waste();
    old.forEach((o, i) => { if (i % 4 <= round) check(show(o), `a={"v":${i}} b=[${i}]`, 'old ' + i); });
  }
  check(ballast.length, 12000000, 'ballast');
}
console.log('ok');
