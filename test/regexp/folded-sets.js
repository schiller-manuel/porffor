// with v and i every set is closed under folding before it is negated, intersected or subtracted
'use strict';

// a text that isn't known when the program is compiled, so the interpreter runs it
const end = [ '(?:)', '' ][Date.now() > 0 ? 0 : 1];

for (const [ source, yes, no ] of [
  [ '\\P{Lu}', '1-', 'aB' ], [ '[^\\P{Lu}]', 'aB', '1-' ], [ '[\\p{Lu}&&\\p{Ll}]', 'aB\u01c5', '1' ], [ '[\\p{L}--\\p{Lu}]', 'ªº', 'aB' ], [ '[a&&A]', 'aA', 'b' ], [ '[[a-z]--[B-Z]]', 'aA', 'bZ' ], [ '[\\w--k]', 'aS\u017f', 'kK\u212a' ], [ '[\\q{k|ab}--K]', '', 'kK' ]
]) {
  const re = new RegExp('^' + source + '$' + end, 'iv');
  for (const x of yes) if (!re.test(x)) throw new Error(`${re} doesn't match ${x}`);
  for (const x of no) if (re.test(x)) throw new Error(`${re} matches ${x}`);
}
if (new RegExp('[\\q{ab|cd}--\\q{AB}]' + end, 'iv').exec('abCD')[0] !== 'CD') throw new Error('strings are compared without folding');
console.log('ok');
