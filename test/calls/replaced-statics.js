// functions of constructors that are called on another one by what was put in their place
const any = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x;
const wrong = [], seen = [];
const check = (what, a, b) => { if (a !== b) wrong.push(`${what}: ${String(a)}, expected ${String(b)}`); };
class List extends Array { }
class Later extends Promise { }
const { from, of } = Array, { resolve, all } = Promise;
Array.from = function (x) { seen.push('from'); return from.call(this, x); };
Array.of = function (...list) { seen.push('of'); return of.apply(this, list); };
Promise.resolve = function (x) { seen.push('resolve'); return resolve.call(this, x); };
Promise.all = function (x) { seen.push('all'); return all.call(this, x); };
const made = (...list) => list.map(x => `${x.constructor.name}${x.length ?? ''}`).join();

check('from', made(List.from([ 1, 2 ]), Array.from([ 1 ]), any(List).from([ 1, 2 ]), any(Array).from('abc')), 'List2,Array1,List2,Array3');
check('of', made(List.of(any(1), 2), Array.of(any(7)), any(List).of(1, 2), any(Array).of(3)), 'List2,Array1,List2,Array1');
check('resolve', made(Later.resolve(1), Promise.resolve(1), any(Later).resolve(1), any(Promise).resolve(1)), 'Later,Promise,Later,Promise');
check('all', made(Later.all([]), Promise.all([]), any(Later).all([])), 'Later,Promise,Later');
const asked = k => seen.filter(x => x === k).length;
check('asked', [ asked('from'), asked('of'), asked('all') ].join(), '4,4,3');

if (wrong.length) throw new Error(wrong.join('\n'));
console.log('replaced');
