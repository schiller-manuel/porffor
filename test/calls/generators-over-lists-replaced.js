// what a list's iterator has can be replaced, yield* asks it then
const n = process.argv.length > 5 ? 2 : 1;
const is = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
const show = r => `${r.done} ${r.value}`;
function* list() { const r = yield* [ n, 2, 3 ].values(); yield 'then ' + r; }
const log = [], proto = Object.getPrototypeOf([][Symbol.iterator]());
proto.return = function (v) { log.push(v); return { value: 'mine ' + v, done: true }; };
let g = list();
g.next();
is(show(g.return(4)), 'true mine 4', 'a return');
is(log.join(), '4', 'asked once');
delete proto.return;
g = list();
g.next();
is(show(g.return(4)), 'true 4', 'no return');

const { next } = proto;
proto.next = function (...given) { log.push(given.length + ' ' + given[0]); return next.call(this); };
g = list();
is([ g.next(7), g.next(8), g.next(), g.next() ].map(show).join(), 'false 1,false 2,false 3,false then undefined', 'another next');
is(log.join(), '4,1 undefined,1 8,1 undefined,1 undefined', 'is given what the generator gets');
proto.next = next;
is([ ...list() ].join(), '1,2,3,then undefined', 'put back');
