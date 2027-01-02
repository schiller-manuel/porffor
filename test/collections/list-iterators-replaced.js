// the functions of what goes over lists can be replaced
const n = process.argv.length > 5 ? 2 : 1;
const is = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
const over = list => { const it = list.values(); it.next(); return it; };
const proto = Object.getPrototypeOf([].values()), { next } = proto;
is([ ...over([ 1, 2, n ]) ].join(), '2,1', 'as it was');
proto.next = function () { const r = next.call(this); return r.done ? r : { value: r.value * 10, done: false }; };
is([ ...over([ 1, 2, n ]) ].join(), '20,10', 'another next');
let sum = 0;
for (const x of over([ 1, 2, n ])) sum += x;
is(sum, 30, 'in a loop');
proto.next = next;
is([ ...over([ 1, 2, n ]) ].join(), '2,1', 'put back');

let returned = 0;
Object.prototype.return = function () { returned++; return {}; };
for (const x of over([ 1, 2, n ])) break;
const [ first ] = over([ 1, 2, n ]);
for (const x of over([ 1, 2, n ])) ;
delete Object.prototype.return;
is(first + ' ' + returned, '2 2', 'a return all objects have');

proto.step = function () { return this.next().value; };
is(over([ 1, 2, n ]).step(), 2, 'one more function');
delete proto.step;
is(typeof over([ 1 ]).step, 'undefined', 'without it');
