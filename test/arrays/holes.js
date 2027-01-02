// holes, 0, -0, NaN and undefined are five different things in an array: each operation has to keep them apart,
// also in the room an array has left behind its last element
const show = x => {
  if (Object.is(x, -0)) return '-0';
  if (typeof x === 'string') return `'${x}'`;
  if (typeof x === 'bigint') return `${x}n`;
  if (!Array.isArray(x)) return x !== null && typeof x === 'object' ? `{${Object.keys(x)}}` : String(x);
  let out = '';
  for (let i = 0; i < x.length; i++) out += (i > 0 ? ' ' : '') + (i in x ? show(x[i]) : '_');
  return `[${out}]`;
};
const same = (what, got, want) => {
  if (show(got) !== want) throw new Error(`${what}: got ${show(got)}, want ${want}`);
};

// the same values as constant data and made at run time
const zero = Number('0'), nothing = [][0];
const makers = [
  () => [ 0, , -0, NaN, undefined, 1, , 'a', null, false ],
  () => [ zero, , -zero, zero / zero, nothing, zero + 1, , 'a', null, false ],
  () => {
    const a = [];
    a[9] = false;
    a[0] = zero;
    a[2] = -zero;
    a[3] = NaN;
    a[4] = undefined;
    a[5] = 1;
    a[7] = 'a';
    a[8] = null;
    return a;
  },
  () => {
    const a = [ 0, 7, -0, NaN, undefined, 1, 7, 'a', null, false, 5, 5, 5 ];
    delete a[1];
    delete a[6];
    a.length = 10;
    return a;
  },
  () => {
    const a = [ 5, 5, 0, , -0, NaN, undefined, 1, , 'a', null, false ];
    a.shift();
    a.shift();
    return a;
  }
];
const ALL = "[0 _ -0 NaN undefined 1 _ 'a' null false]";

