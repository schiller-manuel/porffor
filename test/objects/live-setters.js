// setters of classes made in a function, that use its variables
let failed = 0;
const n = process.argv.length > 99 ? 2 : 1;
const test = (name, want, fn) => {
  const out = [];
  const log = v => out.push(String(v));
  try { log(fn(log)); } catch (e) { out.push('! ' + e.name); }
  if (out.join() !== want) { failed++; console.log(`${name}: got ${out.join()}, want ${want}`); }
};

test('only set', '1', log => { let got; class A { constructor() { this.s = n; } set s(v) { got = v; } } new A(); return got; });
test('set later', '1,5,5', log => { class A { set s(v) { log(v); this.t = v; } } const a = new A(); a.s = n; a.s = 5; return a.t; });
test('of the parent', '3,3', log => { class A { set s(v) { log(v); this.t = v; } } class B extends A { constructor() { super(); this.s = n + 2; } } return new B().t; });
test('of two classes', 'a1,b2,2', log => {
  const make = tag => class { set s(v) { log(tag + v); this.t = v; } };
  const A = make('a'), B = make('b'), a = new A(), b = new B();
  a.s = n; b.s = n + 1;
  return b.t;
});
test('with a getter', '1,2', log => { let kept = 0; class A { get s() { return kept; } set s(v) { kept = v; } } const a = new A(); a.s = n; log(a.s); a.s++; return a.s; });
test('defined later', '1', log => { let kept = 0; class A {} Object.defineProperty(A.prototype, 's', { set(v) { kept = v; } }); new A().s = n; return kept; });
test('behind a field', '9,undefined', log => { class A { set s(v) { log('set'); } } class B extends A { s = 9; } const b = new B(); log(b.s); return Object.getPrototypeOf(b).s; });

if (failed) throw new Error(`${failed} failed`);
