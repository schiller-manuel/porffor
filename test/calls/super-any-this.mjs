// super.x finds the same whatever this is, only getters and the called methods see it
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
const fails = (f, what) => {
  let error;
  try { f(); } catch (e) { error = e; }
  check(error?.constructor, TypeError, what);
};
const say = x => x === undefined ? 'nobody' : typeof x === 'object' ? 'x' + x.x : String(x);

{
  class A { m(x) { return 'a' + x; } get g() { return say(this); } static m(x) { return 'A' + x; } }
  class B extends A { m(x) { return 'b' + super.m(x); } none() { return super.none; } static m(x) { return 'B' + super.m(x); } }
  const { m, none } = B.prototype, { m: s } = B;
  check(m(1) + s(2) + none(), 'ba1BA2undefined', 'taken out');
}

{
  class A { get g() { return say(this); } m() { return say(this); } }
  class B extends A { constructor(x) { super(); this.x = x; } g2() { return super.g; } m2() { return super.m(); } }
  class C extends A { constructor(x) { super(); this.y = 1; this.x = x; } }
  C.prototype.g2 = B.prototype.g2;
  const { g2, m2 } = B.prototype;
  const all = [ new B(1), new C('c'), new B(2.5) ];
  check(all.map(o => o.g2()).join(), 'x1,xc,x2.5', 'getter');
  check(all.map(o => m2.call(o)).join(), 'x1,xc,x2.5', 'method');
  check([ g2(), g2.call(5), g2.call('text'), m2(), m2.call(true) ].join(), 'nobody,5,text,nobody,true', 'other values of this');
}

{
  const base = { hello(x) { return 'hello ' + x + ' ' + say(this); }, n: 3 };
  const o = { __proto__: base, hello(x) { return super.hello(x) + '!'; }, n2() { return super.n + 1; } };
  const { hello, n2 } = o;
  check(hello('you') + n2(), 'hello you nobody!4', 'method of an object');
  check([ 1, 2 ].map(hello).join(), 'hello 1 nobody!,hello 2 nobody!', 'as callback');
}

// nothing above
{
  const o = { __proto__: null, read() { return super.x; }, call() { return super.x(); } };
  const { read, call } = o;
  fails(() => o.read(), 'object without a prototype, read');
  fails(() => o.call(), 'object without a prototype, call');
  fails(read, 'object without a prototype, read without this');
  fails(call, 'object without a prototype, call without this');
}
{
  class N extends null { read() { return super.x; } static call() { return typeof super.call; } }
  fails(() => N.prototype.read(), 'extends null');
  check(N.call(), 'function', 'extends null, static');
}
{
  const made = { get who() { return this === undefined ? 'nobody' : this.name; } }, list = [ made, JSON.parse('{"who":"parsed"}') ];
  class P { constructor(name) { this.name = name; } who2() { return super.who; } }
  const p = new P('p'), { who2 } = P.prototype;
  check(p.who2() + ' ' + who2(), 'undefined undefined', 'before');
  Object.setPrototypeOf(P.prototype, list[process.argv.length > 100 ? 1 : 0]);
  check(p.who2() + ' ' + who2(), 'p nobody', 'another prototype');
  Object.setPrototypeOf(P.prototype, list[process.argv.length > 100 ? 0 : 1]);
  check(p.who2() + ' ' + who2(), 'parsed parsed', 'one from JSON');
}
