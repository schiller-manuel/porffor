// what a call calls is read, and its getter runs, before the arguments
const said = [], say = (...x) => { said.push(x.join(' ')); };
const rounds = process.argv.length > 9 ? 3 : 2, later = x => process.argv.length > 99 ? null : x;

{ // methods of the prototype
  class Pump {
    constructor(n) { this.n = n; }
    run(x) { return `run ${this.n} ${x}`; }
    stop(x) { return `stop ${this.n} ${x}`; }
  }
  const other = function (x) { return `other ${this.n} ${x}`; }, first = Pump.prototype.run;
  for (let i = 0; i < rounds; i++) {
    const p = new Pump(i);
    say(p.run((Pump.prototype.run = other, 1)));
    say(p.run((Pump.prototype.run = first, 2)));
    say(p.run(3));
  }
}
{ // in a function called often, for several classes
  class A { constructor(k) { this.k = k; } name(x) { return 'A' + this.k + x; } }
  class B { constructor(k) { this.k = k; this.name = x => 'own' + this.k + x; } }
  class C { constructor(k) { this.k = k; } get name() { this.k++; return x => 'got' + this.k + x; } }
  const swap = (o, k) => { if (k % 7 === 3) A.prototype.name = function (x) { return 'a' + this.k + x; }; if (o instanceof B) o.name = x => 'new' + o.k + x; return k; };
  const call = (o, k) => o.name(swap(o, k));
  let text = '';
  for (let i = 0; i < 6 * rounds; i++) text += call(i % 3 === 0 ? new A(i) : i % 3 === 1 ? new B(i) : new C(i), i) + ' ';
  say(text);
}
{ // own functions
  const make = n => ({ n, act: x => `act ${n} ${x}`, set(f) { this.act = f; return this.n; } });
  for (let i = 0; i < rounds; i++) {
    const o = make(i);
    say(o.act(o.set(x => `set ${i} ${x}`)));
    say(o.act(o.set(null) + 5));
    try { say(o.act(o.set(x => `again ${x}`))); } catch (e) { say(e.name, typeof o.act); }
    say(o.act(i ? o.set(x => `late ${x}`) : 'none'));
    say(o.act(o.n));
  }
}
{ // one that is given by an argument
  const o = { a: 1 };
  for (let i = 0; i < rounds; i++) {
    let ran = 0;
    try { say(o.made((ran++, o.made = x => 'made ' + x, i))); } catch (e) { say(e.name, ran); }
  }
}
{ // getters
  let count = 0;
  const fail = n => { if (n < 1000) throw new RangeError('in between ' + n); return n; }, log = [], o = { get act() { log.push('get ' + count++); return x => { log.push('call ' + x); return x; }; }, plain: 7 };
  for (let i = 0; i < rounds; i++) {
    o.act(count + 0);
    o.act((log.push('argument ' + count), count));
    o.act(o.act(count + 1) + o.act(count + 2));
    try { o.act(later(1) ? fail(count) : 1); } catch (e) { log.push(e.message); }
  }
  say(log.join(', '));
}
{ // getters that change what the arguments read, give nothing or throw
  class Box {
    constructor(v) { this.v = v; }
    get put() { this.v *= 2; return Box.on ? function (x) { return `${this.v} ${x}`; } : undefined; }
    get bad() { throw new RangeError('bad ' + this.v); }
  }
  for (let i = 0; i < rounds; i++) {
    const b = new Box(i + 3);
    let ran = 0;
    Box.on = true;
    say(b.put(b.v), b.put(b.v + 1), b.put(b.v > 20 ? b.v : -b.v));
    Box.on = false;
    try { b.put(ran++); } catch (e) { say(e.name, ran, b.v); }
    try { b.bad(ran++); } catch (e) { say(e.name, ran, e.message); }
  }
}
{ // no object
  let ran = 0;
  for (const o of [ later({ f: x => 'f' + x }), later(null), null, undefined ]) try { say(o.f(ran++)); } catch (e) { say(e.name, ran); }
}
{ // functions with properties and arrays
  class Tool { static use(x) { return 'use ' + x; } static swap() { Tool.use = x => 'swapped ' + x; return 1; } }
  const list = [ 1, 2 ];
  list.sum = function (x) { return this.length + x; };
  for (let i = 0; i < rounds; i++) {
    say(Tool.use(Tool.swap()), Tool.use(2));
    say(list.sum((list.sum = x => -x, list.push(i))));
  }
}
{ // what isn't kept anywhere
  const local = n => {
    const o = { n, f: later(x => 'f' + n + x), g: x => 'g' + n + x };
    return o.f((o.f = o.g, 1)) + o.f(2);
  };
  for (let i = 0; i < rounds; i++) say(local(i));
}
{ // inherited from an object that is chosen at runtime
  const one = { hi: x => 'one ' + x }, two = { hi: x => 'two ' + x };
  for (let i = 0; i < rounds; i++) {
    const o = Object.create(i % 2 ? one : two);
    say(o.hi((o.hi = x => 'own ' + x, 1)), o.hi((delete o.hi, 2)), o.hi(3));
  }
}

const want = [
  'run 0 1',
  'other 0 2',
  'run 0 3',
  'run 1 1',
  'other 1 2',
  'run 1 3',
  'A00 own11 got32 A33 own44 got65 a66 own77 got98 a99 own1010 got1211 ',
  'act 0 0',
  'set 0 5',
  'TypeError function',
  'again none',
  'again 0',
  'act 1 1',
  'set 1 6',
  'TypeError function',
  'again 1',
  'late 1',
  'TypeError 1',
  'made 1',
  'get 0, call 1, get 1, argument 2, call 2, get 2, get 3, call 5, get 4, call 7, call 12, get 5, in between 6, get 6, call 7, get 7, argument 8, call 8, get 8, get 9, call 11, get 10, call 13, call 24, get 11, in between 12',
  '6 6 12 13 24 24',
  'TypeError 1 48',
  'RangeError 1 bad 48',
  '8 8 16 17 32 32',
  'TypeError 1 64',
  'RangeError 1 bad 64',
  'f0',
  'TypeError 1',
  'TypeError 1',
  'TypeError 1',
  'use 1 swapped 2',
  '6',
  'swapped 1 swapped 2',
  '-4',
  'f01g02',
  'f11g12',
  'two 1 own 2 two 3',
  'one 1 own 2 one 3'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
