// functions that compare what they are given with a big integer
const same = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${String(a)} instead of ${String(b)}`); };
const some = process.argv.length > 0; // not known
const isFive = x => x === 5n, notFive = x => x !== 5n, likeFive = x => x == 5n, isZero = x => x === 0n;
const isKind = x => typeof x === 'bigint' && x !== 1n || x === undefined;

const twice = x => { if (isFive(x)) return x * 2n; return 'no'; };
same(twice(some ? 5n : 6n), 10n, '5n is five');
same(twice(some ? 6n : 5n), 'no', '6n is not');
same(twice(some ? 5 : 5n), 'no', '5 is not');
same(twice(some ? undefined : 5n), 'no', 'undefined is not');
const rest = x => { if (notFive(x)) return x; return x + 1n; };
same(rest(some ? 5n : 6n), 6n, 'only 5n goes on');
same(rest(some ? undefined : 5n), undefined, 'undefined does not');
const like = x => { if (likeFive(x)) return typeof x; return 'no'; };
same([ 5n, 5, '5', undefined, null, 4n, [ 5 ] ].map(like).join(), 'bigint,number,string,no,no,no,object', '==');
const div = (a, b) => { if (isZero(b)) return null; return a / b; };
same(div(some ? 7n : 0n, some ? 0n : 1n), null, 'divided by zero');
same(div(some ? 7n : 0n, some ? 2n : 0n), 3n, 'divided by two');
const kind = x => { if (isKind(x)) return x === undefined ? 'nothing' : 'big'; return 'other'; };
same([ 0n, 1n, 2n, undefined, 1, 'x' ].map(kind).join(), 'big,other,big,nothing,other,other', 'two tests');
console.log('ok');
