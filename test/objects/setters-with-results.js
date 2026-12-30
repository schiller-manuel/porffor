// setters that give something back, which nobody gets
const said = [], log = (...x) => said.push(x.join(' '));
const many = [ 1, 7, 3, process.argv.length ];
let last = '', count = 0;
const note = x => { last += x; count++; };

class A {
  #x = 1;
  set x(v) { if (v === 7) { note('seven'); return 7; } for (let i = 0; i < 3; i++) { this.#x += v; note(i); } return this.#x; }
  get x() { return this.#x; }
  static #n = 0;
  static set n(v) { for (let i = 0; i < v; i++) note('n'); return A.#n = v; }
  static get n() { return A.#n; }
}
class B extends A { set y(v) { for (let i = 0; i < 2; i++) note('y'); return super.x = v; } }
const a = new A(), b = new B();
for (const n of many) { a.x = n; b.y = n; A.n = 2; log(a.x, b.x, A.n, last, count); last = ''; }

// of literals, one for each call
const make = n => ({ v: n, set twice(x) { this.v = x * 2; for (let i = 0; i < 2; i++) note('t'); return this.v + x; }, get twice() { return this.v; } });
const c = make(1), d = make(2);
for (const n of many) { c.twice = n; d.twice = c.twice; log(c.v, d.v, count); }

{ // two pairs made at runtime
  let s1 = 'a', s2 = 'b', s3 = 'c' + (process.argv[5] ?? ''), o;
  const set = () => { o = { get foo() { return s1; }, set foo(x) { return s2 = s3; }, get bar() { return s3; }, set bar(x) { s3 = x; } }; };
  set();
  o.foo = 10;
  log(s1, s2, s3);
  o.bar = 'd';
  log(s2, s3, o.bar, o.foo = 5);
}

const want = [
  '4 4 2 012yy012nn 10',
  '4 4 2 sevenyysevennn 16',
  '13 13 2 012yy012nn 26',
  '19 19 2 012yy012nn 36',
  '2 4 40',
  '14 28 44',
  '6 12 48',
  '4 8 52',
  'a c c',
  'c d d 5'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
