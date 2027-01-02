// without u and v } and ] are characters like others, and { is one where no quantifier can begin

let failed = 0;
const check = (name, got, want) => {
  if (got === want) return;
  failed++;
  console.log(name, 'gives', got, 'instead of', want);
};

const later = process.argv[9] ?? '';
const input = 'x{{name}}y {{ name }} {name} a{2} aa a{2,} a{,3} a{2,b} {1} [0] [a]] {{}} }{ {' + later;
const places = s => {
  const at = [];
  for (let i = input.indexOf(s); i !== -1; i = input.indexOf(s, i + s.length)) at.push(i);
  return at;
};

// what stands for itself is found where a text is, all at once and one by one
const texts = [ '{{name}}', '{{ name }}', '{name}', '}}', '}', ']', ']]', '0]', 'a]', '{', '{{', '{{}}', '}{', '} {', 'a{,3}', 'a{,', '{,', '{ ', '{n' ];
for (const text of texts) {
  const at = places(text), source = text + later;
  check(text + ' test', new RegExp(source).test(input), at.length > 0);
  check(text + ' exec', new RegExp(source).exec(input)?.index, at[0]);
  check(text + ' search', input.search(new RegExp(source)), at[0]);
  check(text + ' match', input.match(new RegExp(source, 'g'))?.length, at.length);
  check(text + ' split', input.split(new RegExp(source)).length, at.length + 1);
  check(text + ' replace', input.replace(new RegExp(source, 'g'), '<$&>'), input.split(text).join('<' + text + '>'));
  check(text + ' i', input.toUpperCase().search(new RegExp(source, 'i')), at[0]);
  check(text + ' wide', ('\u4e00' + input).search(new RegExp(source)), at[0] + 1);
  check(text + ' of wide', (input + '\u4e00').search(new RegExp((text + '\u4e00').slice(0, -1))), at[0]);
}

// and a quantifier stays one, or has nothing to repeat
const show = (source, flags) => {
  try { return String(input.match(new RegExp(source + later, flags))); } catch (e) { return e.name; }
};
check('a{2}', show('a{2}'), 'aa');
check('a{2,}', show('a{2,}'), 'aa');
check('a{1,2}', show(' a{1,2}'), ' a');
check('a{2', show('a{2'), 'a{2');
check('a{2,b}', show('a{2,b}'), 'a{2,b}');
check('{0}', show('{0}'), 'SyntaxError');
check('{1}', show('{1}'), 'SyntaxError');
check('{9}', show('{9}'), 'SyntaxError');
check('{1,}', show('{1,}'), 'SyntaxError');
check('{1,2}', show('x|{1,2}'), 'SyntaxError');
check('{1', show('{1'), '{1');
check('{a', show('\\{2}'), '{2}');
for (const flags of [ 'u', 'v' ]) for (const source of [ '{', '}', ']', '{{name}}', 'a{,3}', 'a]' ]) check(source + ' ' + flags, show(source, flags), 'SyntaxError');
check('\\{ u', show('\\{\\{name\\}\\}', 'u'), '{{name}}');

// the same as literals
check('literal {{name}}', input.replace(/{{name}}/g, '<$&>'), input.split('{{name}}').join('<{{name}}>'));
check('literal }', input.match(/}/g).length, places('}').length);
check('literal ]]', input.search(/]]/), places(']]')[0]);
check('literal {', input.split(/{/).length, places('{').length + 1);
check('literal {,', /a{,/.exec(input).index, places('a{,')[0]);
check('literal a{2}', /a{2}/.exec(input)[0], 'aa');
check('literal a{2', /a{2,b/.exec(input)[0], 'a{2,b');
check('split a{2}', input.split(/a{2}/).join('|'), input.split('aa').join('|'));
check('split a{2,}', input.split(/ a{2,} /).join('|'), input.split(' aa ').join('|'));
check('split {{name}}', input.split(/{{name}}/).join('|'), input.split('{{name}}').join('|'));
check('split ]]', input.split(/]]/).join('|'), input.split(']]').join('|'));
check('split \\{ u', input.split(/\{\{/u).join('|'), input.split('{{').join('|'));

console.log(failed ? failed + ' failed' : 'ok');
if (failed) throw new Error(failed + ' failed');
