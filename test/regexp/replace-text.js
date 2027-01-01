// replace with a text: literals in place, the same ones in objects and made at run time, compared with exec one after the other
const late = String(Date.now()).slice(99);
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': ' + JSON.stringify(got) + ' instead of ' + JSON.stringify(want));
};

const slowly = (s, source, flags, to) => {
  const re = new RegExp(source, flags.replace(/[gy]/g, '') + 'g'), sticky = flags.includes('y'), all = flags.includes('g');
  let out = '', at = 0;
  for (let m; m = re.exec(s);) {
    if (sticky && m.index !== at) break;
    out += s.slice(at, m.index);
    for (let i = 0; i < to.length; i++) {
      const two = to.slice(i + 1, i + 3), named = to.indexOf('>', i);
      if (to[i] !== '$') out += to[i];
        else if (two[0] === '$') { out += '$'; i++; }
        else if (two[0] === '&') { out += m[0]; i++; }
        else if (two[0] === '`') { out += s.slice(0, m.index); i++; }
        else if (two[0] === "'") { out += s.slice(m.index + m[0].length); i++; }
        else if (/^\d\d$/.test(two) && +two > 0 && +two < m.length) { out += m[+two] ?? ''; i += 2; }
        else if (/^[1-9]/.test(two) && +two[0] < m.length) { out += m[+two[0]] ?? ''; i++; }
        else if (two[0] === '<' && m.groups && named !== -1) { out += m.groups[to.slice(i + 2, named)] ?? ''; i = named; }
        else out += '$';
    }
    at = m.index + m[0].length;
    if (m[0] === '') re.lastIndex++;
    if (!all) break;
  }
  return out + s.slice(at);
};

const texts = [ '', '"', 'a', 'ab1, cd; e2', 'say "this" and "that"', 'nothing here to be found, not in all of this text', 'a.b.c', 'x\\y\\\\z', 'line\nline\r\nend\n', '\u2192 "a" \u2192',
  '\u00e9"\u00ff', '{{ name }} and {{other}}', '\u{1f600}"\u{1f600}', '"'.repeat(40), 'abc"'.repeat(30), 'A"b"C', '""a""\u0416""' ];
