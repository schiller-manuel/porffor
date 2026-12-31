// what functions have besides properties of their own, written under names only known at runtime
const said = [], say = (...x) => said.push(x.map(String).join(' '));
const times = process.argv.length > 9 ? 3 : 2, later = x => process.argv.length > 99 ? process.argv[99] : x;
const attempt = f => { try { f(); return 'nothing'; } catch (e) { return e.constructor.name; } };
const strict = (o, key, value) => { 'use strict'; o[key] = value; };
const sloppy = (o, key, value) => { o[key] = value; };
for (let i = 0; i < times; i++) {
  const plain = {};
  strict(plain, later('one'), 1); sloppy(plain, later('two'), 2);
  say(plain.one, plain.two);

  const f = function called(a, b) { return a; };
  say('function', attempt(() => strict(f, later('name'), 'x')), f.name, attempt(() => strict(f, later('length'), 9)), f.length, attempt(() => strict(f, later('mark'), 5)), f.mark);
  say('function', attempt(() => sloppy(f, later('name'), 'x')), f.name, attempt(() => sloppy(f, later('length'), 9)), f.length, attempt(() => sloppy(f, later('mark'), 6)), f.mark, f(3));

  const g = (a, b, c) => a;
  say('arrow', attempt(() => strict(g, later('name'), 'x')), g.name, attempt(() => strict(g, later('length'), 9)), g.length, attempt(() => strict(g, later('prototype'), 5)), g.prototype);
  say('arrow', attempt(() => sloppy(g, later('name'), 'x')), g.name, attempt(() => sloppy(g, later('length'), 9)), g.length, attempt(() => sloppy(g, later('prototype'), 6)), g.prototype, g(3));

  class Made { constructor(a) { this.a = a; } get() { return this.a; } }
  const first = Made.prototype;
  say('class', attempt(() => strict(Made, later('name'), 'x')), Made.name, attempt(() => strict(Made, later('length'), 9)), Made.length, attempt(() => strict(Made, later('prototype'), {})), Made.prototype === first, new Made(4).get());
  say('class', attempt(() => sloppy(Made, later('name'), 'x')), Made.name, attempt(() => sloppy(Made, later('length'), 9)), Made.length, attempt(() => sloppy(Made, later('prototype'), {})), Made.prototype === first, new Made(5).get());

  class Named { static name = 'mine'; static length = 7; static size = 1; }
  say('own ones', attempt(() => strict(Named, later('name'), 'x')), Named.name, attempt(() => strict(Named, later('length'), 9)), Named.length, attempt(() => strict(Named, later('size'), 2)), Named.size);
  say('own ones', attempt(() => sloppy(Named, later('name'), 'y')), Named.name, attempt(() => sloppy(Named, later('length'), 8)), Named.length, attempt(() => sloppy(Named, later('size'), 3)), Named.size);

  const known = function known(a) { return a; };
  say('known names', attempt(() => { 'use strict'; known.name = 'x'; }), known.name, attempt(() => { 'use strict'; known.length = 3; }), known.length, attempt(() => { known.name = 'x'; known.length = 5; }), known.name, known.length);
  class Fixed { static keep = 1; }
  const own = Fixed.prototype;
  say('known names', attempt(() => { 'use strict'; Fixed.prototype = {}; }), attempt(() => { Fixed.prototype = {}; }), Fixed.prototype === own, attempt(() => { 'use strict'; Fixed.name = 'x'; }), Fixed.name, attempt(() => { Fixed.name = 'x'; }), Fixed.name);

  const list = [ function first() {}, a => a, class Third {} ];
  for (const x of list) say(attempt(() => strict(x, later('name'), 'x')), attempt(() => sloppy(x, later('name'), 'x')), x.name, x.length);
  let sum = 0;
  for (const key of [ 'name', 'size', 'length' ]) { const h = function () {}; sloppy(h, key, 5); sum += h[key] === 5 ? 1 : 0; }
  say('listed', sum);
}

const want = [
  '1 2',
  'function TypeError called TypeError 2 nothing 5',
  'function nothing called nothing 2 nothing 6 3',
  'arrow TypeError g TypeError 3 nothing 5',
  'arrow nothing g nothing 3 nothing 6 3',
  'class TypeError Made TypeError 1 TypeError true 4',
  'class nothing Made nothing 1 nothing true 5',
  'own ones nothing x nothing 9 nothing 2',
  'own ones nothing y nothing 8 nothing 3',
  'known names TypeError known TypeError 1 nothing known 1',
  'known names TypeError nothing true TypeError Fixed nothing Fixed',
  'TypeError nothing first 0',
  'TypeError nothing  1',
  'TypeError nothing Third 0',
  'listed 1',
  '1 2',
  'function TypeError called TypeError 2 nothing 5',
  'function nothing called nothing 2 nothing 6 3',
  'arrow TypeError g TypeError 3 nothing 5',
  'arrow nothing g nothing 3 nothing 6 3',
  'class TypeError Made TypeError 1 TypeError true 4',
  'class nothing Made nothing 1 nothing true 5',
  'own ones nothing x nothing 9 nothing 2',
  'own ones nothing y nothing 8 nothing 3',
  'known names TypeError known TypeError 1 nothing known 1',
  'known names TypeError nothing true TypeError Fixed nothing Fixed',
  'TypeError nothing first 0',
  'TypeError nothing  1',
  'TypeError nothing Third 0',
  'listed 1'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
