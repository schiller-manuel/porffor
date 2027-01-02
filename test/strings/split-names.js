// names all arrays have are no places of a match
const later = process.argv[9] ?? '';
let failed = 0;
const check = (name, got, want) => { if (!Object.is(got, want)) { failed++; console.log(`${name}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); } };
Array.prototype.index = 'of all' + later;
Array.prototype.input = 7 + later.length;

const index = s => { const l = s.split(','); return l.index + l[0]; };
check('index', index('a,b' + later), 'of alla');
const input = s => { const l = s.split(','); return l.input + l[1]; };
check('input', input('a,b' + later), '7b');
const match = s => { const l = s.match(/b/); return l && l.index + l[0] + l.input; };
check('of a match', match('a,b' + later), '2ba,b');

if (!failed) console.log('ok');
if (failed) throw new Error(failed + ' failed');
