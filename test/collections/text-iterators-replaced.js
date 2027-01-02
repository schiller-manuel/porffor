// the functions of what goes over a text can be replaced
const n = process.argv.length > 5 ? 2 : 1;
const is = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
const over = () => { const it = ('ab' + n * 3)[Symbol.iterator](); it.next(); return it; };
const proto = Object.getPrototypeOf(over()), { next } = proto;
is([ ...over() ].join(), 'b,3', 'as it was');
proto.next = function () { const r = next.call(this); return r.done ? r : { value: '<' + r.value + '>', done: false }; };
is([ ...over() ].join(), '<b>,<3>', 'another next');
let s = '';
for (const x of over()) s += x;
is(s, '<b><3>', 'another next, in a loop');
proto.next = next;
is([ ...over() ].join(), 'b,3', 'put back');

const own = String.prototype[Symbol.iterator];
String.prototype[Symbol.iterator] = function* () { yield this.length; yield 'end'; };
is([ ...('ab' + n)[Symbol.iterator]() ].join(), '3,end', 'another iterator');
String.prototype[Symbol.iterator] = own;
is([ ...'ab' + n ].join(), 'a,b,1', 'put back');
