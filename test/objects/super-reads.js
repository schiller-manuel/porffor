// super.name reads from the prototype there is at that time, also when all it can give is one known value
const said = [], say = (...x) => said.push(x.map(String).join(' ')), often = process.argv.length < 99;
const tried = f => { try { return f(); } catch (e) { return e.name; } };

const gone = { __proto__: { x: 1, f() { return 'f'; } }, m() { return super.x; }, k(k) { return super[k]; }, f() { return super.f(); }, has() { return super.x === undefined; } };
say(gone.m(), gone.k('x'), gone.f(), gone.has());
if (often) Object.setPrototypeOf(gone, null);
for (const f of [ () => gone.m(), () => gone.k('x'), () => gone.f(), () => gone.has() ]) say(tried(f));

const never = { __proto__: null, m() { return super.x; }, unused() { super.x; return 'no error'; } };
say(tried(() => never.m()), tried(() => never.unused()));

const other = { __proto__: { x: 1 }, m() { return super.x; }, y() { return super.y; } };
say(other.m(), other.y());
if (often) Object.setPrototypeOf(other, { y: 2 });
say(other.m(), other.y());

class A { static x = 1; x() { return 'A'; } }
class B extends A { static m() { return super.x; } x() { return super.x(); } }
say(B.m(), new B().x());
if (often) { Object.setPrototypeOf(B, null); Object.setPrototypeOf(B.prototype, null); }
say(tried(() => A.prototype.constructor.x), tried(() => Reflect.apply(Object.getOwnPropertyDescriptor(B, 'm').value, B, [])), tried(() => new B().x()));

const want = [
  '1 1 f false',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError',
  'TypeError TypeError',
  '1 undefined',
  'undefined 2',
  '1 A',
  '1 TypeError TypeError'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