const news = [ '', '-', '""', '&quot;', '\u2192', 'a longer text than what was there', '$&', '[$&]', '$$', '$', 'x$', '$1', '$2$1', '$01-$10-$11-$00', '$3', "$`|$'", '$<a>', '<$<b>$<c>>$<', '\u2192$1$&' ];
const literals = [
  [ /"/g, (s, to) => s.replace(/"/g, to) ], [ /"/, (s, to) => s.replace(/"/, to) ], [ /""/g, (s, to) => s.replace(/""/g, to) ], [ /\./g, (s, to) => s.replace(/\./g, to) ],
  [ /\\/g, (s, to) => s.replace(/\\/g, to) ], [ /\r\n/g, (s, to) => s.replace(/\r\n/g, to) ], [ /\n/gu, (s, to) => s.replace(/\n/gu, to) ], [ /"/gi, (s, to) => s.replace(/"/gi, to) ],
  [ /b"/gi, (s, to) => s.replace(/b"/gi, to) ], [ /"/y, (s, to) => s.replace(/"/y, to) ], [ /"/gy, (s, to) => s.replace(/"/gy, to) ], [ /\u2192/g, (s, to) => s.replace(/\u2192/g, to) ],
  [ /→ /, (s, to) => s.replace(/→ /, to) ], [ /\{\{/g, (s, to) => s.replace(/\{\{/g, to) ], [ /😀/gu, (s, to) => s.replace(/😀/gu, to) ], [ /😀"/g, (s, to) => s.replace(/😀"/g, to) ],
  [ /[a-z]+/g, (s, to) => s.replace(/[a-z]+/g, to) ], [ /([a-z])(\d)?/g, (s, to) => s.replace(/([a-z])(\d)?/g, to) ], [ /([a-z])(\d)?/, (s, to) => s.replace(/([a-z])(\d)?/, to) ],
  [ /x*/g, (s, to) => s.replace(/x*/g, to) ], [ /$/g, (s, to) => s.replace(/$/g, to) ], [ /(?<a>[a-z])(?<b>\d)?/g, (s, to) => s.replace(/(?<a>[a-z])(?<b>\d)?/g, to) ],
  [ /(a)(b)?(c)?(d)?(e)?(f)?(g)?(h)?(i)?(\d)?(.)?/g, (s, to) => s.replace(/(a)(b)?(c)?(d)?(e)?(f)?(g)?(h)?(i)?(\d)?(.)?/g, to) ]
];
for (const [ re, inPlace ] of literals) {
  const made = new RegExp(re.source + late, re.flags);
  for (const s of texts) for (const to of news) {
    const want = slowly(s, re.source, re.flags, to), what = `${JSON.stringify(s)} ${re} ${JSON.stringify(to)}`;
    re.lastIndex = made.lastIndex = re.sticky && !re.global ? 0 : 3;
    check(inPlace(s, to), want, 'in place ' + what);
    check(s.replace(re, to), want, 'known ' + what);
    check(s.replace(made, to), want, 'made ' + what);
    check(made.lastIndex, re.lastIndex, 'lastIndex ' + what);
    if (re.global) check(s.replaceAll(made, to), want, 'all ' + what);
  }
}

// expressions that are only a text, everywhere else
for (const [ source, flags, found ] of [ [ '"', 'g', '"' ], [ '\\.', '', '.' ], [ '\\n', 'u', '\n' ], [ '\\/\\-', 'i', '/-' ], [ 'ab', '', 'ab' ], [ '\u2192', 'g', '\u2192' ] ]) {
  const re = new RegExp(source, flags);
  for (const wide of [ '', '\u0416' ]) {
    const s = 'x' + wide + found + 'yy' + found, at = 1 + wide.length, seen = [];
    check(re.test(s) + ' ' + re.lastIndex, `true ${re.global ? at + found.length : 0}`, 'test ' + re);
    re.lastIndex = 0;
    for (let m; m = re.exec(s);) {
      seen.push(m.index + m[0] + m.length);
      if (!re.global) break;
    }
    check(seen.join(), `${at}${found}1` + (re.global ? `,${at + found.length + 2}${found}1` : ''), 'exec ' + re);
    check(s.search(re) + ' ' + 'none'.search(re) + re.test('none') + re.exec('') + 'none'.match(re), at + ' -1falsenullnull', 'search ' + re);
    check(JSON.stringify(s.match(re)), JSON.stringify(re.global ? [ found, found ] : [ found ]), 'match ' + re);
    check(JSON.stringify(s.split(re)), JSON.stringify([ 'x' + wide, 'yy', '' ]), 'split ' + re);
    check(JSON.stringify(s.split(re, 1)), JSON.stringify([ 'x' + wide ]), 'split with a limit ' + re);
  }
}
check([ 'a,b,,c'.split(/,/), ''.split(/,/), ',\u2192,'.split(/,/), 'a\r\nb'.split(/\r\n/), 'aXbxc'.split(/x/i) ].map(x => x.join('|')).join(' '), 'a|b||c  |\u2192| a|b a|b|c', 'split in place');

// one is changed while the arguments are converted
{
  const re = new RegExp('"' + late, 'g');
  check('a"b'.replace(re, { toString() { re.compile('b'); return '-'; } }), 'a"-', 'compiled by the new text');
  check('a"b'.replace(re, '+'), 'a"+', 'compiled before');
}

// many of them, with memory being given back meanwhile
let sum = 0;
for (let i = 0; i < 100000; i++) sum += ('a"' + i + '"').replace(new RegExp('"' + late, 'g'), '$&$&').length + String(i).replace(literals[17][0], '-').length;
check(sum, 1477780, 'many');

console.log('ok');
