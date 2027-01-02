// what comes from another prototype given to objects of the language
const is = (x, y) => { if (!Object.is(x, y)) throw new Error(`${String(x)} is not ${String(y)}`); };

const some = { from: 2, call: 3 };
Object.setPrototypeOf(Array, some);
is(Array.call, 3);
is(typeof Array.from, 'function');
is(Array.bind, undefined);
is(Array.prototype.slice.call([ 1, 2 ], 1)[0], 2);

Object.setPrototypeOf(Array.prototype, JSON.parse('{ "from": 2, "call": 3 }'));
is([].from, 2);
is([ 5 ].at(0), 5);
is([ process.argv.length ].call, 3);
is('from' in [ process.argv.length ], true);
is('from' in Array.prototype, true);
is('late' in Array.prototype, false);
is(typeof [].hasOwnProperty, 'function');