for (const [ k, make ] of makers.entries()) {
  const on = (what, fn, want) => same(`${what} of array ${k}`, fn(make()), want);
  on('elements', a => a, ALL);
  on('literal length', a => a.length, '10');
  on('keys', a => Object.keys(a).join(), "'0,2,3,4,5,7,8,9'");
  on('values', a => Object.values(a), "[0 -0 NaN undefined 1 'a' null false]");
  on('entries', a => Object.entries(a), "[['0' 0] ['2' -0] ['3' NaN] ['4' undefined] ['5' 1] ['7' 'a'] ['8' null] ['9' false]]");
  on('own', a => [ a.hasOwnProperty(0), a.hasOwnProperty(1), Object.hasOwn(a, 2), Object.hasOwn(a, 6), 4 in a, 6 in a, 10 in a ], '[true false true false true false false]');
  on('for in', a => { const out = []; for (const i in a) out.push(i); return out.join(); }, "'0,2,3,4,5,7,8,9'");
  on('for of', a => { const out = []; for (const x of a) out.push(x); return out; }, "[0 undefined -0 NaN undefined 1 undefined 'a' null false]");
  on('spread', a => [ ...a ], "[0 undefined -0 NaN undefined 1 undefined 'a' null false]");
  on('spread between', a => [ 1, ...a, 2 ], "[1 0 undefined -0 NaN undefined 1 undefined 'a' null false 2]");
  on('iterated keys', a => [ ...a.keys() ].join(), "'0,1,2,3,4,5,6,7,8,9'");
  on('iterated entries', a => [ ...a.entries() ].slice(0, 3), '[[0 0] [1 undefined] [2 -0]]');
  on('Array.from', a => Array.from(a), "[0 undefined -0 NaN undefined 1 undefined 'a' null false]");
  on('destructured', a => { const [ x, y, z, ...rest ] = a; return [ x, y, z, rest ]; }, "[0 undefined -0 [NaN undefined 1 undefined 'a' null false]]");
  on('defaults', a => { const [ x = 8, y = 8, z = 8, , w = 8 ] = a; return [ x, y, z, w ]; }, '[0 8 -0 8]');
  on('slice', a => a.slice(), ALL);
  on('slice of a part', a => a.slice(1, 4), '[_ -0 NaN]');
  on('concat', a => a.concat([ , 0 ], 0, -0), "[0 _ -0 NaN undefined 1 _ 'a' null false _ 0 0 -0]");
  on('reverse', a => a.reverse(), "[false null 'a' _ 1 undefined NaN -0 _ 0]");
  on('toReversed', a => a.toReversed(), "[false null 'a' undefined 1 undefined NaN -0 undefined 0]");
  on('with', a => a.with(5, 0), "[0 undefined -0 NaN undefined 0 undefined 'a' null false]");
  on('splice', a => { const out = a.splice(1, 3, -0, 0); return [ out, a ]; }, "[[_ -0 NaN] [0 -0 0 undefined 1 _ 'a' null false]]");
  on('splice to fewer', a => { a.splice(0, 5); a.length = 7; return a; }, "[1 _ 'a' null false _ _]");
  on('splice to more', a => { a.splice(1, 0, 0, undefined, -0); return a; }, "[0 0 undefined -0 _ -0 NaN undefined 1 _ 'a' null false]");
  on('toSpliced', a => a.toSpliced(0, 6), "[undefined 'a' null false]");
  on('unshift', a => { a.unshift(0, -0); return a; }, "[0 -0 0 _ -0 NaN undefined 1 _ 'a' null false]");
  on('shift', a => { const out = [ a.shift(), a.shift(), a.shift() ]; return [ out, a ]; }, "[[0 undefined -0] [NaN undefined 1 _ 'a' null false]]");
  on('pop', a => { a.length = 7; const out = [ a.pop(), a.pop(), a.pop() ]; return [ out, a ]; }, '[[undefined 1 undefined] [0 _ -0 NaN]]');
  on('push', a => { a.length = 11; a.push(0, -0); return a; }, "[0 _ -0 NaN undefined 1 _ 'a' null false _ 0 -0]");
  on('fill', a => a.fill(0, 1, 3).fill(-0, 6, 7), "[0 0 0 NaN undefined 1 -0 'a' null false]");
  on('copyWithin', a => a.copyWithin(0, 5, 8), "[1 _ 'a' NaN undefined 1 _ 'a' null false]");
  on('indexOf', a => [ a.indexOf(0), a.indexOf(-0), a.indexOf(0, 1), a.indexOf(undefined), a.indexOf(NaN), a.indexOf(null), a.indexOf(false) ], '[0 0 2 4 -1 8 9]');
  on('lastIndexOf', a => [ a.lastIndexOf(0), a.lastIndexOf(-0, 1), a.lastIndexOf(undefined), a.lastIndexOf(NaN) ], '[2 0 4 -1]');
  on('includes', a => [ a.includes(0), a.includes(-0, 3), a.includes(undefined), a.includes(undefined, 5), a.includes(undefined, 7), a.includes(NaN) ], '[true false true true false true]');
  on('at', a => [ a.at(0), a.at(1), a.at(-8), a.at(10) ], '[0 undefined -0 undefined]');
  on('join', a => a.join(), "'0,,0,NaN,,1,,a,,false'");
  on('join with a long separator', a => a.join(' - '), "'0 -  - 0 - NaN -  - 1 -  - a -  - false'");
  on('join as wide text', a => a.concat('\u20ac').join('\u20ac'), "'0\u20ac\u20ac0\u20acNaN\u20ac\u20ac1\u20ac\u20aca\u20ac\u20acfalse\u20ac\u20ac'");
  on('toString', a => String(a), "'0,,0,NaN,,1,,a,,false'");
  on('JSON', a => JSON.stringify(a), `'[0,null,0,null,null,1,null,"a",null,false]'`);
  on('JSON with room', a => JSON.stringify([ a.slice(0, 3) ], null, 1), "'[\n [\n  0,\n  null,\n  0\n ]\n]'");
  on('sort', a => a.sort(), "[0 -0 1 NaN 'a' false null undefined _ _]");
  on('toSorted', a => a.toSorted(), "[0 -0 1 NaN 'a' false null undefined undefined undefined]");
  on('sort with a function', a => a.sort((x, y) => String(y) < String(x) ? -1 : String(y) > String(x) ? 1 : 0), "[null false 'a' NaN 1 0 -0 undefined _ _]");
  on('map', a => a.map(x => x), ALL);
  on('filter', a => a.filter(() => true), "[0 -0 NaN undefined 1 'a' null false]");
  on('forEach', a => { const out = []; a.forEach((x, i) => out.push(i)); return out.join(); }, "'0,2,3,4,5,7,8,9'");
  on('some and every', a => [ a.some(x => x === undefined), a.every(x => x !== 7) ], '[true true]');
  on('reduce', a => a.reduce((s, x) => s + 1, 0) + a.reduceRight((s, x) => s + 1, 0), '16');
  on('find', a => [ a.findIndex(x => x === undefined), a.findLastIndex(x => x === undefined), a.find(x => Object.is(x, -0)) ], '[1 6 -0]');
  on('flat', a => [ 1, a, [ [ 0, , -0 ] ] ].flat(), "[1 0 -0 NaN undefined 1 'a' null false [0 _ -0]]");
  on('flatMap', a => a.flatMap(x => [ x, , 0 ]).length, '16');
  on('apply', a => Math.max.apply(null, a.slice(0, 3)), 'NaN');
  on('spread arguments', a => ((...rest) => rest)(...a), "[0 undefined -0 NaN undefined 1 undefined 'a' null false]");
  on('few spread arguments', a => ((x, y, z) => [ x, y, z ])(...a.slice(0, 3)), '[0 undefined -0]');
  on('spread before others', a => ((x, y, z, w) => [ x, y, z, w ])(...a.slice(1, 3), 0, -0), '[undefined -0 0 -0]');
  on('applied arguments', a => (function () { return [ arguments.length, arguments[0], arguments[1], arguments[2], 1 in arguments ]; }).apply(null, a), '[10 0 undefined -0 true]');
  on('Reflect.apply', a => Reflect.apply((...rest) => rest, null, a.slice(0, 3)), '[0 undefined -0]');
  on('new', a => new (class { constructor(...rest) { this.rest = rest; } })(...a.slice(0, 3)).rest, '[0 undefined -0]');
  on('truthy', a => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i]) n += 1 << i; return n; }, String(1 << 5 | 1 << 7));
  on('==', a => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] == 0) n += 1 << i; return n; }, String(1 | 1 << 2 | 1 << 9));
  on('Object.is', a => a.findIndex(x => Object.is(x, 0)), '0');
  on('structuredClone', a => structuredClone(a), ALL);
  on('frozen', a => Object.isFrozen(Object.freeze(a)), 'true');
}

