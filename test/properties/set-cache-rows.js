// several new properties written one after the other to an object that was just made. log: what setters saw
const run = process.argv.length < 5 ? 1 : 0;
const hidden = JSON.parse('{}');
let log = [];
const show = o => Reflect.ownKeys(o).map(key => {
  const d = Reflect.getOwnPropertyDescriptor(o, key);
  return String(key) + ('value' in d ? '=' + (d.value === o ? 'itself' : typeof d.value === 'function' ? 'function' : JSON.stringify(d.value) ?? String(d.value)) : ':accessor') + (d.writable === false ? '!' : '');
}).join(' ');
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + got + ', want ' + want);
};

class Point { constructor(x, y) { this.x = x; this.y = y; } }
class Wide {
  constructor(v) {
    this.a = v; this.b = undefined; this.c = null; this.d = 'text'; this.e = v === 1; this.f = -0; this.g = [ v ]; this.h = { v };
    this.i = this; this.j = () => v; this.k = v * 2; this.l = typeof v; this.m = !v;
  }
}
class Steps { constructor(to) { this.i = 0; this.to = to; } next() { return this.i < this.to ? this.i++ + 1 : 'end'; } }
class Twice { constructor(v) { this.a = v; this.b = 1; this.a = 2; this.c = v; } }
class Below extends Point { constructor(x, y) { super(x, y); this.z = x; this.w = y; } }
class Reads { constructor(v) { this.a = v; this.b = 'a' in this; this.c = 'd' in this; this.d = this.a; this.e = Object.keys(this).length; } }
class Asks { constructor(v, keys) { this.a = v; this.b = keys(this); this.c = v; this.d = keys(this); } }
hidden.keys = o => Object.keys(o).join('');
function Old(v) { this.p = v; this.q = v + 1; if (v % 2) this.odd = true; this.r = 'r' + v; }
const literal = v => { const o = {}; o.p = v; o.q = [ v ]; o.r = 'r'; return o; };
const turns = v => { const o = {}, p = {}; o.l = v; p.l = -v; o.m = 'o'; p.m = 'p'; p.n = o; o.n = p; return [ o, p ]; };
Object.assign(hidden, { Point, Wide, Steps, Twice, Below, Reads, Asks, Old, literal, turns });

for (let i = 0; i < 6 * run; i++) {
  check(show(new hidden.Point(i, 'y')), `x=${i} y="y"`, 'Point');
  check(show(new hidden.Wide(i)), `a=${i} b=undefined c=null d="text" e=${i === 1} f=0 g=[${i}] h={"v":${i}} i=itself j=function k=${i * 2} l="number" m=${!i}`, 'Wide');
  check(Object.is(new hidden.Wide(i).f, -0), true, 'Wide.f');
  const steps = new hidden.Steps(2);
  check([ steps.next(), steps.next(), steps.next() ].join(), '1,2,end', 'Steps');
  check(show(new hidden.Twice(i)), `a=2 b=1 c=${i}`, 'Twice');
  check(show(new hidden.Below(i, { i })), `x=${i} y={"i":${i}} z=${i} w={"i":${i}}`, 'Below');
  check(show(new hidden.Reads(i)), `a=${i} b=true c=false d=${i} e=4`, 'Reads');
  check(show(new hidden.Asks(i, hidden.keys)), `a=${i} b="a" c=${i} d="abc"`, 'Asks');
  check(show(new hidden.Old(i)), `p=${i} q=${i + 1}${i % 2 ? ' odd=true' : ''} r="r${i}"`, 'Old');
  check(show(hidden.literal(i)), `p=${i} q=[${i}] r="r"`, 'literal');
  const [ o, p ] = hidden.turns(i + 1);
  check([ o.l, o.m, o.n === p, p.l, p.m, p.n === o ].join(), [ i + 1, 'o', true, -i - 1, 'p', true ].join(), 'in turns');
  check(hidden.keys(o) + hidden.keys(p), 'lmnlmn', 'in turns');
}

// what the object is made from decides what becomes of the writes
class Three { constructor(v, w, x) { this.a = v; this.b = w; this.c = x; } }
class After extends (hidden.Base = function Base() { return hidden.next; }) { constructor(v, w, x) { super(); this.a = v; this.b = w; this.c = x; } }
hidden.Three = Three; hidden.After = After;
const under = (proto, v) => {
  function From() {}
  From.prototype = proto;
  return Reflect.construct(hidden.Three, [ v, v + 1, v + 2 ], From);
};
const fails = f => {
  try { return show(f()); } catch (e) { return e.constructor.name; }
};
const setter = Object.defineProperty({}, 'b', { set(v) { log.push(show(this) + ' b:' + v); }, configurable: true });
const throwing = Object.defineProperty({}, 'c', { set(v) { log.push(show(this)); throw new RangeError(String(v)); } });
const locked = Object.freeze({ b: 'locked' });
const plain = { a: 'a', b: 'b' };
for (let i = 0; i < 40 * run; i++) {
  log = [];
  const all = `a=${i} b=${i + 1} c=${i + 2}`;
  check(fails(() => under(plain, i)), all, 'plain');
  check(fails(() => under(null, i)), all, 'no prototype');
  check(fails(() => under(setter, i)), `a=${i} c=${i + 2}`, 'setter');
  check(fails(() => under(throwing, i)), 'RangeError', 'throwing');
  check(fails(() => under(locked, i)), 'TypeError', 'locked');
  check(log.join(), `a=${i} b:${i + 1},a=${i} b=${i + 1}`, 'log');
  check(fails(() => under(new Proxy({}, { set(target, key, value, receiver) { log.push(key); return Reflect.set(target, key, value, receiver); } }), i)), all, 'proxy above');
  check(log.slice(2).join(), 'a,b,c', 'log of the proxy');
}

