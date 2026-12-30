// constructors that write through a setter, of classes whose prototype code for unknown names sees too
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const check = (name, got, want) => { if (got !== want) { failed++; console.log(`FAIL ${name}: ${got} instead of ${want}`); } };
{
  class C { constructor() { this.c = n; this.y = 'p'; } set y(x) { this.v = x; this.c++; } }
  const o = new C();
  check('setter', Object.keys(o).map(k => o[k]).join(), '2,p');
}
{
  class C { constructor() { this.c = n; this.y = 'p'; } set y(x) { this.v = x; this.c++; } get y() { return this.c; } }
  const o = new C();
  check('getter and setter', Object.keys(o).map(k => o[k]).join(), '2,p');
}
console.log(failed ? `${failed} failed` : 'ok');
if (failed) throw new Error(failed + ' failed');
