// strings callbacks of replace get, of all lengths
const cut = String(Date.now()).slice(99);
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': ' + JSON.stringify(got) + ' instead of ' + JSON.stringify(want));
};

for (const [ a, b, end ] of [ [ 'a', 'b', ';' ], [ '\u0101', '\u0102', '\u2192' ] ]) {
  const one = new RegExp('(' + a + '*)' + end, 'g'), two = new RegExp('(' + a + '*)(' + b + '+)?' + end, 'g');
  for (const n of [ 0, 1, 2, 11, 12, 13, 27, 28, 29, 59, 60, 61, 200 ]) for (const k of [ 0, 1, 14 ]) {
    const as = a.repeat(n), bs = b.repeat(k), text = as + bs + end + bs + as + end + cut;
    const what = n + ' and ' + k + (end === ';' ? '' : ', two-byte');
    const got = [];
    check(text.replace(two, (...all) => { got.push(all); return '-'; }), n > 0 && k > 0 ? '-' + bs + '-' : '--', 'result, ' + what);
    check(got.length + ' ' + got[0].length, '2 5', 'calls, ' + what);
    check(got[0][0] + '|' + got[0][1] + '|' + got[0][2] + '|' + got[0][3], as + bs + end + '|' + as + '|' + (k ? bs : undefined) + '|0', 'first, ' + what);
    check(got[1][4], text, 'input, ' + what);
    let list = '';
    text.replace(one, (m, c, at) => { list += m + '|' + c + '|' + at + ' '; return ''; });
    check(list, (k ? end + '||' + (n + k) : as + end + '|' + as + '|0') + ' ' + as + end + '|' + as + '|' + (n + k + 1 + k) + ' ', 'one capture, ' + what);
  }
}
