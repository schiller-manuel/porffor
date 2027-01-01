// iterators and generators have what their prototypes have, for in and for...in too
const later = process.argv[9] ?? '', text = 'ab' + later;
const check = (name, got, want) => { if (String(got) !== want) throw new Error(`${name}: ${got} instead of ${want}`); };
function* gives() { yield later; }
check('in', [
  'next' in text.matchAll(/a/g), 'next' in [ 1, later ].values(), 'next' in [ 1, later ].entries(), 'next' in new Map([ [ later, 1 ] ]).keys(), 'next' in new Set([ later ]).values(), 'next' in text[Symbol.iterator](), 'next' in gives(),
  'throw' in gives(), Symbol.iterator in text.matchAll(/a/g), Symbol.toStringTag in gives(), 'toString' in [ later ].keys(),
].every(x => x), 'true');
check('not in', [ 'none' in text.matchAll(/a/g), 'none' in [ later ].values(), 'return' in [ later ].values(), 'none' in gives() ].some(x => x), 'false');
const asked = x => 'next' in x ? 'iterator' : 'array';
check('which', [ asked(text.matchAll(/a/g)), asked([ later ]), asked([ later ].values()), asked(gives()) ], 'iterator,array,iterator,iterator');
const first = () => { const all = text.matchAll(/b/g); return 'next' in all ? all.next().value[0] : 'none'; };
check('asked and used', first(), 'b');
const own = () => { const all = [ 1, later ].values(); all.mine = 'x' + later; return [ 'mine' in all, all.mine, Object.keys(all), [ ...all ].length ]; };
check('with properties of its own', own(), 'true,x,mine,2');
check('instances', [ text.matchAll(/a/g) instanceof Object, [ later ].values() instanceof Object, gives() instanceof Object, gives() instanceof gives, Object.prototype.isPrototypeOf(gives()) ], 'true,true,true,true,true');

Object.prototype.above = 1;
const names = [];
for (const k in text.matchAll(/a/g)) names.push(k);
for (const k in [ 1, later ].values()) names.push(k);
for (const k in new Map([ [ later, 1 ] ]).entries()) names.push(k);
for (const k in gives()) names.push(k);
delete Object.prototype.above;
check('for...in', names, 'above,above,above,above');
console.log('ok');
