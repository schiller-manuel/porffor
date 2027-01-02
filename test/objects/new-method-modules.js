// constructors that leave the first fields to a method, with the constructor, the method and `new` in different modules
import { Shape, Color, Filled, klass, shape, make, replace } from './modules/made.js';
import * as made from './modules/made.js';

const check = (name, got, want) => {
  if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`);
};
class Same extends Shape {}
class Square extends Shape { init(a) { super.init(a, a); this.square = true; } }
class Other extends Shape { init(a) { this.other = a; } }
Filled.prototype.fill = function (a) { this.a = a; this.here = true; };
const Vector = klass();
Vector.prototype = { initialize(x, y) { this.x = x; this.y = y; } };

const checkAll = (i, shapeText) => {
  const list = [
    [ Shape, new Shape(i, 1), shapeText ], [ Shape, shape(i, 1), shapeText ], [ Shape, new made.Shape(i, 1), shapeText ], [ Shape, make(Shape, i, 1), shapeText ],
    [ Same, new Same(i, 1), shapeText ], [ Other, new Other(i), `{"other":${i}}` ], [ Other, make(Other, i), `{"other":${i}}` ],
    [ Color, new Color(i, 1), `{"r":${i},"g":1}` ], [ Color, new made.Color, '{"r":0}' ], [ Color, make(Color, i, 1), `{"r":${i},"g":1}` ],
    [ Filled, new Filled(i), `{"a":${i},"here":true}` ], [ Filled, make(Filled, i), `{"a":${i},"here":true}` ],
    [ Vector, new Vector(i, 1), `{"x":${i},"y":1}` ], [ Vector, make(Vector, i, 1), `{"x":${i},"y":1}` ]
  ];
  for (const [ C, o, want ] of list) {
    check(C.name, JSON.stringify(o), want);
    check(C.name + ': prototype', Object.getPrototypeOf(o), C.prototype);
  }
};
for (let i = 1; i < 20; i++) {
  checkAll(i, `{"a":${i},"b":1}`);
  check('square', JSON.stringify(new Square(i)), `{"a":${i},"b":${i},"square":true}`);
}
const old = Shape.prototype.init;
replace(Shape, 'init', function (a) { this.replaced = a; });
for (let i = 1; i < 20; i++) checkAll(i, `{"replaced":${i}}`);
Shape.prototype.init = old;
for (let i = 1; i < 20; i++) checkAll(i, `{"a":${i},"b":1}`);
Color.prototype = Vector.prototype;
for (let i = 1; i < 20; i++) check('prototype of another one', JSON.stringify([ new Color(i, 1), make(Color, i, 2), new Vector(i, 3) ]), `[{"x":${i},"y":1},{"x":${i},"y":2},{"x":${i},"y":3}]`);
console.log('ok');
