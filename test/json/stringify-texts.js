// texts are copied 16 bytes at a time: every length with what has to be escaped at every place, one and two bytes per
// character. the sums are those of node
let sum = 0, texts = 0;
const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 !#$%&()*+,-./:;<=>?@[]^_`{|}~';
const group = (want, name) => {
  if (sum !== want) throw new Error(`${name}: ${sum} instead of ${want}`);
  sum = 0;
};
const add = text => {
  const t = JSON.stringify(text), list = JSON.stringify([ text, text ]);
  for (let i = 0; i < t.length; i++) sum = Math.imul(sum, 31) + t.charCodeAt(i) | 0;
  if (JSON.parse(t) !== text) throw new Error('not the same after JSON.parse: ' + t);
  if (list !== `[${t},${t}]`) throw new Error('not the same in a list: ' + list);
  if (texts++ % 64 === 0 && JSON.stringify({ [text]: text }) !== `{${t}:${t}}`) throw new Error('not the same in an object: ' + t);
};
const both = text => { add(text); add(('\u2713' + text).slice(1)); };

for (const c of [ '"', '\\', '\n', '\0', '\x1f', '\x7f', '\xa2', '\xff', '\ud800', '\udfff', '\ud83d\ude00', '\u0122', '\u5c5c', '\u221f', '\ud7ff', '\ue000' ])
  for (let n = 0; n < 70; n++) for (let at = 0; at <= n; at++) both(letters.slice(0, at) + c + letters.slice(at, n));
group(-1407233804, 'one');

for (const [ a, b ] of [ [ '"', 'a' ], [ '\x01', '\x1f' ], [ '\\', '\ud83d\ude00' ], [ '\ud83d', 'b' ], [ '\ude00', '\ud83d' ], [ '\xe9', '"' ], [ '\n', '\u2028' ] ])
  for (let n = 0; n < 150; n++) {
    let t = '';
    for (let i = 0; i < n; i++) t += i * 7 % 5 < 2 ? a : i % 3 ? b : 'x';
    both(t);
    both(t + letters + t);
    both(letters + letters + t);
  }
group(-1079092216, 'many');

const long = 'x'.repeat(50000);
for (const t of [ long, long + '"', '"' + long, '"'.repeat(50000), '\x01'.repeat(50000), long + '\u0100', '\ud800'.repeat(50000), '\ud83d\ude00"'.repeat(20000), long + '\ud83d', '\u0100'.repeat(50000) ]) both(t);
group(134235660, 'long');

console.log('ok');
