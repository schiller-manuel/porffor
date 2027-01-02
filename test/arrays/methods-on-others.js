// methods of arrays called on objects that only have a length and numbers, or not even that
const check = (got, want, what) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
const { push, pop, shift, unshift, splice, sort, reverse, fill, map, filter, forEach, some, every, find, findIndex, findLast, findLastIndex, reduce, reduceRight, slice, concat, join, indexOf, lastIndexOf, includes, at, flat, flatMap, toString } = Array.prototype;
const n = process.argv.length > 90 ? 2 : 3;
const list = () => ({ 0: { v: 5 }, 1: { v: 2 }, 2: { v: 8 }, length: n, name: 'list' }), texts = () => ({ 0: 'b', 1: 'a', 2: 'c', length: n });

// what they find in there keeps what it has
check(map.call(list(), x => x.v), [ 5, 2, 8 ], 'map');
check(filter.call(list(), (x, i) => x.v > 2 && i >= 0), [ { v: 5 }, { v: 8 } ], 'filter');
let sum = 0;
forEach.call(list(), (x, i, o) => { sum += x.v * i + o.length + o.name.length; });
check(sum, 39, 'forEach');
check([ some.call(list(), x => x.v > 7), every.call(list(), x => x.v > 7), find.call(list(), x => x.v < 5), findIndex.call(list(), x => x.v < 5), findLast.call(list(), x => x.v > 2), findLastIndex.call(list(), x => x.v > 9) ],
  [ true, false, { v: 2 }, 1, { v: 8 }, -1 ], 'searching');
check([ reduce.call(list(), (r, x) => r + x.v, 0), reduceRight.call(texts(), (r, x) => r + x), reduce.call(texts(), (r, x, i, o) => r + x + i + o.length) ], [ 15, 'cab', 'ba13c23' ], 'reduce');
check([ slice.call(texts(), 1), slice.call(texts(), -2, -1), join.call(texts(), '-'), join.call({ length: n }), at.call(texts(), -1), at.call(texts(), n) ], [ [ 'a', 'c' ], [ 'a' ], 'b-a-c', ',,', 'c', undefined ], 'parts');
check([ indexOf.call(texts(), 'a'), lastIndexOf.call(texts(), 'x'), includes.call(texts(), 'c'), includes.call({ length: 1 }, undefined) ], [ 1, -1, true, true ], 'places');
const own = list(), all = concat.call(own, [ 1 ], own, 'x', [ [ 2 ] ]);
check([ all.length, all[0] === own, all[2] === own, all[1], all[3], all[4] ], [ 5, true, true, 1, 'x', [ 2 ] ], 'concat takes them whole');
check([ flat.call({ 0: [ 1 ], 1: 2, 2: [ [ 3 ] ], length: n }), flatMap.call(texts(), (x, i) => i ? [ x, i ] : x) ], [ [ 1, 2, [ 3 ] ], [ 'b', 'a', 1, 'c', 2 ] ], 'flat');
check([ toString.call({ join: () => 'own' }), toString.call({}), toString.call({ join: 5, [Symbol.toStringTag]: 'T' }), toString.call({ join() { return this.length; }, length: 4 }) ], [ 'own', '[object Object]', '[object T]', 4 ], 'toString');

// the ones that change them
const o = {};
check([ push.call(o, { v: 1 }, { v: 2 }), push.call(o), push.call(o, 'x'), o ], [ 2, 2, 3, { 0: { v: 1 }, 1: { v: 2 }, 2: 'x', length: 3 } ], 'push');
o[0].v++;
check([ pop.call(o), shift.call(o), o, 1 in o, 2 in o ], [ 'x', { v: 2 }, { 0: { v: 2 }, length: 1 }, false, false ], 'pop and shift');
check([ unshift.call(o, 'first', null), o ], [ 3, { 0: 'first', 1: null, 2: { v: 2 }, length: 3 } ], 'unshift');
check([ splice.call(o, 1, 1, 'a', 'b'), o ], [ [ null ], { 0: 'first', 1: 'a', 2: 'b', 3: { v: 2 }, length: 4 } ], 'splice');
check([ splice.call(o, 0, 3), o, Object.keys(o).join() ], [ [ 'first', 'a', 'b' ], { 0: { v: 2 }, length: 1 }, '0,length' ], 'splice that makes it shorter');
check([ sort.call(texts()), sort.call(list(), (a, b) => a.v - b.v), reverse.call(texts()) ], [ { 0: 'a', 1: 'b', 2: 'c', length: 3 }, { 0: { v: 2 }, 1: { v: 5 }, 2: { v: 8 }, length: 3, name: 'list' }, { 0: 'c', 1: 'a', 2: 'b', length: 3 } ], 'sort and reverse');
const holes = reverse.call({ 0: 'only', length: 3 });
check([ holes, 0 in holes ], [ { 2: 'only', length: 3 }, false ], 'reverse with holes');
const r = { length: 2, kept: 1 };
check([ fill.call(r, { v: 0 }) === r, r[0] === r[1], r ], [ true, true, { 0: { v: 0 }, 1: { v: 0 }, length: 2, kept: 1 } ], 'fill');
const none = texts(), given = [];
fill.call(none);
fill.call({ length: n, set 0(v) { given.push(typeof v); } });
check([ none[0] === undefined, typeof none[2], 1 in none, given ], [ true, 'undefined', true, [ 'undefined' ] ], 'fill without a value');
const bare = [ 1, n ], any = [ 7, n ];
bare.fill();
any[[ 'map', 'fill' ][n - 2]]();
check([ bare[0] === undefined, typeof bare[1], any[0] === undefined, typeof any[1] ], [ true, 'undefined', true, 'undefined' ], 'arrays filled without a value');

