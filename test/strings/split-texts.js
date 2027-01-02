// the same in a program without regular expressions, process would bring some
const later = Date.now() > 0 ? '' : 'x';
let failed = 0;
const check = (name, got, want) => { if (!Object.is(got, want)) { failed++; console.log(`${name}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); } };

const pair = s => { const [ k, v ] = s.split('='); return k + '|' + v; };
check('pair', pair('a=b' + later), 'a|b');
check('no second part', pair('ab' + later), 'ab|undefined');
const third = s => s.split(', ')[2];
check('third', third('a, b, \u4e00c' + later), '\u4e00c');
check('no third', third('a, b' + later), undefined);
const many = s => s.split('').length;
check('characters', many('abc' + later), 3);
check('no characters', many('' + later), 0);

if (!failed) console.log('ok');
if (failed) throw new Error(failed + ' failed');
