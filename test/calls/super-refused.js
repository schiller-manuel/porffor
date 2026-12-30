// super() when what is above the class can also be an object that isn't a constructor
'use strict';
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + String(got) + ', want ' + String(want));
};
// only known at runtime, otherwise all of this happens while compiling
const id = process.argv.length > 100 ? 'E' : 'D';

// made only before that
{
  class A { constructor(id) { this.id = id; } }
  class Middle extends A { static label = 'M'; }
  class Dog extends Middle { }
  check(new Dog(id).id + Dog.label, 'DM', 'before');
  Object.setPrototypeOf(Dog, { label: 'L' });
  check(Dog.label, 'L', 'another parent');
}
{
  class A { constructor(id) { this.id = id; } static kind(x) { return 'kind' + this.label + x; } }
  class Dog extends A { static kind(x) { return 'dog' + super.kind(x); } }
  check(new Dog(id).id + Dog.kind(1), 'Ddogkindundefined1', 'static methods, before');
  Object.setPrototypeOf(Dog, { kind: x => 'two' + x, label: 'L' });
  check(Dog.kind(2) + Dog.label, 'dogtwo2L', 'static methods, another parent');
}
