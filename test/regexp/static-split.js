// split looks for no match at the end of the text, and for none once its list is full: RegExp.lastMatch and co stay with the last one before that
const check = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`);
};
const wide = s => ('\u1234' + s).slice(1);
const before = () => /(k)ept/.exec('- kept');
const last = () => `${RegExp.leftContext}|${RegExp.lastMatch}|${RegExp.rightContext}|${RegExp.$1}`;

// text, limit, parts, what is left behind
const cases = [
  [ 'ab,', undefined, 'ab;', 'ab|,||', s => s.split(/,|$/), ',|$' ],
  [ 'ab', undefined, 'ab', '- |kept||k', s => s.split(/$|(x)/), '$|(x)' ],
  [ 'ab', undefined, 'a;b', 'a||b|', s => s.split(/x*/), 'x*' ],
  [ 'ab', undefined, 'a;b', 'a||b|', s => s.split(/(?:)/), '' ],
  [ 'a', undefined, 'a', '||a|', s => s.split(/(?:)/), '' ],
  [ 'a1b', undefined, 'a;b', 'a1||b|', s => s.split(/\d*/), '\\d*' ],
  [ 'a1b2', undefined, 'a;1;b;2;', 'a1b|2||2', s => s.split(/(\d)|$/), '(\\d)|$' ],
  [ 'a1b2c3', 2, 'a;1', 'a|1|b2c3|1', s => s.split(/(\d)/, 2), '(\\d)' ],
  [ 'a1b2c3', 3, 'a;1;b', 'a1b|2|c3|2', s => s.split(/(\d)/, 3), '(\\d)' ],
  [ 'a1b2c3', 4, 'a;1;b;2', 'a1b|2|c3|2', s => s.split(/(\d)/, 4), '(\\d)' ],
  [ 'a1b2c3', 2, 'a;b', 'a1b|2|c3|', s => s.split(/\d/, 2), '\\d' ],
  [ 'a1b2c3', 9, 'a;b;c;', 'a1b2c|3||', s => s.split(/\d/, 9), '\\d' ],
  [ 'a1b2c3', 0, '', '- |kept||k', s => s.split(/\d/, 0), '\\d' ],
  [ 'a--b--', 2, 'a;b', 'a--b|--||', s => s.split(/--/, 2), '--' ],
  [ 'a--b--', 1, 'a', 'a|--|b--|', s => s.split(/--/, 1), '--' ],
  [ 'a--b--', undefined, 'a;b;', 'a--b|--||', s => s.split(/--/), '--' ],
  [ '', undefined, '', '|||', s => s.split(/$/), '$' ],
  [ '', undefined, '', '- |kept||k', s => s.split(/(x)/), '(x)' ]
];
const source = process.argv.length > 99 ? 'x' : '';
cases.forEach(([ text, limit, parts, left, literal, pattern ], i) => {
  for (const s of [ text, wide(text) ]) {
    before();
    check(literal(s).join(';'), parts, `parts ${i}`);
    check(last(), left, `literal ${i}`);
    before();
    check(s.split(new RegExp(source + pattern), limit).join(';'), parts, `parts at run time ${i}`);
    check(last(), left, `at run time ${i}`);
  }
});
