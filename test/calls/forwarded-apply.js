// this.f.apply(this, arguments) where not every apply is the one of functions
const expect = (got, want) => {
  if (got !== want) throw new Error(`${got} instead of ${want}`);
};
class Box {
  constructor(f) { this.f = f; }
  run() { return this.f.apply(this, arguments); }
  self() { const self = this; return self.f.apply(self, arguments); }
  before() { const n = arguments.length; return n + this.f.apply(this, arguments); }
  twice() { const first = this.f.apply(this, arguments); return first + this.f.apply(this, arguments); }
}
class Inherits extends Box { f() {} }
delete Inherits.prototype.f;
Box.prototype.f = (...args) => args.length;
const key = [ 'app', 'ly' ].join('');
const plain = new Box((a, b) => a + b);
const other = new Box({ [key](self, args) { args[0]++; return self === other ? args.length * 10 + args[0] : -1; } });
const reflect = new Box({});
reflect.f = Reflect;
const own = new Box(() => 'function');
own.f[key] = (self, args) => 'own' + args.length;
for (let i = 0; i < 20; i++) {
  expect(plain.run(1, 2), 3);
  expect(plain.twice(1, 2), 6);
  expect(other.run(1, 2, 3, 4, 5), 52);
  expect(other.twice(1, 2), 22 + 23);
  expect(other.self(1, 2, 3), 32);
  expect(other.before(1, 2, 3), 35);
}
let thrown = 0;
try { reflect.run(1); } catch (e) { if (e instanceof TypeError) thrown++; }
try { new Box({ [key]: 5 }).run(1); } catch (e) { if (e instanceof TypeError) thrown++; }
expect(thrown, 2);
