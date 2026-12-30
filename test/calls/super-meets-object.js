// super() that meets an object that isn't a constructor
'use strict';
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
// only known at runtime, otherwise all of this happens while compiling
const one = process.argv.length > 100 ? 2 : 1;

{
  class A { constructor(id) { this.id = id; } }
  class Dog extends A { constructor(id) { super(id + 1); this.own = true; } }
  const make = id => { try { return new Dog(id).id; } catch (e) { return e.constructor === TypeError; } };
  check(make(one), 2, 'made');
  Object.setPrototypeOf(Dog, { label: 'L' });
  check(make(one), true, 'a plain object above it');
  Object.setPrototypeOf(Dog, A);
  check(make(3), 4, 'put back');
}
{
  class A { constructor(id) { this.id = id; this.made = this.name(0); } name(x) { return 'a' + this.id + x; } }
  class Middle extends A { static label = 'M'; }
  class Dog extends Middle { name(x) { return 'dog' + super.name(x); } }
  class Cat extends Middle { constructor(id) { super(id + 1); this.own = true; } }
  const d = new Dog(one), c = new Cat(one);
  check(d.made + c.made + c.own, 'doga10a20true', 'several classes');
  for (const C of [ Dog, Cat ]) {
    Object.setPrototypeOf(C, { label: 'L' });
    let error;
    try { new C(5); } catch (e) { error = e; }
    check(error?.constructor, TypeError, 'a plain object above ' + C.name);
    Object.setPrototypeOf(C, Middle);
    check(C.label + new C('5').id, C === Dog ? 'M5' : 'M51', C.name + ' put back');
  }
}