// setters change what is written next
let count = 0;
const state = { n: 0 };
class Counts { constructor(v) { this.a = v; this.b = count; this.c = state.n; } }
hidden.Counts = Counts;
const counting = { set a(v) { count++; state.n += v; } };
for (let i = 0; i < 6 * run; i++) {
  function From() {}
  From.prototype = i % 3 ? counting : plain;
  const o = Reflect.construct(hidden.Counts, [ 10 ], From);
  check(show(o), (i % 3 ? '' : 'a=10 ') + `b=${count} c=${count * 10}`, 'Counts');
  check(count, i - (i / 3 | 0), 'count');
}

// objects a base class gives back
const next = [
  [ () => ({}), i => `a=${i} b=${i + 1} c=${i + 2}` ],
  [ () => ({ b: 0 }), i => `b=${i + 1} a=${i} c=${i + 2}` ],
  [ () => ({ get a() { return 1; }, set a(v) { log.push(v); } }), i => `a:accessor b=${i + 1} c=${i + 2}` ],
  [ () => Object.freeze({}), () => 'TypeError' ],
  [ () => Object.preventExtensions({ a: 0, b: 0, c: 0 }), i => `a=${i} b=${i + 1} c=${i + 2}` ],
  [ () => [ 7 ], i => `0=7 length=1 a=${i} b=${i + 1} c=${i + 2}` ],
  [ () => new Proxy({}, {}), i => `a=${i} b=${i + 1} c=${i + 2}` ],
  [ () => new Map(), i => `a=${i} b=${i + 1} c=${i + 2}` ],
  [ () => { const o = {}; for (let n = 0; n < 200; n++) o['k' + n] = n; for (let n = 0; n < 200; n++) delete o['k' + n]; return o; }, i => `a=${i} b=${i + 1} c=${i + 2}` ]
];
for (let i = 0; i < 90 * run; i++) {
  const [ make, want ] = next[i < 45 ? i % 9 : i / 5 % 9 | 0];
  hidden.next = make();
  check(fails(() => new hidden.After(i, i + 1, i + 2)), want(i), 'given back ' + i);
}

// what the site knows ends when prototypes change
class Late { constructor(v) { this.s = v; this.t = v; this.u = v; } }
hidden.Late = Late;
const late = i => show(new hidden.Late(i));
for (let i = 0; i < 4 * run; i++) check(late(i), `s=${i} t=${i} u=${i}`, 'before');
if (run) hidden.define = (o, key, d) => Object.defineProperty(o, key, d);
if (run) hidden.define(hidden.Late.prototype, 't', { set(v) { log.push(show(this)); }, configurable: true });
log = [];
for (let i = 0; i < 4 * run; i++) check(late(i), `s=${i} u=${i}`, 'with a setter');
check(log.join(), run ? 's=0,s=1,s=2,s=3' : '', 'log of the setter');
if (run) delete hidden.Late.prototype.t;
for (let i = 0; i < 4 * run; i++) check(late(i), `s=${i} t=${i} u=${i}`, 'without it');
if (run) hidden.define(Object.prototype, 'u', { value: 0, configurable: true });
for (let i = 0; i < 4 * run; i++) check(fails(() => new hidden.Late(i)), 'TypeError', 'read-only');
if (run) delete Object.prototype.u;
for (let i = 0; i < 4 * run; i++) check(late(i), `s=${i} t=${i} u=${i}`, 'at the end');

// many shapes, with room for all, for some and for none, next to each other
for (let round = 0; round < 3; round++) {
  const list = [];
  for (let i = 0; i < 320 * run; i++) {
    const o = {}, kind = (i >> 1) % 40;
    for (let n = 0; n <= kind % 8; n++) o['k' + kind + n] = i;
    list.push(round && i % 6 === 5 ? Object.preventExtensions(o) : o);
  }
  const given = list.map(show);
  list.forEach((o, i) => {
    hidden.next = o;
    if (round && i % 6 === 5) check(fails(() => new hidden.After(i, 'b', o)), 'TypeError', 'closed ' + i);
      else { new hidden.After(i, 'b', o); given[i] += ` a=${i} b="b" c=itself`; }
  });
  list.forEach((o, i) => check(show(o), given[i], 'next to others ' + i));
}

// old objects get new ones
{
  const ballast = 'x'.repeat(12000000); // collections that only look at what is new start above 8 MB
  const waste = () => {
    let last;
    for (let i = 0; i < 60000 * run; i++) last = { i, list: [ i, i ], text: 'waste ' + i };
    return last;
  };
  class Holds extends hidden.Base { constructor(v) { super(); this.a = { v }; this.b = [ v ]; } }
  hidden.Holds = Holds;
  const old = [];
  for (let i = 0; i < 900 * run; i++) {
    const o = {};
    for (let n = 0; n < 5; n++) o['h' + n] = i;
    old.push(o);
  }
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < 5; i++) waste();
    old.forEach((o, i) => { if (i % 4 === round) { hidden.next = o; new hidden.Holds(i); } });
    waste();
    old.forEach((o, i) => { if (i % 4 <= round) check(show(o).slice(show(o).indexOf(' a=')), ` a={"v":${i}} b=[${i}]`, 'old ' + i); });
  }
  check(ballast.length, 12000000, 'ballast');
}
console.log('ok');
