// a method that one kind of typed array gets is for that kind only, and the one from before still works
const any = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x;
const wrong = [], seen = [];
const check = (what, a, b) => { if (a !== b) wrong.push(`${what}: ${String(a)}, expected ${String(b)}`); };
const said = () => seen.splice(0).join();
const n = any(4);

const bytes = new Uint8Array(n), words = new Uint16Array(n);
Uint8Array.prototype.set = function (list, at) { seen.push(`set ${list.length} ${at}`); };
bytes.set(new Uint8Array(2), 1);
words.set(new Uint16Array([ 5, 6 ]), 1);
any(bytes).set([ 1 ]);
any(words).set([ 7 ]);
check('set', said(), 'set 2 1,set 1 undefined');
check('what set did', `${bytes.join()} ${words.join()}`, '0,0,0,0 7,5,6,0');

// one that was kept is called on both
const before = Uint8Array.prototype.fill;
Uint8Array.prototype.fill = function (x) { seen.push('fill ' + x); return before.call(this, x + 1); };
bytes.fill(3);
words.fill(4);
check('fill', `${bytes.join()} ${words.join()}`, '4,4,4,4 4,4,4,4');
any(bytes).fill(5);
any(words).fill(6);
check('any fill', `${bytes.join()} ${words.join()}`, '6,6,6,6 6,6,6,6');
before.call(words, 9);
any(before).call(bytes, 8);
check('the old one', `${bytes.join()} ${words.join()} ${said()}`, '8,8,8,8 9,9,9,9 fill 3,fill 5');
delete Uint8Array.prototype.fill;
bytes.fill(1);
any(bytes).fill(2, 2);
check('deleted again', `${bytes.join()} ${said()}`, '1,1,2,2 ');

Uint8Array.prototype.join = function (x) { seen.push('join ' + x); return 'j'; };
check('join', [ words.join('+'), bytes.join('+'), any(words).join('-'), any(bytes).join('-'), said() ].join(' '), '9+9+9+9 j 9-9-9-9 j join +,join -');
delete Uint8Array.prototype.join;
check('join again', `${bytes.join('+')} ${any(bytes).join('-')} ${said()}`, '1+1+2+2 1-1-2-2 ');

// and functions of the constructor
const from = Uint8Array.from, of = Float64Array.of;
Uint8Array.from = function (x) { seen.push('from ' + x); return from.call(this, x); };
check('from', [ Uint8Array.from([ n, 2 ]), Uint16Array.from([ n, 3 ]), any(Uint8Array).from([ n, 4 ]), any(Uint16Array).from([ n, 5 ]) ].map(x => x.constructor.name + x).join(' '), 'Uint8Array4,2 Uint16Array4,3 Uint8Array4,4 Uint16Array4,5');
check('from asked', said(), 'from 4,2,from 4,4');
Float64Array.of = function (...list) { seen.push('of ' + list); return of.apply(this, list); };
class Own extends Float64Array {}
check('of', [ Float64Array.of(n, .5), Own.of(n), Float32Array.of(n) ].map(x => x.constructor.name + x).join(' '), 'Float64Array4,0.5 Own4 Float32Array4');
check('of asked', said(), 'of 4,0.5,of 4');

if (wrong.length) throw new Error(wrong.join('\n'));
console.log('replaced');
