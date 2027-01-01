// objects lead to the function that made them, and that to what was added to it
const failed = [];
const same = (name, got, want) => {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
function Point(x) { this.x = x; }
Point.dimensions = 1;
Point.origin = new Point(0);
Point.of = x => new Point(x);
const point = Point.of(3);
same('read', [ point.constructor.dimensions, point.constructor === Point, Object.keys(point.constructor) ], [ 1, true, [ 'dimensions', 'origin', 'of' ] ]);
point.constructor.dimensions = 2;
point['constructor'].color = 'red';
same('written', [ Point.dimensions, Point.color, point.constructor.of(4).x ], [ 2, 'red', 4 ]);
function Derived() { return new.target?.label; }
Derived.label = 'a label';
same('new.target', [ typeof new Derived(), Derived.label ], [ 'object', 'a label' ]);
const Space = { Round: function () {}, n: 1 };
Space.Round.label = 'round';
same('in an object', [ new Space.Round().constructor.label, new Space.Round().constructor === Space.Round, Space.n ], [ 'round', true, 1 ]);

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