// what lies behind the last element comes back as holes
{
  const a = [ 1, 2, 3, 4, 5, 6 ];
  a.length = 2;
  a.length = 5;
  same('a cut and longer array', a, '[1 2 _ _ _]');
  a[7] = 0;
  same('an array with a gap', a, '[1 2 _ _ _ _ _ 0]');
  a.length = 100;
  a.push(-0);
  same('a long one', [ a.length, a.indexOf(-0), a[99], a[100], a.filter(() => true) ], '[101 7 undefined -0 [1 2 0 -0]]');
  while (a.length > 7) a.pop();
  a.push(0);
  same('a short one again', a, '[1 2 _ _ _ _ _ 0]');

  const queue = [];
  for (let i = 0; i < 300; i++) {
    queue.push(i % 3 ? 0 : -0, i);
    if (i % 2) queue.shift();
  }
  queue.length = 460;
  same('a queue', [ queue.includes(undefined), queue.slice(-14), queue.length ], '[true [0 298 0 299 _ _ _ _ _ _ _ _ _ _] 460]');

  const holes = new Array(5), filled = new Array(3).fill(0), of = Array.of(0, -0, undefined);
  same('new arrays', [ holes, filled, of, new Array(0, -0), Array(2), Array.from({ length: 2 }) ], '[[_ _ _ _ _] [0 0 0] [0 -0 undefined] [0 -0] [_ _] [undefined undefined]]');
  holes[3] = 0;
  delete filled[1];
  same('later changes', [ holes, filled ], '[[_ _ _ 0 _] [0 _ 0]]');
}

