const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const given = { a: 1 };
class Z extends Object { constructor(...a) { super(...a); this.z = 1; } }
class Y extends Object {}
class W extends Object { constructor(x) { super(x); } }
function F(x) { return Reflect.construct(Object, [ x ], new.target); }
const late = process.argv.length > 100 ? null : given;
for (const x of [ given, late, 5, 'text', null, undefined, [ 1 ] ]) {
  for (const C of [ Z, Y, W, F ]) {
    const o = new C(x);
    say(C.name, o === x, typeof o, Object.getPrototypeOf(o) === C.prototype, Object.keys(o).join(), o.a);
  }
  say(new Object(x) === x, Object(x) === x, typeof new Object(x));
}
say(Object.keys(given).join());

const want = [
  'Z false object true z undefined',
  'Y false object true  undefined',
  'W false object true  undefined',
  'F false object true  undefined',
  'true true object',
  'Z false object true z undefined',
  'Y false object true  undefined',
  'W false object true  undefined',
  'F false object true  undefined',
  'true true object',
  'Z false object true z undefined',
  'Y false object true  undefined',
  'W false object true  undefined',
  'F false object true  undefined',
  'false false object',
  'Z false object true z undefined',
  'Y false object true  undefined',
  'W false object true  undefined',
  'F false object true  undefined',
  'false false object',
  'Z false object true z undefined',
  'Y false object true  undefined',
  'W false object true  undefined',
  'F false object true  undefined',
  'false false object',
  'Z false object true z undefined',
  'Y false object true  undefined',
  'W false object true  undefined',
  'F false object true  undefined',
  'false false object',
  'Z false object true z undefined',
  'Y false object true  undefined',
  'W false object true  undefined',
  'F false object true  undefined',
  'true true object',
  'a'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
