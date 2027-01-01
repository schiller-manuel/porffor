// objects that don't outlive the function that makes them, helpers that get or return them, and ones that do outlive it
let failed = 0;
const check = (what, got, expected) => {
  if (Object.is(got, expected)) return;
  failed++;
  console.log(`${what}: ${String(got)} instead of ${String(expected)}`);
};
// not known before the program runs
const n = process.argv.length > 99 ? 7 : 6;
let kept = null;

class Point {
  #id = 1;
  tag = 'p';
  constructor(x, y) { this.x = x; this.y = y; }
  add(p) { return new Point(this.x + p.x, this.y + p.y); }
  scale(k) { return new Point(this.x * k, this.y * k); }
  dot(p) { return this.x * p.x + this.y * p.y; }
  move(d) { this.x += d; return this; }
  same(p) { return this === p; }
  count() { return ++this.#id; }
  keep() { kept = this; return this.x; }
  get sum() { return this.x + this.y; }
  set sum(v) { this.x = v - this.y; }
  get flipped() { return new Point(this.y, this.x); }
  static from(list) { return new Point(list[0], list[1]); }
}
class Deep extends Point {
  z = this.x + 1;
  constructor(x, y, name) { super(x, y); this.name = name; }
  add(p) { const r = super.add(p); r.x += this.z; return r; }
  get sum() { return super.sum + this.z; }
  set sum(v) { super.sum = v; }
}

const alone = k => {
  let t = 0;
  for (let i = 0; i < k; i++) {
    const a = new Point(i, 2), b = a, c = new Point(i, 2);
    b.x++;
    if (a === b) t += a.x;
    if (a === c || !a.same(b) || a.same(c)) t += 1000;
    t += a.count() + b.count() + c.count();
  }
  return t;
};
check('one object under two names', alone(n), 21 + 6 * 7);

const accessors = k => { const p = new Point(k, 1), d = new Deep(k, 1, 'd'); p.sum = 10; d.sum = 20; return `${p.x} ${p.sum} ${d.x} ${d.z} ${d.sum} ${d.flipped.x} ${d.tag}${d.name}`; };
check('getters, setters, super', accessors(n), '9 10 19 7 27 1 pd');

const kinds = k => {
  const p = new Point(1, 2), d = new Deep(3, 4, 'x');
  let t = '';
  for (let i = 0; i < k; i++) {
    const o = i % 2 ? p : d, r = o.add(p);
    o.y++;
    t += `${r.x}${r.y}${r instanceof Deep ? 'D' : r instanceof Point ? 'P' : '-'}${'z' in o ? 'z' : ''}${typeof o === 'object' ? '' : '?'} `;
  }
  return t + p.y + d.y;
};
check('two classes at one place', kinds(n), '86Pz 24P 88Pz 26P 810Pz 28P 57');

// variables that are given another one
const chain = k => { let a = new Point(1, 2), t = 0; const d = new Point(.5, .25); for (let i = 0; i < k; i++) { a = a.add(d); t += a.dot(d); } return t + a.x; };
check('a new one each time', chain(n), 16.5625);
const swap = k => { let a = { v: 1 }, b = { v: 2 }; for (let i = 0; i < k; i++) { const t = a; a = b; b = t; a.v += i; } return a.v * 1000 + b.v; };
check('swapped', swap(n), 10008);
const last = k => {
  let before = new Point(0, 0), now = new Point(1, 1), t = 0;
  for (let i = 0; i < k; i++) { const next = now.add(before); before = now; now = next; t += before.x + (before === now ? 1e6 : 0) + (next === now ? 1 : 0); }
  return `${t} ${now.x} ${before.x}`;
};
check('the last two', last(n), '26 13 8');
const meet = k => { let a = new Point(k, 1), b = a; for (let i = 0; i < k; i++) { a.x++; b.y++; if (i === 2) b = new Point(9, 9); } return `${a.x} ${a.y} ${b.x} ${b.y} ${a === b}`; };
check('the same until it is replaced', meet(n), '12 4 9 12 false');
const either = k => { let o = k > 3 ? { q: 1, r: k } : { q: 2, r: 3 }; if (k > 4) o = { q: o.r, r: o.q }; return o.q * 10 + o.r; };
check('one or the other', `${either(n)} ${either(n - 3)}`, '61 23');
const nested = k => { let t = 0; for (let i = 0; i < k; i++) { let p = { n: i }; for (let j = 0; j < 3; j++) p = { n: p.n * 2 + j }; t += p.n; } return t; };
check('loops in loops', nested(n), 144);
const perhaps = k => { let best = null; for (let i = 0; i < k; i++) { const p = new Point(i * 5 % 7, i); if (best === null || p.x > best.x) best = p; } return best ? `${best.x} ${best.y}` : 'none'; };
check('none at first', `${perhaps(n)} ${perhaps(n - 6)}`, '6 4 none');

// what helpers do with it
const read = ({ x, y = 5, ...more }) => x + y + Object.keys(more).length, write = (p, v) => { p.x = v; }, both = (p, q) => { p.x = 10; return q.x; }, first = (p, q) => p, pick = (p, q, c) => c ? p : q;
const down = (p, k) => k === 0 ? p.x : (p.x++, down(p, k - 1) + p.y), out = p => { kept = p; }, late = p => () => p.x++, listed = p => [ p, p ], all = (...ps) => ps[0].x + ps.length;
function counted(p) { return arguments.length + arguments[0].x; }
const helped = k => {
  const p = new Point(k, 1), q = new Point(k, 1);
  const s = [ read({ x: k }), read({ x: k, y: 1, z: 1 }), both(p, p), both(p, q), first(p, q).x, first(q, p) === q, pick(p, q, k > 2) === p, pick(p, q, k < 2) === p, down(q, 3), q.x, all(p, q), counted(p, 1, 2) ];
  write(p, 3);
  const next = late(p);
  next(); next();
  const l = listed(q);
  l[1].x = 40;
  return `${s} ${p.x} ${q.x} ${l[0] === q}`;
};
check('given to functions', helped(n), '11,8,10,6,10,true,true,false,12,9,12,13 5 40 true');
const escapes = k => { const a = new Point(k, 1), b = new Point(k, 2); out(a); a.x++; const s = kept.x; b.keep(); b.x += 5; return s * 100 + kept.x; };
check('kept elsewhere', escapes(n), 711);
check('still there', `${kept.x} ${kept.y} ${kept.count()}`, '11 2 2');
check('through call and apply', (k => { const p = new Point(k, 1), q = new Point(1, k); return Point.prototype.dot.call(p, q) + Point.prototype.move.apply(p, [ 2 ]).x; })(n), 20);
check('one after the other', (k => { const p = new Point(k, 4).add(new Point(1, 1)).scale(3).flipped; return `${p.x} ${p.y} ${p.move(1).move(2) === p} ${p.sum}`; })(n), '15 21 true 39');
check('from a list', (k => Point.from([ k, k + 1 ]).sum)(n), 13);

// constructor functions
function Old(a) { this.a = a; if (a > 1000) return { a: -1, b: 0 }; }
Old.prototype.get = function () { return this.a; };
function Sub(a, b) { Old.call(this, a); this.b = b; }
Sub.prototype = Object.create(Old.prototype);
Sub.prototype.twice = function () { return new Sub(this.a * 2, this.b + this.get()); };
check('constructor functions', (k => { let s = new Sub(k, 1); for (let i = 0; i < 5; i++) s = s.twice(); return `${s.a} ${s.b} ${new Old(k).a} ${new Old(k * 1000).a}`; })(n), '192 187 6 -1');

// numbers that outgrow what was expected, and fields that change their kind
const grows = k => { const c = { n: 1, m: undefined, s: '' }; for (let i = 0; i < 40; i++) { c.n *= k; if (i === 20) c.m = c.n; if (i > 37) c.s += c.n; } return `${c.n} ${c.m} ${c.s.length}`; };
check('large numbers', grows(n), '1.3367494538843734e+31 21936950640377856 44');
const bits = k => { const h = { a: 7, b: 1 }; for (let i = 0; i < k; i++) { h.a = h.a * 31 + i; h.b = h.b * 1000003 | 0; if (h.a > 2 ** 31) h.b ^= i; } return `${h.a} ${h.b}`; };
check('past 32 bits', bits(n + 1), '192618868348 1074616594');

// exceptions
const thrown = k => {
  const p = new Point(k, 1);
  try {
    const q = new Point(1, 2);
    p.move(q.y);
    if (p.x > 7) null.x;
    return 'not reached';
  } catch (e) {
    return `${e.name} ${p.x}`;
  } finally {
    p.move(100);
    kept = p;
  }
};
check('in a try block', `${thrown(n)} ${kept.x}`, 'TypeError 8 108');
class Picky { constructor(v) { if (v > 3) throw new RangeError(`not ${v}`); this.v = v; } }
const picky = k => { let t = 0; for (let i = 0; i < k; i++) t += new Picky(i).v; return t; };
let message = '';
try { picky(n); } catch (e) { message = e.message; }
check('while it is made', `${picky(n - 3)} ${message}`, '3 not 4');

// what only they refer to stays
const texts = k => {
  const o = { s: `text ${k}`, l: [ k, k + 1 ], in: { deep: [ `more ${k}` ] } };
  let junk = 0;
  for (let i = 0; i < 200000; i++) junk += `${i} and ${o.l[i & 1]}`.length + [ i, o ].length;
  return `${o.s} ${o.l} ${o.in.deep[0]} ${junk}`;
};
const held = k => { const p = { s: `text ${k}`, l: [ k, k + 1 ], in: { deep: [ `more ${k}` ] } }; let junk = 0; for (let i = 0; i < 200000; i++) junk += `${i} and ${p.l[i & 1]}`.length + [ i ].length; return `${p.s} ${p.l} ${p.in.deep[0]} ${junk}`; };
check('garbage around it', `${texts(n)}; ${held(n)}`, 'text 6 6,7 more 6 2688890; text 6 6,7 more 6 2488890');

// as a whole
check('copied and shown', (k => { const p = new Point(k, 1), o = { ...p, z: 1 }; return JSON.stringify(p) + JSON.stringify(o) + Object.keys(p) + String(p) + `${p == o}`; })(n), '{"tag":"p","x":6,"y":1}{"tag":"p","x":6,"y":1,"z":1}tag,x,y[object Object]false');
check('fields one by one', (k => { const o = { a: 1, b: k }; let t = ''; for (const key in o) t += key + o[key]; o.a = 5; delete o.b; return `${t} ${o.a} ${o.b} ${'b' in o}`; })(n), 'a1b6 5 undefined false');

if (failed !== 0) throw new Error(`${failed} wrong`);
console.log('ok');
