// the search for a match skips blocks of the input and looks for the rarest unit of a match, not always the first:
// a match at every place of one-byte and two-byte strings of many lengths, and the same without one unit of it
const same = (got, want, what) => {
  if (got !== want) throw new Error(what + ': got ' + got + ', want ' + want);
};

const cases = [
  [ /a/, 'a' ], [ /k/i, 'K' ], [ /k/i, 'k' ], [ /-\d/, '-1' ], [ /\d\d-\d/, '12-3' ], [ /[a-f]{4}@/, 'abcd@' ],
  [ /[xy]q{2}[0-5]/, 'yqq3' ], [ /"[^"]*"/, '"b"' ], [ /(ac|bc)_/, 'bc_' ], [ /ab?c?Q/i, 'acq' ],
  [ /[\u0141-\u0150]a-/, '\u0141a-' ], [ /é\u0160+/, 'é\u0160' ], [ /[\u0160x]\u0141?!/, '\u0160!' ]
];
// the match starts after the first unit of these
const inner = [ [ /\ba(?=!)/, ' a!', 'a' ], [ /(?<=#)k/i, '#K', 'K' ], [ /(?!#)[#;]\b/, '#;a', ';' ] ];

for (const fill of [ 'z', '\u0162', '\u6b00' ]) {
  for (let n = 0; n < 40; n++) {
    for (let at = 0; at <= n; at += n < 20 ? 1 : 3) {
      const left = fill.repeat(at), right = fill.repeat(n - at);
      for (const [ re, text ] of cases) {
        const input = left + text + right, m = re.exec(input), what = re + ' on ' + JSON.stringify(input);
        same(m?.index, at, what);
        same(m[0], text, what);
        same(re.exec(left + text.slice(0, -1) + right), null, what + ' without its end');
        same(re.exec(left + text.slice(1) + right), null, what + ' without its start');
      }

      for (const [ re, text, match ] of inner) {
        const input = left + text + right, m = re.exec(input), what = re + ' on ' + JSON.stringify(input);
        same(m?.index, at + 1, what);
        same(m[0], match, what);
      }
    }

    // can be empty, at the end
    const input = fill.repeat(n);
    for (const tail of [ '', 'k', 'kkk' ]) {
      const what = ' on ' + JSON.stringify(input + tail);
      same(/k*$/.exec(input + tail).index, n, 'k*$' + what);
      same(/K*$/i.exec(input + tail).index, n, 'K*$' + what);
      same(/k|$/.exec(input + tail).index, n, 'k|$' + what);
    }
  }
}

// runs that usually go on for long are skipped in blocks too: every length and start in a block, with and without their end
for (const fill of [ 'z', '\u0162', '\u6b00' ]) {
  for (let n = 0; n < 40; n++) {
    const run = fill.repeat(n);
    for (let at = 0; at < 16; at++) {
      const left = '-'.repeat(at);
      const check = (re, open, inside, close, right) => {
        const input = left + open + inside + close + right, m = re.exec(input), what = re + ' on ' + JSON.stringify(input);
        same(m?.index, at, what);
        same(m[0], open + inside + close, what);
      };
      const none = (re, text) => same(re.exec(left + text), null, re + ' on ' + JSON.stringify(left + text));

      check(/"[^"]*"/, '"', run, '"', '"');
      none(/"[^"]*"/, '"' + run);
      check(/#.*/, '#', run, '', '\n' + run);
      check(/#[^\0]*/, '#', run, '', '');
      check(/#.*;/, '#', run + ';' + run, ';', run);
      none(/#.*;/, '#' + run + '\n;');
      check(/<(?:[^>]*)>=/, '<', run, '>=', '>=');
      none(/<(?:[^>]*)>=/, '<' + run + '>' + run);
      check(/"[^"]{0,20}/, '"', run.slice(0, 20), '', run.slice(20));
      check(/'[^'\n]*?'/, '\'', run, '\'', '\'');
      none(/'[^'\n]*?'/, '\'' + run + '\n\'');
      check(/\/\*[\s\S]*?\*\//, '/*', run + '*' + run, '*/', '*/');
      none(/\/\*[\s\S]*?\*\//, '/*' + run + '*');
      check(/\/\/.*?$/m, '//', run, '', '\n//');
      check(/<!--[^]*?-->/, '<!--', run + '-->'.slice(0, n % 3), '-->', '');

      // starts of lines
      const lines = left + '\n' + run + '\nk' + run + '\n';
      same(/^k/m.exec(lines).index, at + n + 2, '^k with m on ' + JSON.stringify(lines));
      same(lines.match(/^.*$/gm).join('|'), left + '|' + run + '|k' + run + '|', '^.*$ with g and m on ' + JSON.stringify(lines));
      same(/^#/m.exec(lines), null, '^# with m on ' + JSON.stringify(lines));
    }
  }
}
