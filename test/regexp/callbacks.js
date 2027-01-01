// what callbacks of replace see: strings they never look at aren't made, all others are
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': ' + JSON.stringify(got) + ' instead of ' + JSON.stringify(want));
};

for (const [ text, x ] of [ [ 'one-two-three', 'a' ], [ '\u014dne-two-three', '\u0101' ] ]) {
  const o = text[0];

  // the first argument unused
  check(text.replace(/-(.)/g, (m, c) => c.toUpperCase()), o + 'neTwoThree', 'second only');
  check(text.replace(/-(.)/g, (_, c, at) => c + at), o + 'net3wot7hree', 'second and third');
  check(text.replace(/-/g, (_, at) => at), o + 'ne3two7three', 'position only');
  check(text.replace(/-/g, (_, at, all) => all.length), o + 'ne13two13three', 'input only');
  check(text.replace(/-(.)(.)/g, (_, a, b) => b + a), o + 'newtohtree', 'two captures');
  check(text.replace(/-(?<first>.)/g, (_, c, at, all, groups) => groups.first + c), o + 'nettwotthree', 'groups');

  // nothing used
  check(text.replace(/-/g, () => x), o + 'ne' + x + 'two' + x + 'three', 'no params');
  check(text.replace(/-(.)/g, () => x), o + 'ne' + x + 'wo' + x + 'hree', 'no params, one capture');
  check(text.replace(/-(.)(.)/g, function () { return x; }), o + 'ne' + x + 'o' + x + 'ree', 'no params, two captures');
  check(text.replace(/-(?<a>.)/g, () => x), o + 'ne' + x + 'wo' + x + 'hree', 'no params, groups');

  // only the first used
  check(text.replace(/-(.)/g, m => m + m), o + 'ne-t-two-t-three', 'match only, one capture');
  check(text.replace(/-(.)(.)/g, m => m.length), o + 'ne3o3ree', 'match only, two captures');
  check(text.replace(/-(?<a>.)/g, m => '[' + m + ']'), o + 'ne[-t]wo[-t]hree', 'match only, groups');

  // the ways to the first argument that don't use its name
  check(text.replace(/-(.)/g, function () { return arguments[0].length; }), o + 'ne2wo2hree', 'arguments');
  check(text.replace(/-(.)/g, function (m) { return arguments.length; }), o + 'ne4wo4hree', 'number of arguments');
  check(text.replace(/-(.)/g, function (m, c) { return (() => arguments[0])(); }), text, 'arguments in an arrow function');
  check(text.replace(/-(.)/g, (...all) => all.length + all[0]), o + 'ne4-two4-three', 'rest');
  check(text.replace(/-(.)/g, (m, ...rest) => rest.length + rest[0]), o + 'ne3two3three', 'rest after the first');
  check(text.replace(/-(.)/g, ({ length }) => length), o + 'ne2wo2hree', 'pattern');
  check(text.replace(/-(.)/g, ([ , second ]) => second), o + 'netwothree', 'array pattern');
  check(text.replace(/-(.)/g, (m = 'missing') => m), text, 'default value');
  check(text.replace(/-(.)/g, (m, c, at, all, more = m) => more), text, 'in a default value');
  check(text.replace(/-(.)/g, (m, c) => { var m; return m; }), text, 'declared again');
  check(text.replace(/-(.)/g, function (m, c) { var m = m + c; return m; }), o + 'ne-ttwo-tthree', 'declared again with a value');
  check(text.replace(/-(.)/g, (m, c) => { function m() {} return typeof m; }), o + 'nefunctionwofunctionhree', 'function of the same name');
  check(text.replace(/-(.)/g, (m, c) => { { let m = c; return m; } }), o + 'netwothree', 'hidden by a block');
  check(text.replace(/-(.)/g, (m, c) => [ 1 ].map(() => m)[0]), text, 'in a closure');
  check(text.replace(/-(.)/g, (m, c) => eval('m')), text, 'in eval');
  check(text.replace(/-(.)/g, function (m, c) { return eval('arguments[0]'); }), text, 'arguments in eval');
  check(text.replace(/-(.)/g, function (m, c) { with ({ c: 'x' }) return m + c; }), o + 'ne-txwo-txhree', 'in with');
  check(text.replace(/-(.)/g, function (m, m) { return m; }), o + 'netwothree', 'two of the same name');
  check(text.replace(/-(.)/g, (m, c) => { m = c; return m; }), o + 'netwothree', 'only written');
  check(text.replace(/-(.)/g, (m, c) => Object.values({ m })[0]), text, 'shorthand property');
  check(text.replace(/-(.)/g, (m, c) => new (class { x = m; })().x), text, 'class field');
  check(text.replace(/-(.)/g, (m, c) => { m++; return m; }), o + 'neNaNwoNaNhree', 'increment');
  check(text.replace(/-(.)/g, (m, { q = m }) => q), text, 'in the default of a pattern');

  // callbacks that aren't written here
  const second = (m, c) => c;
  const bound = second.bind(null);
  const shifted = second.bind(null, 'other');
  check(text.replace(/-(.)/g, second), o + 'netwothree', 'variable');
  check(text.replace(/-(.)/g, bound), o + 'netwothree', 'bound');
  check(text.replace(/-(.)/g, shifted), text, 'bound with an argument');
  check(text.replace(/-(.)/g, String), text, 'String');
  check(text.replace(/-(.)/g, encodeURIComponent), text, 'builtin function');
  check(text.replace(/-(.)/g, { get(m, c) { return c; } }.get), o + 'netwothree', 'method');
  check(text.replace(/-(.)/g, class { static get(m) { return m; } }.get), text, 'static method');
  check(text.replace(/-/g, async m => 1), o + 'ne[object Promise]two[object Promise]three', 'async function');
  check(text.replace(/-/g, function* (m) {}), o + 'ne[object Generator]two[object Generator]three', 'generator');

  // one function for patterns with different captures
  const seen = [];
  const all = (m, a) => { seen.push(typeof m, typeof a); return ''; };
  const some = (m, a) => { seen.push(typeof a); return ''; };
  for (const re of [ /-/g, /-(.)/g, /-(.)(z)?/g, /-(z)?/g ]) { text.replace(re, all); text.replace(re, some); }
  check(seen.join(), [
    'string,number,string,number,number,number',
    'string,string,string,string,string,string',
    'string,string,string,string,string,string',
    'string,undefined,string,undefined,undefined,undefined'
  ].join(), 'types');
}

// other uses of a callback don't change what it gets
const plain = (m, c) => 'x';
check('a-b'.replace('-', plain) + 'a-b'.replaceAll('-', plain) + 'a-b'.replaceAll(/-/g, plain), 'axbaxbaxb', 'strings and replaceAll');
check('a-b'.replace(/-/, m => m + m) + 'a-b'.replaceAll(/-/g, m => m + m), 'a--ba--b', 'replaceAll with the match');

// groups with other letters in their names, and of an expression only known at run time
check('a-b'.replace(/-(?<é>.)/, (...all) => typeof all[4] + all[4].é), 'aobjectb', 'é');
for (const name of [ 'first', 'é' ]) {
  const re = new RegExp('(?<' + name + '>[a-z]+)' + String(Date.now()).slice(99), 'g');
  check('one-two'.replace(re, (...all) => typeof all[4] + all[4][name]), 'objectone-objecttwo', name + ' at run time');
}
