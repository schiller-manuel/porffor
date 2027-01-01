// a list's own iterator and the one all lists have, both of the program
const n = process.argv.length > 5 ? 2 : 1;
const is = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
function* plain(x) { yield* x; }
function* given(x) { yield* x; }
const own = [ n, 2 ];
is([ ...given(own) ].join(), '1,2', 'without one');
own[Symbol.iterator] = function* () { const a = yield this.length; yield a; };
const g = given(own);
is([ g.next(), g.next(5), g.next() ].map(r => r.value).join(), '2,5,', 'its own gets what is sent');
is([ ...plain([ n, 2 ]) ].join(), '1,2', 'others');
Array.prototype[Symbol.iterator] = function* () { for (let i = this.length; i--;) yield this[i]; };
is([ ...plain([ n, 2 ]) ].join(), '2,1', 'all lists');
Set.prototype[Symbol.iterator] = function* () { yield this.size; };
is([ ...plain(new Set([ n, 2 ])) ].join(), '2', 'all sets');
