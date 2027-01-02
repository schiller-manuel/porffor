'use strict';
// elements of an array that can't grow can still be defined again
const check = (name, got, want) => { if (String(got) !== String(want)) throw new Error(`${name}: got ${got}, want ${want}`); };
const unknown = x => process.argv.length > 90 ? null : x;
const tried = f => { try { return f(); } catch (e) { return e.name; } };
const flags = (a, k) => { const d = Object.getOwnPropertyDescriptor(a, k); return d && [ 'writable', 'enumerable', 'configurable' ].map(x => x in d ? Number(d[x]) : '-').join(''); };
const define = (a, k, d) => tried(() => { Object.defineProperty(a, k, d); return true; });

let a = unknown(Object.preventExtensions([ 1, 2, 3 ]));
check('no longer configurable', [ define(a, 0, { configurable: false }), flags(a, 0), a ], 'true,110,1,2,3');
check('read-only', [ define(a, 1, { writable: false }), flags(a, 1), tried(() => { a[1] = 5; }), a ], 'true,011,TypeError,1,2,3');
check('hidden', [ define(a, 2, { enumerable: false, value: 7 }), flags(a, 2), Object.keys(a), a[2] ], 'true,101,0,1,7');
check('getter', [ define(a, 2, { get: () => 9 }), flags(a, 2), a[2], a.join() ], 'true,-01,9,1,2,9');
check('getter where nothing can change', [ define(a, 0, { get: () => 9 }), a[0] ], 'TypeError,1');
check('new element', [ define(a, 3, { value: 1 }), a.length, 3 in a ], 'TypeError,3,false');
check('all of it', [ Object.isFrozen(a), Object.isExtensible(a), JSON.stringify(a), a.length ], 'false,false,[1,2,9],3');

a = unknown(Object.seal([ 1 ]));
check('sealed', [ define(a, 0, { writable: false }), flags(a, 0), tried(() => { a[0] = 5; }), a ], 'true,010,TypeError,1');
check('sealed for good', [ define(a, 0, { value: 2 }), define(a, 0, { enumerable: false }), define(a, 0, { get: () => 1 }), define(a, 0, { value: 1 }) ], 'TypeError,TypeError,TypeError,true');

a = unknown(Object.preventExtensions([ 1, , 3 ]));
check('hole', [ define(a, 1, { value: 1 }), define(a, 2, { writable: false }), flags(a, 2), 1 in a ], 'TypeError,true,011,false');
console.log('fine');