// arrays of numbers only, which have ways of their own
{
  const numbers = [ 3, 0, , -1, 0.5, , 0, 2 ];
  same('sorted up', numbers.slice().sort((a, b) => a - b), '[-1 0 0 0.5 2 3 _ _]');
  same('sorted down', numbers.slice().sort((a, b) => b - a), '[3 2 0.5 0 0 -1 _ _]');
  same('sorted copy', numbers.toSorted((a, b) => a - b), '[-1 0 0 0.5 2 3 undefined undefined]');
  same('with -0', [ 1, -0, 0, , -1, -0 ].sort((a, b) => a - b), '[-1 -0 0 -0 1 _]');
  same('as text', [ 10, 0, , 9, -0, 1 ].sort(), '[0 -0 1 10 9 _]');
  same('mixed', [ '2', 0, , true, null, '-1' ].sort((a, b) => a - b), "['-1' 0 null true '2' _]");
  same('joined', [ numbers.join('+'), [ 0 ].join(), [ , ].join(), [ , 0 ].join(), [ 0, , ].join(''), [ -0, 0.5 ].join() ], "['3+0++-1+0.5++0+2' '0' '' ',0' '0' '0,0.5']");
  const many = [];
  for (let i = 0; i < 100; i++) if (i % 7) many[i] = i % 5;
  many.sort((a, b) => a - b);
  same('a long sorted one', [ many.length, many.indexOf(1), many.lastIndexOf(4), many[85], 85 in many, 84 in many ], `[100 ${many.filter(x => x === 0).length} 84 undefined false true]`);
}

// loops over numbers read and write elements in place
{
  const sum = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; };
  const bits = a => { let s = 0; for (let i = 0; i < a.length; i++) s ^= a[i]; return s; };
  const signs = a => { let s = 1; for (let i = 0; i < a.length; i++) s *= 1 / a[i]; return s; };
  const count = a => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i]) n++; return n; };
  const scale = (a, by) => { for (let i = 0; i < a.length; i++) a[i] = a[i] * by; return a; };
  const clear = (a, n) => { for (let i = 0; i < n; i++) a[i] = 0; return a; };
  const whole = a => { let s = 0; for (let i = 0; i < a.length; i++) s = s * 3 + (a[i] & 15); return s; };
  const plain = [ 0, 3, 0, 5, -0 ], gaps = [ 0, 3, , 5, -0 ];
  same('sums', [ sum(plain), sum(gaps), sum([ -0 ]), bits(plain), bits(gaps), whole(plain), whole(gaps) ], '[8 NaN 0 6 6 96 96]');
  same('signs', [ signs([ 0 ]), signs([ -0 ]), signs([ , ]) ], '[Infinity -Infinity NaN]');
  same('counts', [ count(plain), count(gaps), count([ , 0, NaN, undefined, null, '', 'x' ]) ], '[2 2 1]');
  same('scaled', [ scale(plain, -1), scale(gaps.slice(), 2), scale([ 1, , 'x' ], 0) ], '[[-0 -3 -0 -5 0] [0 6 NaN 10 -0] [0 NaN NaN]]');
  same('cleared', [ clear([], 6), clear([ , , 'x', 4 ], 3), clear(new Array(3), 2) ], '[[0 0 0 0 0 0] [0 0 0 4] [0 0 _]]');
  const rows = [ [ 0, , 1 ], [ , -0 ] ];
  let zeros = 0, missing = 0;
  for (let i = 0; i < rows.length; i++) for (let j = 0; j < rows[i].length; j++) {
    if (rows[i][j] === 0) zeros++;
    if (rows[i][j] === undefined) missing++;
  }
  same('rows', [ zeros, missing ], '[2 2]');
}

