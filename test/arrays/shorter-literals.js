// a list that had elements taken out isn't as long as it was written any more: what is stored behind its end leaves holes
const assert = require('node:assert');
const later = process.argv[9] ?? '', n = later.length, same = assert.deepStrictEqual;

// each list is only looked at in its own place, so that none learns from another
const popped = [ 1, 2, 3 ];
const pop = () => { popped.pop(); popped.pop(); popped.pop(); popped[2] = 5; return [ popped.length, 0 in popped, popped[0], popped[1], popped[2] ]; };
same(pop(), [ 3, false, undefined, undefined, 5 ]);
same(pop(), [ 3, false, undefined, undefined, 5 ]);

const shifted = [ 1, 2, 3 ];
const shift = () => { while (shifted.length) shifted.shift(); shifted[1] = 7; return [ shifted[0] + 1, shifted[1], shifted.length ]; };
same(shift(), [ NaN, 7, 2 ]);

const spliced = [ 1, 2, 3 ];
const splice = count => { spliced.splice(0, count); spliced[2] = 5; return [ spliced.length, 0 in spliced, spliced[0], spliced[1], spliced[2] ]; };
same(splice(3 + n), [ 3, false, undefined, undefined, 5 ]);

const texts = [ 'a', 'b', 'c' ];
const words = count => { texts.splice(String(count)); texts[2] = 'y'; return [ texts.length, texts[0], texts[1], texts[2] ]; };
same(words(1 + n), [ 3, 'a', undefined, 'y' ]);

const taken = [ 1, 2, 3 ];
const takes = count => { const gone = taken.splice(0, count); taken[2] = 5; return [ gone.length, taken.length, taken[0], taken[1], taken[2] ]; };
same(takes(3 + n), [ 3, 3, undefined, undefined, 5 ]);

// the store comes first in the program
const early = [ 1.5, 2.5, 3.5 ];
const store = () => { early[2] = 5.5; return [ early.length, 0 in early, early[0], early[1], early[2] ]; };
same(store(), [ 3, true, 1.5, 2.5, 5.5 ]);
const take = () => { early.pop(); early.pop(); early.pop(); };
take();
same(store(), [ 3, false, undefined, undefined, 5.5 ]);

// by other ways to the same method
const called = [ 1, 2, 3 ];
const call = () => { for (let k = 0; k < 3; k++) Array.prototype.pop.call(called); called[1] = 4; return [ called.length, 0 in called, called[0], called[1] ]; };
same(call(), [ 2, false, undefined, 4 ]);

const named = [ 1, 2, 3 ];
const byName = name => { for (let k = 0; k < 3; k++) named[name](); named[1] = 4; return [ named.length, 0 in named, named[0], named[1] ]; };
same(byName([ 'pop', 'shift' ][n]), [ 2, false, undefined, 4 ]);

// two lists in one function, only one gets shorter
const left = [ 1, 2, 3 ], right = [ 4, 5, 6 ];
const last = a => { a[2] = 9; return [ a.length, 0 in a, a[0], a[1], a[2] ]; };
same(last(left), [ 3, true, 1, 2, 9 ]);
left.splice(0);
same([ last(left), last(right) ], [ [ 3, false, undefined, undefined, 9 ], [ 3, true, 4, 5, 9 ] ]);

// what makes a list longer, or keeps its length, leaves it known
const longer = [ 1, 2 ];
const more = () => { longer.push(3); longer.unshift(0); longer.reverse(); longer[1] = 8; return longer.join(); };
same(more(), '3,8,1,0');

console.log('ok');
