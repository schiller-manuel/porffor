// constructors reading what they set later, themselves or through closures, methods and accessors
let failed = 0;
const n = process.argv.length > 99 ? 2 : 1;
const test = (name, want, fn) => {
  const out = [];
  const log = v => { out.push(typeof v === 'function' ? 'function' : typeof v === 'object' && v ? `{${Object.keys(v).join(' ')}}` : String(v)); };
  try { log(fn(log)); } catch (e) { out.push('! ' + e.name); }
  if (out.join() !== want) { failed++; console.log(`${name}: got ${out.join()}, want ${want}`); }
};

test('bound method', 'function,{n on},3', log => { class A { constructor() { this.n = n; this.on = this.on.bind(this); } on(x) { return this.n + x; } } const a = new A(), { on } = a; log(on); log(a); return on(2); });
test('bound in a field', '3,true', log => { class A { on = this.on.bind(this); constructor() { this.n = n; } on(x) { return this.n + x; } } const { on } = new A(); log(on(2)); return Object.hasOwn(new A(), 'on'); });
test('bound in a derived class', '5,8', log => {
  class A { constructor() { this.n = n; this.on = this.on.bind(this); } on(x) { return this.n + x; } }
  class B extends A { constructor() { super(); this.m = 3; } on(x) { return super.on(x) + this.m; } }
  const a = new A().on, b = new B().on;
  log(a(4)); return b(4);
});
test('default from the prototype', '7,1', log => { function A(x) { this.x = this.x || x; } A.prototype.x = 7; function B(x) { this.x = this.x ?? x; } log(new A(n).x); return new B(n).x; });
test('nothing before', 'undefined,undefined1,NaN,number', log => { class A { constructor() { this.a = this.b; this.c += `${n}`; this.d += n; this.b = n; this.e = typeof this.b; } } const a = new A(); log(a.a); log(a.c); log(a.d); return a.e; });
test('swapped', 'undefined,1', log => { class A { constructor() { this.a = n; [ this.a, this.b ] = [ this.b, this.a ]; } } const a = new A(); log(a.a); return a.b; });
test('in a loop', 'undefined,1,1', log => { class A { constructor() { for (let i = 0; i < 2; i++) { log(this.x); this.x = n; } } } return new A().x; });
test('in one branch', '1,undefined', log => { class A { constructor(b) { if (b) this.x = n; this.y = this.x; this.x = 3; } } log(new A(true).y); return new A(false).y; });
test('fields of a class', 'undefined,1', log => { class A { x = this.y; y = n; z = this.y; } const a = new A(); log(a.x); return a.z; });
test('set after an error', 'undefined,1', log => { function A() { try { this.x = null.y; } catch { log(this.x); } this.x = n; } return new A().x; });
test('set by the parent', '1,1', log => { class A { constructor() { this.x = n; } } class B extends A { constructor() { log(super().x); this.y = this.x; } } return new B().y; });
test('hook of the parent', 'undefined,undefined,2', log => { class A { constructor() { this.hook(); this.x = n; } hook() {} } class B extends A { constructor() { super(); this.y = 2; } hook() { log(this.y); log(this.x); } } return new B().y; });
test('called like a function', 'undefined,1,2,2', log => { function A() { log(this.y); this.x = n; } function B() { A.call(this); log(this.x); this.y = 2; A.apply(this, arguments); } return new B().y; });

