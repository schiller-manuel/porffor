// bigints as keys of what the compiler knows the layout of
const same = (what, got, want) => { if (got !== want) throw new Error(`${what}: ${got} instead of ${want}`); };
const more = process.argv[5] ?? '';
class A { constructor() { this[1] = 'x'; this.a = 2; } }
const table = { 1: 'x', a: 3 }, list = [ 5, 6, 7 ], a = new A(), keys = [ 1n, 'a' + more, 1, 25n, 12345678901234567890n, -1n ];
same('object', keys.map(k => table[k]).join(), 'x,3,x,,,');
same('class', keys.map(k => a[k]).join(), 'x,2,x,,,');
same('list', keys.map(k => list[k]).join(), '6,,6,,,');
same('bigints only', [ 0n, 2n, 3n, BigInt(keys.length) ].map(k => list[k]).join(), '5,7,,');
const asked = { 1: 'x', a: 3 }, others = [ 5, 6, 7 ], own = new (class { constructor() { this[1] = 'x'; this.a = 2; } })();
same('in', keys.map(k => `${k in asked} ${k in own} ${k in others}`).join(), 'true true true,true true false,true true true,false false false,false false false,false false false');

const b = new (class { constructor() { this[1] = 'x'; this.a = 2; } })(), free = {}, long = [ 5, 6, 7 ];
for (const k of keys) { free[k] = String(k); b[k] = 'set ' + k; if (k > 0 && k < 9) long[k] = 8; }
same('set', JSON.stringify([ free, b, long ]), '[{"1":"1","25":"25","a":"a","12345678901234567890":"12345678901234567890","-1":"-1"},{"1":"set 1","25":"set 25","a":"set a","12345678901234567890":"set 12345678901234567890","-1":"set -1"},[5,8,7]]');
same('own', keys.map(k => `${free.hasOwnProperty(k)} ${b.hasOwnProperty(k)} ${long.hasOwnProperty(k)}`).join(), 'true true true,true true false,true true true,true true false,true true false,true true false');
same('delete', `${delete b[keys[0]]} ${b[1]} ${delete free[keys[4]]} ${Object.keys(free).join()}`, 'true undefined true 1,25,a,-1');

// objects that turn into one
const odd = [ { toString() { return '1'; } }, { toString() { return 2n; } } ], names = { 1: 'x', a: 3 }, few = [ 5, 6, 7 ];
same('objects', odd.map(k => `${names[k]} ${few[k]} ${k in few}`).join(), 'x 6 true,undefined 7 true');
