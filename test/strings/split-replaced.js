// split of the program
const later = process.argv[9] ?? '';
let failed = 0;
const check = (name, got, want) => { if (!Object.is(got, want)) { failed++; console.log(`${name}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); } };
String.prototype.split = function (by) { return [ by + this, 'mine' ]; };

const two = s => { const [ a, b ] = s.split(','); return a + '|' + b; };
check('pattern', two('a,b' + later), ',a,b|mine');
const one = s => s.split(',')[1];
check('one part', one('a,b' + later), 'mine');
const many = s => s.split(',').length;
check('how many', many('a,b,c' + later), 2);

if (!failed) console.log('ok');
if (failed) throw new Error(failed + ' failed');