test('arrow called before', 'undefined,1,1', log => { class A { constructor() { const f = () => this.x; log(f()); this.x = n; log(f()); } } return new A().x; });
test('arrow as a field', 'undefined,1', log => { class A { constructor() { this.f = () => this.x; log(this.f()); this.x = n; } } return new A().f(); });
test('arrow as a field, kept', '2', log => { class A { constructor() { this.x = n; this.f = () => this.x++; } } const { f } = new A(); f(); return f(); });
test('arrow given away', 'undefined,1', log => { const call = f => { log(f()); return f; }; class A { constructor() { this.f = call(() => this.x); this.x = n; } } return new A().f(); });
test('arrow left by an error', 'undefined', log => { let keep; class A { constructor() { keep = () => this.x; null.y; this.x = n; } } try { new A(); } catch {} return keep(); });
test('arrow in a list', 'undefined,undefined,1,1', log => { class A { constructor() { const l = [ () => this.x, { f: () => this.y } ]; log(l[0]()); log(l[1].f()); this.x = this.y = n; log(l[0]()); } } return new A().x; });
test('arrow of a method', 'undefined,1', log => { class A { constructor() { this.init(); log(this.f()); this.x = n; } init() { this.f = () => this.x; } } return new A().f(); });
test('arrow before super', 'undefined,1', log => { class A { constructor(f) { this.g = f; } } class B extends A { constructor() { super(() => this.y); log(this.g()); this.y = n; } } return new B().g(); });
test('self', 'undefined,1', log => { function A() { const self = this; function f() { return self.x; } log(f()); this.x = n; self.y = f; } return new A().y(); });
test('self before it is set', 'undefined,1', log => { let keep; const give = f => { keep = f; }; function A() { give(f); var self = this; function f() { return self.x; } log(keep()); this.x = n; } new A(); return keep(); });
test('function called on it', 'undefined,1', log => { class A { constructor() { this.f = function () { return this.x; }; log(this.f()); this.x = n; } } return new A().f(); });
test('for each', 'undefined,undefined,1,5', log => { class A { constructor(l) { l.forEach(v => { log(this.x); this.x = v; }); this.y = this.x; } } log(new A([]).y); return new A([ n, 5 ]).y; });
test('promise', 'undefined,function', log => { class A { constructor() { this.p = new Promise(r => { log(this.y); this.r = r; }); this.y = n; } } return new A().r; });

test('getter', 'undefined,1', log => { class A { constructor() { log(this.g); this.x = n; } get g() { return this.x; } } return new A().g; });
test('setter', 'undefined,3', log => { class A { constructor() { this.s = 3; this.x = n; } set s(v) { log(this.x); this.t = v; } } return new A().t; });
test('accessors of the parent behind a field', 'got,5,1,! TypeError', log => {
  class A { constructor() { this.p = n; log(this.p); } set p(v) { this.q = v; } get p() { return 'got'; } }
  class B extends A { p = 5; }
  class C { constructor() { this.p = n; } get p() { return 1; } }
  class D extends C { p = 5; }
  const b = new B();
  log(b.p); log(b.q);
  return new D().p;
});
test('method returning it', 'undefined,1', log => { const keep = []; class A { constructor() { keep.push(this.me()); keep[0].see(); this.x = n; } me() { return this; } see() { log(this.x); } } return new A().x; });
test('getter returning it', 'undefined,1', log => { const see = a => log(a.x); class A { constructor() { see(this.me); this.x = n; } get me() { return this; } } return new A().me.x; });
test('generator', 'undefined,1,1', log => { class A { constructor() { const g = this.gen(); log(this.x); g.next(); log(this.x); } *gen() { this.x = n; yield 1; } } return new A().x; });
test('async method', 'undefined,undefined', log => { class A { constructor() { this.run(); log(this.x); } async run() { await 0; this.x = n; } } return new A().x; });
test('private', 'undefined,undefined,1', log => { class A { #p; #get() { return this.#p; } get #g() { return this.x; } constructor() { log(this.#get()); log(this.#g); this.#p = n; this.x = this.#get(); } get g() { return this.#g; } } return new A().g; });

test('converted', 'NaN,false,NaN,x=undefined', log => {
  class A { constructor() { this.a = this + 1; this.b = this == 1; this.c = -this; this.x = n; } valueOf() { return this.x; } }
  class B { constructor() { this.a = `${this}`; this.x = n; } toString() { return `x=${this.x}`; } }
  const a = new A(); log(a.a); log(a.b); log(a.c);
  return new B().a;
});
test('compared', 'false,false,object,true,false,1', log => { class A { constructor(o) { log(this === o); log(this == null); log(typeof this); log(this instanceof A); log(!this); this.x = n; } } return new A({}).x; });
test('listed', 'y,false,{"y":1},{y x}', log => { class A { constructor() { this.y = 1; log(Object.keys(this).join('+')); log('x' in this); log(JSON.stringify(this)); this.x = n; } } return new A(); });
test('one of two objects', '4,undefined,1', log => { class A { constructor(o) { const t = o ?? this; log(t.x); this.x = n; } } new A({ x: 4 }); return new A().x; });
test('returned another', 'undefined,undefined,1', log => { class A { constructor(b) { this.y = n; if (b) return { x: 9 }; log(this.x); this.x = n; } } log(new A(true).y); return new A(false).x; });
test('deleted', 'undefined,2', log => { class A { constructor() { this.x = n; delete this.x; log(this.x); this.x = 2; } } return new A().x; });

if (failed) throw new Error(`${failed} failed`);
