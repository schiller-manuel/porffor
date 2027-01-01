// Array[Symbol.species] and Array.prototype.constructor changed where nothing says so: map, filter, slice and the others of arrays
// nothing is known about make what these give, also after calls that made plain arrays.
const hide = x => new Proxy({ x }, {}).x;
class Deep extends Array {}
let calls = 0, gives = Deep;
const lists = hide([ [ 1, 2, 3 ], [ 'a', 'b' ], [], [ [ 1 ], 2 ] ]);
const kind = x => { const p = Object.getPrototypeOf(x); return p === Deep.prototype ? 'D' : p === Array.prototype ? 'A' : '?'; };
const made = list => kind(list.map(x => x)) + kind(list.filter(x => x)) + kind(list.slice(1)) + kind(list.concat(1)) + kind(list.splice(9)) + kind(list.flat()) + kind(list.flatMap(x => x));
const said = [];
const say = (name, want, each) => {
  for (let round = 0; round < 3; round++) for (let i = 0; i < lists.length; i++) {
    calls = 0;
    const got = `${made(lists[i])} ${calls}`;
    if (got !== `${want} ${each}`) said.push(`${name}, list ${i}, round ${round}: ${got} instead of ${want} ${each}`);
  }
};

const species = Object.getOwnPropertyDescriptor(Array, Symbol.species), where = hide(Array), above = hide(Array.prototype);
say('untouched', 'AAAAAAA', 0);
Object.defineProperty(where, hide(Symbol.species), { get() { calls++; return gives; }, configurable: true });
say('a getter for the species', 'DDDDDDD', 7);
gives = undefined;
say('no species', 'AAAAAAA', 7);
gives = Array;
say('the same species', 'AAAAAAA', 7);
Object.defineProperty(where, hide(Symbol.species), species);
say('as before', 'AAAAAAA', 0);

above[hide('constructor')] = Deep;
say('another constructor', 'DDDDDDD', 0);
above[hide('constructor')] = undefined;
say('no constructor', 'AAAAAAA', 0);
Object.defineProperty(above, hide('constructor'), { get() { calls++; return Deep; }, configurable: true });
say('a getter for the constructor', 'DDDDDDD', 7);
Object.defineProperty(above, hide('constructor'), { value: Array, writable: true, configurable: true });
say('as before again', 'AAAAAAA', 0);

// only one of them
lists[1][hide('constructor')] = Deep;
if (made(lists[0]) + made(lists[1]) + made(lists[2]) !== 'AAAAAAADDDDDDDAAAAAAA') said.push('a constructor of its own: ' + made(lists[1]));
// changed by the callback: what is made is there already
const again = hide([ 3, 1, 2 ]);
const first = again.map((x, i) => { if (i === 1) above[hide('constructor')] = Deep; return x; }), second = again.map(x => x);
above[hide('constructor')] = Array;
if (kind(first) + kind(second) + kind(again.map(x => x)) + first + second !== 'ADA3,1,23,1,2') said.push('changed meanwhile: ' + kind(first) + kind(second) + first + second);

if (said.length) throw new Error(said.join('\n'));
console.log('ok');
