// programs that replace what loops over keys(), values() and entries() use
function check(name, actual, expected) {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}

const keys = x => { const out = []; for (const k of x.keys()) out.push(k); return out.join(); };
const values = x => { const out = []; for (const v of x.values()) out.push(v); return out.join(); };
const entries = x => { const out = []; for (const [ k, v ] of x.entries()) out.push(k + ':' + v); return out.join(); };
const all = x => keys(x) + ' ' + values(x) + ' ' + entries(x);

const map = new Map([ [ 1, 'a' ], [ 2, 'b' ] ]), set = new Set([ 3, 4 ]), array = [ 'x', 'y' ];
const plain = () => {
  check('map', all(map), '1,2 a,b 1:a,2:b');
  check('set', all(set), '3,4 3,4 3:3,4:4');
  check('array', all(array), '0,1 x,y 0:x,1:y');
};
plain();

// methods of their own
class Named extends Map {
  keys() { return [ ...super.keys() ].map(x => 'k' + x); }
  *entries() { for (const [ k, v ] of super.entries()) yield [ k + '!', v ]; }
}
check('subclass', all(new Named([ [ 1, 'a' ] ])), 'k1 a 1!:a');
class List extends Array { values() { return [ 'own' ]; } }
const list = new List();
list.push('l');
check('array subclass', all(list), '0 own 0:l');
const odd = new Set([ 1 ]);
odd.values = () => [ 5, 6 ];
check('own property', all(odd), '1 5,6 1:1');
const named = [ 'n' ];
named.entries = () => [ [ 'p', 'q' ] ];
check('own property of an array', all(named), '0 n p:q');
plain();

// next of the iterators
const mapIterator = Object.getPrototypeOf(map.keys()), arrayIterator = Object.getPrototypeOf(array.keys());
const { next } = mapIterator;
let calls = 0;
mapIterator.next = function () { calls++; return next.call(this); };
check('counted', all(map), '1,2 a,b 1:a,2:b');
check('calls of next', calls, 9);
check('a set does not use it', all(set), '3,4 3,4 3:3,4:4');
mapIterator.next = next;
calls = 0;
plain();
check('calls once it is back', calls, 0);

const arrayNext = arrayIterator.next;
arrayIterator.next = function () { const r = arrayNext.call(this); return r.done ? r : { done: false, value: 'v' + r.value }; };
const known = [];
for (const i of [ 7, 8 ].keys()) known.push(i);
check('known array', known.join(), 'v0,v1');
check('replaced for arrays', keys(array), 'v0,v1');
check('not for maps', keys(map), '1,2');
arrayIterator.next = arrayNext;
plain();

// return, called when a loop is left early
const first = x => { for (const k of x.keys()) return k; };
let returned = 0;
const iterator = Object.getPrototypeOf(mapIterator);
iterator.return = function () { returned++; return {}; };
check('first', first(map) + first(array) + first(set), 4);
check('return calls', returned, 3);
delete iterator.return;
check('first again', first(map) + first(array) + first(set), 4);
check('no more return calls', returned, 3);

// [Symbol.iterator] of the iterators
const own = iterator[Symbol.iterator];
Object.defineProperty(iterator, Symbol.iterator, { configurable: true, writable: true, value() { return [ 'other' ].values(); } });
check('other iterator', keys(map), 'other');
Object.defineProperty(iterator, Symbol.iterator, { configurable: true, writable: true, value: own });
plain();

console.log('ok');
