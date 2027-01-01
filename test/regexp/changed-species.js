// split, replaceAll and matchAll look at more than their method: the constructor and its species, flags and Symbol.match

const check = (what, actual, expected) => {
  if (actual !== expected) throw new Error(what + ': ' + actual + ' instead of ' + expected);
};
const proto = RegExp.prototype;
const original = (object, key) => Object.getOwnPropertyDescriptor(object, key);
const constructorOf = original(proto, 'constructor');
const speciesOf = original(RegExp, Symbol.species);
const flagsOf = original(proto, 'flags');
const matchOf = original(proto, Symbol.match);

const split = (text, regex, limit) => text.split(regex, limit).join('|');
const all = (text, regex) => {
  const found = [];
  for (const m of text.matchAll(regex)) found.push(m[0] + '@' + m.index);
  return found.join(' ');
};
const thrown = run => {
  try {
    return 'returned ' + run();
  } catch (e) {
    return e.constructor.name;
  }
};

const unchanged = when => {
  check(when + ', split', split('a, b,c', /,\s*/), 'a|b|c');
  check(when + ', split with a limit', split('a, b,c', /,\s*/, 2), 'a|b');
  check(when + ', split with captures', split('a1b22c', /(\d)+/), 'a|1|b|2|c');
  check(when + ', split of an empty string', split('', /,/) + split('', /x*/), '');
  check(when + ', sticky split', split('a,b', /,/y), 'a|b');
  check(when + ', replaceAll', 'a1b22c'.replaceAll(/\d/g, '<$&>'), 'a<1>b<2><2>c');
  check(when + ', replaceAll with a function', 'a1b22c'.replaceAll(/\d/g, d => d * 2), 'a2b44c');
  check(when + ', replaceAll without g', thrown(() => 'a1'.replaceAll(/\d/, 'x')), 'TypeError');
  check(when + ', matchAll', all('a1b22c', /\d+/g), '1@1 22@3');
  check(when + ', matchAll with empty matches', all('ab1', /\d*/g), '@0 @1 1@2 @3');
  check(when + ', matchAll without g', thrown(() => 'a1'.matchAll(/\d/)), 'TypeError');
};

for (let round = 0; round < 2; round++) {
  unchanged('round ' + round);

  // a species that notes how it is called
  const calls = [];
  const Other = function (pattern, flags) {
    calls.push(String(pattern) + ' ' + flags);
    return new RegExp('b', flags);
  };
  const useOther = when => {
    calls.length = 0;
    check(when + ', split', split('a,b,c', /,/), 'a,|,c');
    check(when + ', matchAll', all('a,b,c', /,/g), 'b@2');
    check(when + ', calls', calls.join(';'), '/,/ y;/,/g g');
  };

  Object.defineProperty(RegExp, Symbol.species, { get: () => Other, configurable: true });
  useOther('species getter');
  Object.defineProperty(RegExp, Symbol.species, { value: Other, writable: true, configurable: true });
  useOther('species value');
  Object.defineProperty(RegExp, Symbol.species, { value: null, writable: true, configurable: true });
  unchanged('species null');
  delete RegExp[Symbol.species];
  unchanged('no species');
  Object.defineProperty(RegExp, Symbol.species, speciesOf);
  unchanged('species put back');

  const Holder = function () {};
  Holder[Symbol.species] = Other;
  proto.constructor = Holder;
  useOther('constructor');
  proto.constructor = undefined;
  unchanged('constructor undefined');
  proto.constructor = 5;
  check('constructor 5, split', thrown(() => split('a,b', /,/)), 'TypeError');
  check('constructor 5, matchAll', thrown(() => all('a,b', /,/g)), 'TypeError');
  delete proto.constructor;
  // now it is Object, which has no species
  unchanged('no constructor');
  Object.defineProperty(proto, 'constructor', { get: () => Holder, configurable: true });
  useOther('constructor getter');
  Object.defineProperty(proto, 'constructor', constructorOf);
  unchanged('constructor put back');

  // the constructor of one regex
  const own = /,/g;
  own.constructor = Holder;
  calls.length = 0;
  check('own constructor, split', split('a,b,c', own), 'a,|,c');
  check('own constructor, matchAll', all('a,b,c', own), 'b@2');
  check('own constructor, calls', calls.join(';'), '/,/g gy;/,/g g');

  let flags = '';
  let reads = 0;
  Object.defineProperty(proto, 'flags', { get() { reads++; return flags; }, configurable: true });
  check('flags without g, replaceAll', thrown(() => 'a1'.replaceAll(/\d/g, 'x')), 'TypeError');
  check('flags without g, matchAll', thrown(() => 'a1'.matchAll(/\d/g)), 'TypeError');
  flags = 'g';
  check('flags with g, matchAll', all('a1b2', /\d/), '1@1 2@3');
  check('reads of flags', reads, 4);
  flags = 'gi';
  check('flags with i, matchAll', all('aXbxc', /x/g), 'X@1 x@3');
  Object.defineProperty(proto, 'flags', flagsOf);
  unchanged('flags put back');

  // not a regex for replaceAll and matchAll any more, so flags don't matter
  Object.defineProperty(proto, Symbol.match, { value: false, writable: true, configurable: true });
  check('no Symbol.match, replaceAll', 'a1b2'.replaceAll(/\d/, 'x'), 'axb2');
  check('no Symbol.match, matchAll', all('a1b2', /\d/), '1@1');
  Object.defineProperty(proto, Symbol.match, matchOf);
  unchanged('Symbol.match put back');

  proto.extra = 1;
  RegExp.extra = 1;
  unchanged('more properties');
  delete proto.extra;
  delete RegExp.extra;
  unchanged('properties removed');
}
