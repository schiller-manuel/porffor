// text to number with a sign, a point and an end at every place of 8 characters that are read at once. Four digits in an
// exponent go to the c library
const same = (what, got, want) => { if (!Object.is(got, want)) throw new Error(what + ': got ' + got + ', want ' + want); };
const later = process.argv[9] ?? '';

const digits = [ '9081726354433221199887', '0000000000000000000000', '1000000000000000000001', '0000000000012345678901', '9999999999999999999999' ];
const looks = (text, number, whole) => {
  same('Number ' + text, Number(text), number);
  same('+ ' + text, +text, number);
  same('parseFloat ' + text, parseFloat(text), number);
  same('with spaces, Number ' + text, Number('\n ' + text + '  '), number);
  same('with a space, parseFloat ' + text, parseFloat(' ' + text), number);
  same('something behind, Number ' + text, Number(text + 'p'), NaN);
  same('something behind, parseFloat ' + text, parseFloat(text + 'e'), number);
  same('parseInt ' + text, parseInt(text), whole);
  same('parseInt 10 ' + text, parseInt(text, 10), whole);
  same('with spaces, parseInt ' + text, parseInt('\t' + text + ' ', 10), whole);
  // parts of a text, more digits stand right behind them
  const all = '71' + text + '5.50', end = 2 + text.length;
  same('a part, Number ' + text, Number(all.slice(2, end)), number);
  same('a part, + ' + text, +all.slice(2, end), number);
  same('a part, parseFloat ' + text, parseFloat(all.slice(2, end)), number);
  same('a part, parseInt ' + text, parseInt(all.slice(2, end), 10), whole);
  const list = (text + ',' + text + ', ' + text).split(',').map(Number);
  same('in a list ' + text, list[0], number);
  same('in a list, second ' + text, list[1], number);
  same('in a list, third ' + text, list[2], number);
};
for (const all of digits) for (let n = 1; n <= 22; n++) for (let point = -1; point <= n; point++) for (const sign of [ '', '-', '+' ]) {
  const text = sign + (point < 0 ? all.slice(0, n) : all.slice(0, point) + '.' + all.slice(point, n)) + later;
  const whole = point === 0 ? NaN : Number(BigInt(all.slice(0, point < 0 ? n : point)));
  looks(text, Number(text + 'e+0000'), sign === '-' ? -whole : whole);
}

