// strings in the results of exec and match: all lengths, missing captures, many captures, and after collections
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': ' + JSON.stringify(got) + ' instead of ' + JSON.stringify(want));
};

let garbage = 0;
const collect = () => {
  for (let i = 0; i < 40000; i++) garbage += [ i, { i }, 'text ' + i ].length;
};

const lengths = [ 0, 1, 2, 3, 4, 7, 8, 11, 12, 13, 15, 16, 27, 28, 29, 31, 32, 43, 44, 45, 59, 60, 61, 62, 100, 127, 128, 1000 ];
const kept = [];
for (const wide of [ false, true ]) {
  const [ a, b, c, before, after ] = wide ? [ '\u0101', '\u0102', '\u0103', '\u2192', '\u2190' ] : [ 'a', 'b', 'c', '<', '>' ];
  const parts = wide ? /(\u0101*)(\u0102*)((?:\u0103)+)?/ : /(a*)(b*)((?:c)+)?/;
  const all = wide ? /^(?<left>[^\u0102]*)(\u0102)?(?<right>.*)$/s : /^(?<left>[^b]*)(b)?(?<right>.*)$/s;
  for (const n of lengths) for (const k of [ 0, 1, 14, 70 ]) {
    const as = a.repeat(n), bs = b.repeat(k), cs = c.repeat(n);
    const what = (wide ? 'two' : 'one') + '-byte, ' + n + ' and ' + k;

    // the match is all of the input
    const text = as + bs + cs;
    const m = parts.exec(text);
    check(m.length, 4, 'length, ' + what);
    check(m[0], text, 'match, ' + what);
    check(m[1], as, 'first, ' + what);
    check(m[2], bs, 'second, ' + what);
    check(m[3], n === 0 ? undefined : cs, 'third, ' + what);
    check(m.input, text, 'input, ' + what);
    check(m.index, 0, 'index, ' + what);

    // or in the middle
    const inside = (before + text + after).slice(1);
    const w = inside.match(parts);
    check(w[0] + '|' + w[1] + '|' + w[2] + '|' + w[3], text + '|' + as + '|' + bs + '|' + (n === 0 ? undefined : cs), 'in the middle, ' + what);

    // a capture is all of the input
    const g = all.exec(as + cs);
    check(g[1], as + cs, 'whole capture, ' + what);
    check(g[2], undefined, 'missing capture, ' + what);
    check(g[3], '', 'empty capture, ' + what);
    check(g.groups.left + '|' + g.groups.right, as + cs + '|', 'groups, ' + what);

    kept.push([ m, text, as, bs, n === 0 ? undefined : cs ]);
  }
}

// results that stay while others are made
const same = [];
for (let n = 0; n < 40; n++) {
  const re = new RegExp('(.)'.repeat(n) + '(x)?' + '(..)'.repeat(3));
  for (const text of [ '-'.repeat(n) + 'abcdef', '\u20ac'.repeat(n) + 'abcdef', 'q'.repeat(n) + 'xabcdef' ]) {
    const m = re.exec(text);
    same.push([ m, n, text ]);
    garbage += [ n, text ].length;
  }
  if (n % 8 === 0) collect();
}
collect();
for (const [ m, n, text ] of same) {
  const what = n + ' captures of ' + text;
  const x = text[n] === 'x' ? 1 : 0;
  check(m.length, n + 5, 'length, ' + what);
  check(m[0], text, 'match, ' + what);
  for (let i = 0; i < n; i++) check(m[i + 1], text[i], 'capture ' + i + ', ' + what);
  check(m[n + 1], x ? 'x' : undefined, 'optional, ' + what);
  check(m[n + 2] + ',' + m[n + 3] + ',' + m[n + 4], 'ab,cd,ef', 'pairs, ' + what);
  check(m.index + ' ' + m.input, '0 ' + text, 'index and input, ' + what);
}
for (const [ m, text, as, bs, cs ] of kept) {
  check(m[0], text, 'kept match');
  check(m[1], as, 'kept first');
  check(m[2], bs, 'kept second');
  check(m[3], cs, 'kept third');
  check(Object.keys(m).join(), '0,1,2,3,index,input,groups', 'kept keys');
}

// a literal with exactly 16 and with 17 captures
const m16 = /(a)(b)(c)(d)(e)(f)(g)(h)(i)(j)(k)(l)(m)(n)(o)(p)/.exec('-abcdefghijklmnopq');
const m17 = /(a)(b)(c)(d)(e)(f)(g)(h)(i)(j)(k)(l)(m)(n)(o)(p)(q)/.exec('-abcdefghijklmnopq');
check(m16.join(' '), 'abcdefghijklmnop a b c d e f g h i j k l m n o p', '16 captures');
check(m17.join(' '), 'abcdefghijklmnopq a b c d e f g h i j k l m n o p q', '17 captures');

// indices
const d = /(?<year>\d+)-([a-z])?(\d+)/d.exec('on 2024-07');
check(d.indices.join(' ') + ' ' + d.indices[2] + ' ' + d.indices.groups.year, '3,10 3,7  8,10 undefined 3,7', 'indices');

// strings of the result can be changed into and used as keys
const seen = {};
for (let i = 0; i < 100; i++) {
  const m = /(\w)(\w*)/.exec('k' + (i % 10));
  seen[m[1] + m[2]] = (seen[m[1] + m[2]] ?? 0) + 1;
  seen[m[2]] = (seen[m[2]] ?? 0) + 1;
}
check(Object.keys(seen).length + ' ' + seen.k3 + ' ' + seen[3], '20 10 10', 'as keys');
