// functions read by a name only known when the program runs, given to each other: to the analysis each can be any method
// the language gives to all values, and call itself with what it got
const check = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`);
};
const key = process.argv[1], plain = {}, parsed = JSON.parse('{}');
const inPlain = x => { plain[key] = x; return plain[key]; };
const inParsed = x => { parsed[key] = x; return parsed[key]; };
for (const any of [ inPlain, inParsed ]) {
  const twice = any((f, x) => f(f(x))), next = any(x => x + 1);
  check(twice(next, 1), 3, 'a function');
  check(twice(any(list => list.concat(next(list.length))), [ 7 ]).join(), '7,2,3', 'lists');
  check(twice(any(f => x => f(f(x))), next)(0), 4, 'of functions');
  check([ 3, 4 ].map(any(String)).map(any(Number)).map(next).join(), '4,5', 'of the language');
}