for (const [ text, number ] of [ [ '1e0', 1 ], [ '-1.5e10', -1.5e10 ], [ '1.5E+10', 1.5e10 ], [ '12345678e-5', 123.45678 ], [ '1e22', 1e22 ], [ '1e23', 1e23 ], [ '1e-22', 1e-22 ], [ '1e-23', 1e-23 ], [ '123456789012345678e5', 123456789012345678e5 ],
  [ '9007199254740993e1', 90071992547409930 ], [ '1e308', 1e308 ], [ '1e309', Infinity ], [ '-1e309', -Infinity ], [ '5e-324', 5e-324 ], [ '2e-324', 0 ], [ '-2e-324', -0 ], [ '2.2250738585072011e-308', 2.2250738585072011e-308 ],
  [ '9e308', Infinity ], [ '-1.7976931348623159e308', -Infinity ], [ '0e999', 0 ], [ '-0.0e-999', -0 ], [ '0e100', 0 ], [ '-0e-100', -0 ], [ '1e0001', 10 ], [ '1e00010', 1e10 ], [ '1e10000', Infinity ], [ '1e-10000', 0 ], [ '4.9406564584124654e-324', 5e-324 ], [ '1.7976931348623157e308', 1.7976931348623157e308 ] ]) {
  same('Number ' + text, Number(text + later), number);
  same('parseFloat ' + text, parseFloat(text + later), number);
  same('a part, Number ' + text, Number(('3' + text + '7' + later).slice(1, -1)), number);
  same('something behind, parseFloat ' + text, parseFloat(text + 'em' + later), number);
  same('JSON ' + text, JSON.parse(text + later), number);
}
for (const [ text, float ] of [ [ '1.5em', 1.5 ], [ '1e+', 1 ], [ '1e-x', 1 ], [ '12e', 12 ], [ '.5.5', 0.5 ], [ '-.e1', NaN ], [ '12abc345', 12 ], [ '1.2.3', 1.2 ], [ '12 34', 12 ], [ '1,5', 1 ], [ '12\u00a0', 12 ], [ '100%', 100 ],
  [ '--1', NaN ], [ '+-1', NaN ], [ '1-', 1 ], [ 'e5', NaN ], [ 'Infinit', NaN ], [ 'Infinityx', Infinity ], [ '+Infinity', Infinity ], [ 'true', NaN ], [ '/5', NaN ], [ ',5', NaN ], [ '\u00e45', NaN ], [ '\0' + '5', NaN ], [ '5\0', 5 ] ]) {
  same('not only a number, Number ' + JSON.stringify(text), Number(text + later), text === '12\u00a0' ? 12 : text === '+Infinity' ? Infinity : NaN);
  same('not only a number, parseFloat ' + JSON.stringify(text), parseFloat(text + later), float);
}
// the library's own functions, called by nobody in particular
const library = later ? [] : [ Number, parseFloat, parseInt, isNaN, isFinite ], all = later + '12.5 ,\t 7,1e3\n,-4\u00a0,,  ,5x,0x1F ,9 9,Infinity ,12345678901 ';
const wants = [ [ 12.5, 7, 1000, -4, 0, 0, NaN, 31, NaN, Infinity, 12345678901 ], [ 12.5, 7, 1000, -4, NaN, NaN, 5, 0, 9, Infinity, 12345678901 ], [ 12, 7, 1, -4, NaN, NaN, 5, 31, 9, NaN, 12345678901 ] ];
all.split(',').forEach((text, i) => {
  for (let f = 0; f < 3; f++) same(library[f].name + ' of the library ' + text, library[f](text), wants[f][i]);
  same('isNaN ' + text, library[3](text), wants[0][i] !== wants[0][i]);
  same('isFinite ' + text, library[4](text), Number.isFinite(wants[0][i]));
});

// nothing at all with digits behind it, and two bytes of which one looks like a digit
const more = later + '1234567890123';
for (let at = 0; at < 3; at++) {
  same('nothing, Number', Number(more.slice(at, at)), 0);
  same('nothing, +', +more.slice(at, at), 0);
  same('nothing, parseFloat', parseFloat(more.slice(at, at)), NaN);
  same('nothing, parseInt', parseInt(more.slice(at, at)), NaN);
  same('nothing, parseInt 16', parseInt(more.substring(at, at), 16), NaN);
}
for (const text of [ '\u0135', '\u3130', '\u3130\u3130', '\u3131\u3232\u3333\u3434', '\u0131\u0132', '\u2e35' ]) {
  const wide = text + later, part = ('\u0135' + text + '5' + later).slice(1, -1);
  for (const x of [ wide, part ]) {
    same('two bytes, Number ' + text, Number(x), NaN);
    same('two bytes, + ' + text, +x, NaN);
    same('two bytes, parseFloat ' + text, parseFloat(x), NaN);
    same('two bytes, parseInt ' + text, parseInt(x), NaN);
  }
  same('two bytes, a part, Number ' + text, Number((text + '5' + later).slice(0, -1)), NaN);
  same('two bytes, a part, parseFloat ' + text, parseFloat((text + '5' + later).slice(0, -1)), NaN);
  same('two bytes, a part, parseInt ' + text, parseInt((text + '5' + later).slice(0, -1)), NaN);
  same('digits in two bytes, Number ' + text, Number((text + '-12.5' + later).slice(text.length)), -12.5);
  same('digits in two bytes, parseFloat ' + text, parseFloat('12.5' + wide), 12.5);
  same('digits in two bytes, parseInt ' + text, parseInt('125' + wide), 125);
}
console.log('ok');
