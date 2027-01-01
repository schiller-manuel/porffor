// a method that is read first and called after is called on those of several classes that have it
const equal = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
const fails = (f, kind, what) => { try { f(); } catch (e) { return equal(e.constructor, kind, what); } throw new Error(what + ' throws nothing'); };
const n = process.argv.length > 5 ? 2 : 4;

class Steps {
  constructor(n) { this.at = 0; this.n = n; }
  next() { return this.at < this.n ? { value: this.at++, done: false } : { value: undefined, done: true }; }
}
class Range { constructor(n) { this.n = n; } [Symbol.iterator]() { return new Steps(this.n); } }
class Links {
  constructor(link) { this.link = link; }
  next() { const { link } = this; if (!link) return { value: undefined, done: true }; this.link = link.next; return { value: link.text, done: false }; }
}
class Chain {
  constructor(...texts) { this.head = null; for (const text of texts.reverse()) this.head = { text, next: this.head }; }
  [Symbol.iterator]() { return new Links(this.head); }
}
class Countdown { constructor(n) { this.left = n; } next() { return { value: this.left, done: this.left-- <= 0 }; } [Symbol.iterator]() { return this; } }
class Back extends Steps { next() { const r = super.next(); return r.done ? r : { value: -r.value, done: false }; } [Symbol.iterator]() { return this; } }
class Late { constructor() { this.k = n; } [Symbol.iterator]() { const self = this; return { next: () => ({ value: self.k, done: self.k-- < 1 }) }; } }
{
  const all = [ new Range(n), new Chain('a', 'b', 'c'), new Countdown(n), new Back(n), new Late ];
  const joined = of => { let r = ''; for (const x of of) r += x + ';'; return r; };
  equal(all.map(joined).join(' '), '0;1;2;3; a;b;c; 4;3;2;1; 0;-1;-2;-3; 4;3;2;1;', 'loops');
  const spread = [ new Range(n), new Chain('a', 'b', 'c'), new Countdown(n), new Back(n), new Late ].map(of => [ ...of ].join());
  equal(spread.join(' '), '0,1,2,3 a,b,c 4,3,2,1 0,-1,-2,-3 4,3,2,1', 'spreads');
  const firsts = [ new Range(n), new Chain('a', 'b', 'c'), new Countdown(n), new Back(n) ].map(of => { const [ x, , y ] = of; return x + '-' + y; });
  equal(firsts.join(' '), '0-2 a-c 4-2 0--2', 'patterns');
  let it = new Steps(n), sum = 0;
  for (let k = 0; k < 2; k++) { const { next } = it; for (let r; !(r = next.call(it)).done;) sum += +r.value || 1; it = new Links({ text: 'x', next: { text: 'y', next: null } }); }
  equal(sum, 9, 'by hand');
}

class Circle { constructor(r) { this.r = r; } area() { return this.r * this.r * 3; } name() { return 'circle ' + this.r; } }
class Box { constructor(a, b) { this.a = 'box'; this.b = a * b; } area() { return this.b; } name() { return this.a + ' ' + this.b; } }
class Cube extends Box { constructor(a) { super(a, a); this.c = a; } area() { return super.area() * 6; } }
class Dot { constructor() { this.x = 'dot'; } name() { return this.x; } }
class Found { constructor() { this.q = [ n ]; } get area() { const { q } = this; return () => q[0] + 100; } name() { return 'found ' + this.q.length; } }
{
  const shapes = [ new Circle(n), new Box(n, 3), new Cube(n), new Dot, new Found, new Box(1, n) ];
  equal(shapes.map(o => o.area?.()).join(), '48,12,96,,104,4', 'called where there is one');
  equal(shapes.map(o => o.name?.()).join(), 'circle 4,box 12,box 16,dot,found 1,box 4', 'all have it');
  equal(shapes.map(o => { const k = o.area; return k === undefined ? 'none' : k.call(o); }).join(), '48,12,96,none,104,4', 'by call');
  fails(() => shapes.map(o => (o.area)()), TypeError, 'one without it');
  let log = '';
  for (const o of shapes) { o.extra = o.area ? 1 : 2; log += o.extra; }
  equal(log, '111211', 'truth of it');
}

// what is put between
class One { constructor() { this.v = 'one'; } say(x) { return this.v + x; } }
class Two { constructor() { this.w = [ 'two', n ]; } say(x) { return this.w.join('') + x; } }
{
  const say = (o, x) => o.say?.(x, o.say = y => 'own' + y);
  const both = [ new One, new Two ];
  equal(both.map(o => say(o, 1)).join(), 'one1,two41', 'read before its arguments');
  equal(both.map(o => say(o, 2)).join(), 'own2,own2', 'replaced meanwhile');
  const other = [ new One, new Two ];
  other[1].say = One.prototype.say;
  equal(other.map(o => o.say?.('!')).join(), 'one!,undefined!', 'that of another class');
  const swapped = (a, b, x) => a.say?.(x) + b.say?.(x);
  equal(swapped(new One, new Two, 1) + swapped(new Two, new One, 2), 'one1two41two42one2', 'two at once');
}

// one that changes in a loop
{
  let o = new One, r = '';
  for (let k = 0; k < 4; k++) { r += o.say?.(k) + ' '; o = k & 1 ? new One : new Two; }
  equal(r, 'one0 two41 one2 two43 ', 'another in each round');
  class Secret { #k; constructor(k) { this.#k = k; } #tell() { return this.#k; } static of(o) { return #tell in o ? o.#tell?.() : o.say?.('?'); } }
  equal([ new Secret(n), new One, new Two, new Secret('s') ].map(Secret.of).join(), '4,one?,two4?,s', 'private ones');
}
