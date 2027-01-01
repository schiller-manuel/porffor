// classes that inherit from those of another module: which functions this.name() can find goes across modules
import assert from 'node:assert';
import { Shape, Animal } from './modules/classes-a.mjs';
import * as all from './modules/classes-a.mjs';

class Circle extends Shape {
  constructor(size) { super('circle'); this.init(size); }
  area() { return this.size * this.size * 3; }
  text() { return `round ${super.text()}`; }
}
class Square extends all.Shape {
  init(size) { return super.init(size + 1); }
}
class Other { init() { return 'other'; } area() { return -1; } text() { return 'other'; } }
class More { init() { return 'more'; } area() { return -2; } text() { return 'more'; } }

assert.strictEqual(new Circle(2).text(), 'round circle 12');
assert.strictEqual(new Square('square').init(2).text(), 'square 9');
assert.strictEqual(new Shape('plain').init(3).text(), 'plain 9');
assert.deepStrictEqual([ new Other(), new More() ].map(x => [ x.init(), x.area(), x.text() ]), [ [ 'other', -1, 'other' ], [ 'more', -2, 'more' ] ]);

function Dog() { this.init.apply(this, arguments); }
Dog.prototype = Object.create(Animal.prototype);
Dog.prototype.init = function (name) { Animal.prototype.init.call(this, `dog ${name}`, 4); };

// what the other module does not know: a method of its class replaced from here
const before = [ new Dog('Rex').text(), new Animal('Bird', 2).text() ];
assert.deepStrictEqual(before, [ 'dog Rex on 4', 'Bird on 2' ]);
const old = Animal.prototype.init;
Animal.prototype.init = function (name, legs) { old.call(this, name.toUpperCase(), legs + 1); };
assert.deepStrictEqual([ new Dog('Rex').text(), new Animal('Bird', 2).text() ], [ 'DOG REX on 5', 'BIRD on 3' ]);
Shape.prototype.area = () => 7;
assert.strictEqual(new Shape('plain').init(3).text(), 'plain 7');
assert.strictEqual(new Circle(2).text(), 'round circle 12');
