// the functions of what goes over lists can be replaced through a key that is computed
const n = process.argv.length > 5 ? 2 : 1;
const is = (x, y, what) => { if (x !== y) throw new Error(`${what}: ${x} instead of ${y}`); };
const over = list => { const it = list.values(); it.next(); return it; };
is([ ...over([ 1, 2, n ]) ].join(), '2,1', 'as it was');
const proto = [ n ].values()['__pro' + (n > 5 ? '' : 'to__')];
proto.next = () => ({ done: true });
is([ ...over([ 1, 2, n ]) ].length, 0, 'another next');
