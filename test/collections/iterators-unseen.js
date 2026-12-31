// what iterators do changed through objects that aren't known to be their prototypes
const n = process.argv.length > 5 ? 2 : 1, S = Symbol.iterator, list = [ n, 2 ], text = 'ab' + n;
let failed = 0;
const check = (name, got, want) => { if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); } };

for (const [ name, of, p ] of [ [ 'list', list, JSON.parse('[1]').__proto__ ], [ 'text', text, Object.getPrototypeOf(Object(JSON.parse('"a"'))) ] ]) {
  const original = p[S], before = String(of[S]().next().value);
  if (n === 1) p[S] = function* () { yield 'mine'; };
  const got = [ before, list[S]().next().value, text[S]().next().value ].join();
  p[S] = original;
  check(name, got, name === 'list' ? '1,mine,a' : 'a,1,mine');
}
process.exit(failed);