// keys of maps and sets, some of them deleted
{
  const map = new Map([ [ 0, 'zero' ], [ -0, 'minus' ], [ NaN, 'nan' ], [ undefined, 0 ], [ 1, -0 ], [ 0n, 'big' ], [ '0', undefined ] ]);
  same('a map', [ map.size, map.get(0), map.get(-0), map.get(0n), map.get('0'), map.has('0'), map.get(undefined), map.get(1) ], "[6 'minus' 'minus' 'big' undefined true 0 -0]");
  same('keys', [ ...map.keys() ], "[0 NaN undefined 1 0n '0']");
  same('values', [ ...map.values() ], "['minus' 'nan' 0 -0 'big' undefined]");
  map.delete(0);
  map.delete(1);
  same('without some', [ ...map ], "[[NaN 'nan'] [undefined 0] [0n 'big'] ['0' undefined]]");
  same('from', Array.from(map.values()), "['nan' 0 'big' undefined]");
  map.set(-0, -0);
  same('and again', [ [ ...map ].at(-1), map.has(0), map.has(1), map.has(0n) ], '[[0 -0] true false true]');
  const big = new Map([ [ 0n, 1 ] ]);
  same('a BigInt only', [ big.has(0), big.has(-0), big.has(0n), big.has(2n ** 70n), big.set(2n ** 70n, 0).has(2n ** 70n) ], '[false false true false true]');

  const set = new Set([ 0, 1, 2, 3, -0, undefined, NaN, NaN ]);
  set.delete(0);
  set.delete(2);
  same('a set', [ set.size, [ ...set ], [ 9, ...set, 9 ], [ ...set.entries() ][0] ], '[4 [1 3 undefined NaN] [9 1 3 undefined NaN 9] [1 1]]');
  for (let i = 0; i < 100; i++) set.add(i);
  for (let i = 1; i < 100; i++) set.delete(i);
  same('a small one again', [ ...set ], '[undefined NaN 0]');
  same('of holes', [ ...new Set([ , 0, , -0 ]) ], '[undefined 0]');
  same('a map of undefined', [ ...new Map([ [ undefined, undefined ], [ 0, 0 ] ]).entries() ], '[[undefined undefined] [0 0]]');
}

// lists made of objects
{
  const o = { a: 0, b: -0, c: undefined, get d() { return 0; }, 7: NaN };
  same('of an object', [ Object.values(o), Object.entries(o).flat() ], "[[NaN 0 -0 undefined 0] ['7' NaN 'a' 0 'b' -0 'c' undefined 'd' 0]]");
  same('without a getter', Object.values({ a: 0, b: -0, c: undefined }), '[0 -0 undefined]');
  const dictionary = {};
  for (let i = 0; i < 40; i++) dictionary[`k${i}`] = i % 4 ? 0 : undefined;
  for (let i = 3; i < 40; i++) delete dictionary[`k${i}`];
  same('of a dictionary', Object.entries(dictionary), "[['k0' undefined] ['k1' 0] ['k2' 0]]");
  same('of groups', Object.values(Object.groupBy([ 0, , -0 ], x => String(x))), '[[0 -0] [undefined]]');
  same('of iterators', [ [ , 0 ].values().next().value, [ , 0 ][Symbol.iterator]().toArray(), [ 0, , 5 ].values().map(x => x).toArray() ], '[undefined [undefined 0] [0 undefined 5]]');
}

// the end of an iteration, holes and changes while it runs
{
  const a = [ 0, , 2 ], steps = [], it = a[Symbol.iterator]();
  steps.push(it.next().value, it.next().value);
  a.push(0);
  steps.push(it.next().value, it.next().value, it.next().done);
  a.push(1);
  same('steps', [ steps, it.next().done ], '[[0 undefined 2 0 true] true]');
  const seen = [];
  const b = [ 0, 1, , 3 ];
  for (const x of b) {
    seen.push(x);
    if (x === 1) b.length = 3;
  }
  same('a shorter one', seen, '[0 1 undefined]');
}

// a hole can have something behind it
Array.prototype[1] = 'behind';
try {
  const a = [ 0, , -0 ];
  same('inherited', [ a[1], [ ...a ][1], a.includes('behind'), a.indexOf('behind'), a.join(), JSON.stringify(a), Math.min(...a), 1 in a, Object.hasOwn(a, 1) ].join('|'), "'behind|behind|true|1|0,behind,0|[0,\"behind\",0]|NaN|true|false'");
  same('changed', [ a.slice().hasOwnProperty(1), a.shift(), a[0], a.pop(), a.length ], "[true 0 'behind' -0 1]");
} finally {
  delete Array.prototype[1];
}
console.log('ok');
