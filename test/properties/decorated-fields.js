// @porf-only: Node doesn't know decorators yet
// classes with decorated members, whose constructors write what the fields declared
let failed = 0;
const same = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) { failed++; console.log(`${what}: ${JSON.stringify(got)} instead of ${JSON.stringify(want)}`); } };

const seen = [];
function note(value, { kind, name, addInitializer }) {
  seen.push(kind + ' ' + name);
  addInitializer(function () { seen.push('made ' + name); });
}
const twice = (value, context) => first => first * 2;

class Point {
  @note x = 1;
  @twice y = 2;
  z = 3;
  constructor(x, z) { this.x = x; this.y += 10; this.z = z; this.w = z + 1; }
  @note sum() { return this.x + this.y + this.z; }
}

const run = process.argv.length < 50;
const points = [];
for (let n = 0; n < 50; n++) points.push(new Point(run ? n : null, n * 2));
same('keys', Object.keys(points[7]), [ 'x', 'y', 'z', 'w' ]);
same('values', Object.values(points[7]), [ 7, 14, 14, 15 ]);
same('sum', points[9].sum(), 41);
same('decorated', seen.slice(0, 2), [ 'method sum', 'field x' ]);
same('made', seen.slice(2, 4).sort(), [ 'made sum', 'made x' ]);
if (!failed) console.log('ok');
if (failed) throw new Error(failed + ' failed');
