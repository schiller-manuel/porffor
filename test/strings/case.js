// upper and lower case of every one-byte unit, alone (those results come from a table) and in longer strings
let hash = 0, out = '';
for (let c = 0; c < 256; c++) {
  const unit = String.fromCharCode(c), upper = unit.toUpperCase(), lower = unit.toLowerCase();
  for (const text of [ upper, lower, unit.toLocaleUpperCase(), unit.toLocaleLowerCase() ]) {
    for (let i = 0; i < text.length; i++) hash = hash * 31 + text.charCodeAt(i) | 0;
  }
  for (const [ before, after ] of [ [ 'q', '' ], [ '', 'Q' ], [ 'qQ', 'Qq' ] ]) {
    if ((before + unit + after).toUpperCase() !== before.toUpperCase() + upper + after.toUpperCase()) throw new Error(`toUpperCase of ${c} in a string`);
    if ((before + unit + after).toLowerCase() !== before.toLowerCase() + lower + after.toLowerCase()) throw new Error(`toLowerCase of ${c} in a string`);
  }
  if (c > 95 && c < 103) out += upper + lower;
}
if (hash !== -1381354848) throw new Error(`hash is ${hash}`);
if (out !== '``AaBbCcDdEeFf') throw new Error(out);
if (''.toUpperCase() + ''.toLowerCase() !== '') throw new Error('empty');

// longer texts, compared with one char at a time
const slowly = (text, upper) => {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i), next = text.charCodeAt(i + 1);
    const char = c >= 0xd800 && c < 0xdc00 && next >= 0xdc00 && next < 0xe000 ? text[i] + text[++i] : text[i];
    out += upper ? char.toUpperCase() : char.toLowerCase();
  }
  return out;
};
const check = text => {
  for (const upper of [ true, false ]) {
    const got = upper ? text.toUpperCase() : text.toLowerCase(), want = slowly(text, upper);
    let same = got.length === want.length && got === want;
    for (let i = 0; i < want.length; i++) if (got.charCodeAt(i) !== want.charCodeAt(i)) same = false;
    if (!same) throw new Error(`${upper ? 'toUpperCase' : 'toLowerCase'} of ${JSON.stringify(text)} is ${JSON.stringify(got)} instead of ${JSON.stringify(want)}`);
  }
};
const fills = [ 'a', 'Z', '@', '[', '`', '{', '\0', '\x7f', '\x80', 'é', 'Þ', '÷', '×', 'λ', 'я', 'Ω', '中', '\u2026', '\u{1f600}', '\u{10428}' ];
const units = [ 'a', 'z', 'A', 'Z', '1', '\xb5', '\xdf', '\xff', '\xe0', '\xf7', '\xfe', '\xc0', '\xd7', '\xde', '\u0130', '\u0149', '\u0178', '\u01c5', '\u03c2', '\u0587', '\u1e9e', '\u1f80', '\u2126', '\u212a', '\u2170', '\u2c2f', '\ua641', '\uab70', '\ud800', '\udfff', '\ufb03', '\uff21', '\u{1e900}' ];
for (const fill of fills) for (const length of [ 0, 1, 2, 3, 4, 5, 7, 8, 11, 12, 13, 19, 20, 21, 27, 28, 36, 60, 61, 100, 135 ]) {
  const text = fill.repeat(length);
  check(text);
  for (const unit of units) for (const at of [ 0, 1, 3, 4, 5, 11, 12, 13, 20, 59, length ]) if (at <= length) check(text.slice(0, at) + unit + text.slice(at));
}

// the final sigma depends on what is around it
for (const [ text, lower ] of [ [ 'ΣΑΣ', 'σας' ], [ 'ΑΣ ΑΣΑ', 'ας ασα' ], [ 'Σ', 'σ' ], [ 'ABCDEFGHIJKΣ', 'abcdefghijkς' ], [ 'AΣ\u0301', 'aς\u0301' ], [ 'AΣ\u0301B', 'aσ\u0301b' ] ])
  if (text.toLowerCase() !== lower) throw new Error(`toLowerCase of ${text} is ${text.toLowerCase()}`);

// ascii in a wide string, and part of a longer text
const wide = 'λHello World, hello'.slice(1);
if (wide.toUpperCase() !== 'HELLO WORLD, HELLO' || wide.toLowerCase() !== 'hello world, hello') throw new Error('narrowed text');
check('the Long Text goes on here and there'.slice(3, 9));
check('a|b|C|dEf|gHIJk|lmnopqrstuvwx|YZ'.split('|')[4]);

// a text that stays the same can still be added to
const lower = [ 'lower', 'case text of some more length' ];
for (let text of lower) {
  text = text.toLowerCase();
  text += '!';
  text += '?';
}
if (lower.join() !== 'lower,case text of some more length') throw new Error('the text itself has changed');
console.log('ok');
