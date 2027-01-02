// for ... in over arrays also gives what was put on their prototypes
const same = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${got} instead of ${want}`); };
Array.prototype.last = function () { return this[this.length - 1]; };
const two = Math.random() < 2 ? 2 : 0; // only known when it runs

function names(list) { const r = []; for (const k in list) r.push(k); return r.join(); }
same(names([ 1, two ]), '0,1,last', 'numbers');
same(names(two ? [] : [ 5 ]), 'last', 'empty');
same(names([ , two ]), '1,last', 'with a hole');

const grid = [ [ two ], [ two, 3 ] ], cells = [];
for (const y in grid) for (const x in grid[y]) cells.push(y + x);
same(cells.join(), '00,0last,10,11,1last', 'nested');

let length = 0;
for (const k in [ two ]) length += k.length;
same(length, 5, 'not all of them numbers');
console.log('ok');
