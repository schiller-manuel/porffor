// with v and i every set has all cases of its characters before it is negated, intersected or subtracted
'use strict';

// not known when the program is compiled, so the library's matcher runs them
const cut = String(Date.now()).slice(99);
const letters = [ ...('1-aBkK\u212asS\u017f\xdf\u1e9e\xff\u0178\u{1F600}' + cut) ];
const words = [ 'ka', 'KA', '\u212aA', 'kab', 'KAB', 'Kb', 'ss', 'SSa', '\u017f\u017fA', 'ab', 'AB', 'cd', 'CD' ].map(x => x + cut);
const check = (got, want, what) => { if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`); };
const taken = re => letters.filter(x => re.test(x)).join('');
const lengths = re => words.map(x => re.exec(x)?.[0].length ?? '-').join('');

const all = '1-aBkK\u212asS\u017f\xdf\u1e9e\xff\u0178\u{1F600}';
const none = '1-\u{1F600}';
const without = (...some) => [ ...all ].filter(x => !some.includes(x)).join('');
const k = [ 'k', 'K', '\u212a' ], s = [ 's', 'S', '\u017f' ], sharp = [ '\xdf', '\u1e9e' ];
for (const [ source, want ] of [
  [ '\\P{Lu}', none ], [ '[\\P{Lu}]', none ], [ '[^\\p{Lu}]', none ], [ '[^\\P{Lu}]', without('1', '-', '\u{1F600}') ],
  [ '\\P{Changes_When_Lowercased}', none ], [ '[^\\P{CWL}]', without('1', '-', '\u{1F600}') ],
  [ '[\\P{Lu}&&\\w]', '1' ], [ '[\\w--\\P{Lu}]', 'aBkK\u212asS\u017f' ],
  [ '[\\p{Lu}&&\\p{Ll}]', without('1', '-', '\u{1F600}') ], [ '[\\p{L}--\\p{Lu}]', '' ],
  [ '[a&&A]', 'a' ], [ '[[a-z]--[B-Z]]', 'a' ],
  [ '[\\w--k]', '1aBsS\u017f' ], [ '[\\w--\\u212a]', '1aBsS\u017f' ], [ '[\\w--\\u017f]', '1aBkK\u212a' ], [ '[^[\\w--k]]', '-kK\u212a\xdf\u1e9e\xff\u0178\u{1F600}' ],
  [ '[\\W--\\u017f]', '-\xdf\u1e9e\xff\u0178\u{1F600}' ], [ '[\\D--\\xdf]', without('1', ...sharp) ], [ '[[^a]--\\xdf]', without('a', ...sharp) ],
  [ '[\\p{Any}--k]', without(...k) ], [ '[[\\d\\D]--[\\xdfS]]', without(...s, ...sharp) ], [ '[[\\0-\\u{10ffff}]--[^\\u1e9eb]]', 'B\xdf\u1e9e' ], [ '[^\\0-\\u{10ffff}]', '' ],
  [ '(?-i:[\\P{Lu}&&\\w])', '1aks' ], [ '(?-i:[\\w--k])', '1aBKsS' ]
]) check(taken(new RegExp('^' + source + '$' + cut, 'iv')), want, source);
check(taken(new RegExp('^(?i:[\\P{Lu}&&\\w])$' + cut, 'v')), '1', 'i for a group');
check(taken(new RegExp('^(?i:[\\w--k])$' + cut, 'v')), '1aBsS\u017f', 'i for a group');
check(taken(new RegExp('^(?i:\\P{Lu})$' + cut, 'v')), none, 'i for a group');

// strings in sets are the same in all cases, and the longest is tried first
for (const [ source, folded, exact ] of [
  [ '[\\q{ka|Kab}]', '22233--------', '2--2---------' ],
  [ '[\\q{ka|Kab|KA}]', '22233--------', '22-22--------' ],
  [ '[\\q{ss|Ssa}]', '------233----', '------2------' ],
  [ '[\\q{KA|kb}--\\q{ka}]', '-----2-------', '-2--2--------' ],
  [ '[\\q{KA|kb}&&\\q{ka}]', '22222--------', '-------------' ],
  [ '[\\q{ab|cd}--\\q{AB}]', '-----------22', '---------2-2-' ]
]) {
  check(lengths(new RegExp('^' + source + cut, 'iv')), folded, source);
  check(lengths(new RegExp('^' + source + cut, 'v')), exact, source);
}

// the same with expressions that are written down
check(taken(/^\P{Lu}$/iv), none, 'literal');
check(taken(/^[^\P{Lu}]$/iv), without('1', '-', '\u{1F600}'), 'literal');
check(taken(/^[\P{Lu}&&\w]$/iv), '1', 'literal');
check(taken(/^[\w--\u212a]$/iv), '1aBsS\u017f', 'literal');
check(taken(/^[\p{Any}--k]$/iv), without(...k), 'literal');
check(lengths(/^[\q{ka|Kab}]/iv), '22233--------', 'literal');
check(lengths(/^[\q{KA|kb}--\q{ka}]/iv), '-----2-------', 'literal');
console.log('ok');
