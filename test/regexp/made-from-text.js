// regexes made at run time from a text the program also has as a literal use the literal's matcher

const same = (a, b, what) => {
  if (a !== b) throw new Error(what + ': ' + String(a) + ' instead of ' + String(b));
};
const show = m => m === null ? 'null' : m.index + ':' + m.map(x => x === undefined ? '-' : x).join('|') + (m.groups ? ' ' + JSON.stringify(m.groups) : '');
const hidden = x => [ x, 1 ][Date.now() > 0 ? 0 : 1];

const literals = [ /(\w+)-(\d+)/, /(?<key>[a-z]+)=(?<value>"[^"]*"|\S+)/, /^\s*(?:#|\/\/)(.*)$/m, /a.c/s, /ab/i, /b+/y, /é+/, /[Ā-ſ]+/, /😀/, /(?:)/, /(a)|(b)/g, /\?\?\\"'/ ];
const inputs = [ 'on foo-12 and bar-3', 'x key="a b" k=v', 'code\n  # note\n// more', 'a\nc', 'xABab', 'bbb abb', 'caféé', 'xĀāē', 'a😀b', '', 'zba', 'is it ??\\"\' or' ];

for (let i = 0; i < literals.length; i++) {
  const literal = literals[i];
  for (const input of [ ...inputs, ...inputs.map(x => x + 'Ω') ]) for (const extra of [ '', 'g', 'd' ]) {
    if (literal.flags.includes(extra) && extra !== '') continue;
    const text = hidden(literal.source), flags = hidden(literal.flags.replace('g', '') + extra);
    literal.lastIndex = 0;
    const wanted = show(literal.exec(input));
    const made = new RegExp(text === '(?:)' ? '' : text, flags);
    same(made.source, literal.source, 'source');
    same(show(made.exec(input)), wanted, `${literal} with ${flags} on ${input}`);
    same(made.lastIndex > 0, extra === 'g' || flags.includes('y') ? wanted !== 'null' && !wanted.startsWith('0:') || (wanted !== 'null' && made.lastIndex > 0) : false, `lastIndex of ${literal} ${flags}`);
    // built from pieces, so it is another string
    const half = text.length >> 1;
    same(show(RegExp(text.slice(0, half) + text.slice(half), flags).exec(input)), wanted, `pieces of ${literal} on ${input}`);
    // a two-byte string with the same characters
    same(show(RegExp((text + 'Ω').slice(0, -1), flags).exec(input)), wanted, `wide ${literal} on ${input}`);
  }
}

// other flags are another regex
same(show(new RegExp(hidden('ab'), 'g').exec('xABab')), '3:ab', 'without i');
same(show(new RegExp(hidden('a.c')).exec('a\nc')), 'null', 'without s');
same(show(new RegExp(hidden(/ab/i), 'm').exec('xABab')), '3:ab', 'copy without i');
same(show(new RegExp(hidden(/AB/), 'i').exec('xab')), '1:ab', 'copy with i');
same(show(new RegExp(hidden('ab') + 'c').exec('xABabc')), '3:abc', 'longer text');

// compile, replace, match and split with texts
const changed = /x/;
changed.compile(hidden('(\\w+)-(\\d+)'), 'g');
same('foo-12 bar-3'.replace(changed, '$2-$1'), '12-foo 3-bar', 'compile');
same('foo-12 bar-3'.match(hidden('(\\w+)-(\\d+)')).length, 3, 'match with a text');
same([ ...'zba'.matchAll(hidden('(a)|(b)')) ].map(show).join(), '1:b|-|b,2:a|a|-', 'matchAll with a text');

for (const wrong of [ '(', '[b-a]', 'a**', '\\', '(?<n>a)(?<n>b)' ]) {
  let e = null;
  try { new RegExp(hidden(wrong)); } catch (x) { e = x; }
  same(e instanceof SyntaxError, true, 'throws for ' + wrong);
}
same(show(RegExp(hidden('ab'), 'i').exec('xAB')), '1:AB', 'after errors');

console.log('ok');
