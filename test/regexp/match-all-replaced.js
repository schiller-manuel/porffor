// a program can put its own function where matchAll was
const later = process.argv[9] ?? '';
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };
const loop = s => { let out = ''; for (const m of s.matchAll(/(\w)(\d)?/g)) out += m[0] + m.index + ';'; return out; };
const pattern = s => { let out = ''; for (const [ a, b ] of s.matchAll(/(\w)(\d)?/g)) out += a + b + ';'; return out; };
const all = s => [ loop(s), pattern(s), [ ...s.matchAll(/\w/g) ].length, Array.from(s.matchAll(/\w/g)).length ].join(' ');
check('before', all('a1b' + later), 'a10;b2; a1a;bb; 3 3');
String.prototype.matchAll = function (re) { return [ [ re.flags, String(this) ] ]; };
check('after', all('a1b' + later), 'gundefined; ga1b; 1 1');
console.log('ok');
