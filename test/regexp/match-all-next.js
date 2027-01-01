// the iterator of matchAll asks for the function next each time
const later = process.argv[9] ?? '';
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };
const loop = s => { let out = ''; for (const m of s.matchAll(/(\w)(\d)?/g)) out += m[0] + m.index + ';'; return out; };
const pattern = s => { let out = ''; for (const [ a, b ] of s.matchAll(/(\w)(\d)?/g)) out += a + b + ';'; return out; };
const first = s => { const [ m ] = s.matchAll(/\w/g); return String(m); };
const all = s => [ loop(s), pattern(s), [ ...s.matchAll(/\w/g) ].length, Array.from(s.matchAll(/\w/g)).length, first(s) ].join(' ');
check('before', all('a1b' + later), 'a10;b2; a1a;bb; 3 3 a');
const proto = Object.getPrototypeOf(''.matchAll(/a/g)), { next } = proto;
let calls = 0;
proto.next = function () { calls++; const r = next.call(this); return r.done || r.value.index ? { done: true, value: undefined } : r; };
check('after', all('a1b' + later), 'a10; a1a; 1 1 a');
check('calls', calls, 9);
console.log('ok');