// lengths of all kinds, and what is asked for one
check([ push.call({ length: '2' }, 1), push.call({ length: -5 }, 1), push.call({ length: 1.9 }, 1), push.call({ length: null }, 1) ], [ 3, 1, 2, 1 ], 'other lengths');
let asked = 0;
const lazy = { get length() { asked++; return { valueOf: () => n }; }, get 1() { asked += 10; return { v: 4 }; } };
check([ map.call(lazy, x => x.v).join(), asked ], [ ',4,', 11 ], 'getters');
const far = { length: 2 ** 32, [2 ** 32 - 1]: 'far' };
check([ indexOf.call(far, 'far', 2 ** 32 - 3), findLastIndex.call(far, x => x), push.call(far, 'more'), far[2 ** 32] ], [ 4294967295, 4294967295, 4294967297, 'more' ], 'more than an array can have');
check([ far.length === 4294967297, far.length > 2 ** 32, pop.call(far), far.length === 2 ** 32 ], [ true, true, 'more', true ], 'its length after that');

// what isn't there comes from the prototypes
const above = Object.create({ 1: { v: 'above' } }, { 0: { value: { v: 'own' } }, length: { value: n, writable: true } });
check([ map.call(above, x => x?.v).join(), filter.call(above, () => true).length ], [ 'own,above,', 2 ], 'prototypes');
class Stack { constructor() { this.length = 0; } top() { return this[this.length - 1]; } }
Object.assign(Stack.prototype, { push, pop, each: forEach });
const stack = new Stack();
stack.push({ v: 1 }, { v: 2 }); stack.push({ v: 3 });
stack.top().v = 'x';
let seen = '';
stack.each((x, i) => { seen += x.v + i; });
check([ seen, stack.pop(), stack.length, stack.top(), Object.keys(stack).join() ], [ '13x2', { v: 'x' }, 2, { v: 2 }, '0,1,length' ], 'methods of a class');

// each length is asked for its number by nothing else
const turned = [];
const lengths = [ { length: { valueOf() { turned.push('push'); return n; } } }, { length: { valueOf: null, toString() { turned.push('fill'); return '2'; } } }, { 1: 'b', length: { [Symbol.toPrimitive](hint) { turned.push(hint); return 2; } } }, { 0: 'c', length: { valueOf() { turned.push('pop'); return 1; } } } ];
check([ push.call(lengths[0], 'x'), Object.keys(fill.call(lengths[1], 'y')).join(), indexOf.call(lengths[2], 'b'), pop.call(lengths[3]), turned ], [ 4, '0,1,length', 1, 'c', [ 'push', 'fill', 'number', 'pop' ] ], 'lengths that are objects');

// one place for lists of all kinds
const doubled = l => map.call(l, x => x.v * 2).join(), add = (l, v) => { push.call(l, { v }); return doubled(l); };
const kinds = [ list(), [ { v: 1 } ], stack, Object.assign(() => {}, { 0: { v: 7 } }) ];
check(kinds.map(doubled), [ '10,4,16', '2', '2,4', '' ], 'different ones');
check([ add(kinds[0], 1), add(kinds[1], 2), add(kinds[2], 3) ], [ '10,4,16,2', '2,4', '2,4,6' ], 'different ones that grow');
kinds[2].top().v = 5;
check([ stack.top(), kinds[0].name ], [ { v: 5 }, 'list' ], 'what they got');
check([ slice.call(function (a, b) {}).length, map.call(Object.assign(function (a) {}, { 0: 'f' }), x => x + 1), join.call(Math), concat.call(Math, 1).length ], [ 2, [ 'f1' ], '', 2 ], 'functions and the like');

const fails = (f, what) => { let e; try { f(); } catch (x) { e = x; } check(e instanceof TypeError, true, what); };
const ice = Object.freeze({ 0: 'a', length: 1 }), fixed = { get length() { return 1; }, 0: 'a' };
fails(() => push.call(ice, 1), 'push on a frozen one');
fails(() => sort.call(Object.freeze({ 0: 'b', 1: 'a', length: 2 })), 'sort on a frozen one');
fails(() => pop.call(fixed), 'pop with a length that is only read');
fails(() => push.call(function () {}, 1), 'push on a function');
fails(() => map.call(texts(), {}), 'map without a function');
fails(() => forEach.call(n > 2 ? null : texts(), () => {}), 'nothing to go through');
check([ ice, 0 in fixed ], [ { 0: 'a', length: 1 }, false ], 'what is left after that');
console.log('fine');
