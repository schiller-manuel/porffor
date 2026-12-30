// where a match can start is looked for 16 characters at a time, by its first characters and by what is in front of it
const cut = String(Date.now()).slice(99);
const eq = (a, b, what) => { if (a !== b) throw new Error(what + ': got ' + a + ', want ' + b); };

// what is almost a match at every distance in front of the match
const cases = [
  [ /\bvar\b/g, 'xvar 1var ', ' var', 'var' ],
  [ /\b:/g, ' :-:', 'k:', ':' ],
  [ /\B:/g, 'a:b:', '-:', ':' ],
  [ /(?<=[=(,])\w+/g, '= a, -b ', '(w1', 'w1' ],
  [ /(?<![.\w])if/g, '.if aif ', ' if', 'if' ],
  [ /(^|[^a-z])key/g, 'akey ', '-key', '-key' ],
  [ /^#+/gm, '- # ', '\n##', '##' ],
  [ /;$/gm, '; a', ' ;\n', ';' ],
  [ /'[^']*'|"[^"]*"/g, 'ab(', ' "it\'s"', '"it\'s"' ],
  [ /\/\/.*|\/\*[^]*?\*\/|#!/g, '/ * # ', ' /* / */', '/* / */' ],
  [ /=>|\?\.|\|\||&&/g, '= ? | > . & ', ' ?.', '?.' ],
  [ /[a-z]{2}@/g, 'a@ b@', ' xy@', 'xy@' ],
  [ /<\/script>/gi, '</scrip<script>', ' </ScRipt>', '</ScRipt>' ],
  [ /[\u0430-\u044f]\d/g, '\u0436 1', ' \u04361', '\u04361' ]
];
for (const [ regex, almost, end, found ] of cases) for (const behind of [ '', ' ', ' \u2603' ]) for (let n = 0; n < 40; n++) {
  const text = almost.repeat(40).slice(0, n) + end + behind + cut, at = n + end.indexOf(found), what = regex + ' in ' + JSON.stringify(text);
  // from the start, from the match itself, and from behind its first character
  for (const [ from, want ] of [ [ 0, at ], [ at, at ], [ at + 1, -1 ] ]) {
    regex.lastIndex = from;
    const m = regex.exec(text);
    eq(m ? m.index : -1, want, what + ' from ' + from);
    if (m) eq(m[0], found, what);
  }
}

// at the start of the text there is nothing in front
const all = (regex, text, want) => {
  for (const s of [ text + cut, text + ' \u2603' + cut ]) eq([ ...s.matchAll(regex) ].map(x => x.index + ':' + x[0]).join('|'), want, regex + ' in ' + JSON.stringify(s));
};
all(/(?:^|[^\\])a/g, 'a\\a-a ba', '0:a|3:-a|6:ba');
all(/(?<!b)a/g, 'aba ca', '0:a|5:a');
all(/^a|b$/gm, 'ab\nba\nab\n', '0:a|1:b|6:a|7:b');
all(/\ba|b\b/g, 'ab ba ab', '0:a|1:b|6:a|7:b');
all(/(?:^|,)"/g, '","a,","', '0:"|1:,"|4:,"|6:,"');
console.log('ok');
