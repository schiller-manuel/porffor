// small arrays have their elements in the same block: growing, moving and writing into old ones
let failed = 0;
const check = (what, got, expected) => {
  if (got !== expected) { failed++; console.log(`${what}: ${got}, expected ${expected}`); }
};
const n = process.argv.length > 9 ? 9 : 30000, one = process.argv.length > 9 ? 2 : 1;
const waste = () => { let s = 0; for (let i = 0; i < n; i++) { const l = [ i, { i } ]; s += l.length; } return s; };

// old arrays get young values, those are only found through them
const pair = (a, b) => [ a, b ];
const pairs = [], lists = [], tuples = [];
for (let i = 0; i < n; i++) {
  const p = pair('k' + i, { v: i });
  if (i % 500 === 0) { pairs.push(p); lists.push([]); tuples.push([ i, 'x' + i, null ]); }
}
waste();
for (let i = 0; i < pairs.length; i++) {
  pairs[i][1] = { v: i + one };
  tuples[i][2] = pairs[i];
  for (let k = 0; k < i; k++) lists[i].push({ at: k * one });
}
waste();
let a = 0, b = 0, c = 0;
for (const [ k, v ] of pairs) a += k.length + v.v;
for (const l of lists) for (let k = 0; k < l.length; k++) { b += l[k].at; if (l[k].at === k) c++; }
check('pairs', a, 2166);
check('lists', b, 34220);
check('in order', c, 1770);
check('tuples', tuples.map(t => t[2][1].v - t[0] / 500 + t[1].length).reduce((x, y) => x + y, 0), 396);

// every length, every kind of element
const lengths = f => { let s = ''; for (let m = 0; m <= 20; m += m < 3 ? 1 : 4) { const l = []; for (let k = 0; k < m; k++) l.push(f(k)); s += `${l.length} ${l[0]} ${l[m - 1]} ${l[m]}, `; } return s.slice(-60); };
check('ints', lengths(k => k * one), 'd, 11 0 10 undefined, 15 0 14 undefined, 19 0 18 undefined, ');
check('large ints', lengths(k => k * 2 ** 40 * one), ' 0 15393162788864 undefined, 19 0 19791209299968 undefined, ');
check('doubles', lengths(k => k * one + .5), '.5 undefined, 15 0.5 14.5 undefined, 19 0.5 18.5 undefined, ');
check('texts', lengths(k => 'a' + k * one), 'a0 a10 undefined, 15 a0 a14 undefined, 19 a0 a18 undefined, ');
check('booleans', lengths(k => k * one > 3), 'ndefined, 15 false true undefined, 19 false true undefined, ');
const twenty = x => [ x, x + 1, x + 2, x + 3, x + 4, x + 5, x + 6, x + 7, x + 8, x + 9, x + 10, x + 11, x + 12, x + 13, x + 14, x + 15, x + 16, x + 17, x + 18, x + 19 ];
const objects = x => [ { x }, { x: x + 1 }, { x: x + 2 }, { x: x + 3 }, { x: x + 4 } ];
check('twenty', twenty(one).join(), '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20');
check('objects', objects(one).map(o => o.x).join(), '1,2,3,4,5');
const mixed = x => [ x, 'b', null, undefined, x === 1, { x }, 1.5 ];
check('mixed', JSON.stringify(mixed(one)), '[1,"b",null,null,true,{"x":1},1.5]');
check('hole', [ one, , 3 ].map(x => x * 2).join('|'), '2||6');

// queues, from both ends
const q = [ { d: one }, { d: 2 } ];
let t = 0, rounds = 0;
while (q.length > 0 && t < 3000) { const x = q.shift(); t += x.d; rounds++; q.push({ d: x.d + 1 }); if (rounds % 3 === 0) q.push({ d: 1 }); if (rounds % 50 === 0) waste(); }
check('queue', `${t} ${rounds} ${q.length} ${q[0].d} ${q[q.length - 1].d}`, '3003 765 257 1 1');
const small = [ one, 2, 3 ];
small.shift(); small.push(4); small.shift(); small.push(5, 6, 7, 8, 9); small.unshift(0);
check('shifted', small.join(), '0,3,4,5,6,7,8,9');

// what changes them in other ways
const l = [ 3, one, 2 ];
l[l.length] = 9; l[7] = 8;
check('beyond', `${l.length} ${l.join()} ${4 in l}`, '8 3,1,2,9,,,,8 false');
l.length = 2; l.push(5);
check('cut', l.join(), '3,1,5');
l.splice(1, 1, 'a', 'b', 'c', 'd', 'e');
check('splice', l.join(), '3,a,b,c,d,e,5');
check('slice', `${l.slice(1, 3)} ${l.slice(-2)} ${l.slice(9).length} ${l.concat([ 'x' ], one).length}`, 'a,b e,5 0 9');
check('sorted', [ 3, one, 2 ].sort((x, y) => x - y).concat([ 9, 8 ].reverse()).join(), '1,2,3,8,9');
while (l.length) l.pop();
l.push('z');
check('emptied', `${l} ${l.length}`, 'z 1');

// texts and patterns make them as well
const words = 'the quick brown fox jumps over the lazy dog'.repeat(one).split(' ');
check('split', words.map(w => w.split('').reverse().join('')).join(' '), 'eht kciuq nworb xof spmuj revo eht yzal god');
const m = /(\w)(\d+)(x)?/.exec('__a12'.slice(one)), all = 'a1b22c333'.match(/\d+/g);
check('exec', `${m.length} ${m[1]} ${m[2]} ${m[3]} ${m.index}`, '4 a 12 undefined 1');
all.push('4', '5', '6', '7');
check('match', all.join(), '1,22,333,4,5,6,7');
// they can become old while they are being filled
const kept = [];
let lost = 0;
for (let i = 0; i < n * 8; i++) {
  const l = i & 1 ? `first${i} second${i} third${i} fourth${i}`.split(' ') : /(\w+) (\w+) (\w+)/.exec(`second${i} third${i} fourth${i}`);
  if (i >= n && kept[i % n][3] !== 'fourth' + (i - n)) lost++;
  kept[i % n] = l;
}
check('lost', lost, 0);
// one value from a set: the block of the elements is right behind that of the array
const single = new Set(), ones = [];
for (let i = 0; i < n; i++) {
  single.clear();
  single.add({ i });
  ones.push([ ...single ]);
}
// enough for a collection
const flood = () => { let s = 0; for (let i = 0; i < n / 6; i++) s += new Array(1000).fill(i).length; return s; };
flood();
const texts = ones.map((x, i) => `k${i}`);
flood();
check('ones', ones.filter((l, i) => l.length !== 1 || l[0].i !== i).length, texts.length - n);
// large numbers are only put on the heap when they're written into the array
const bigs = x => [ x, x + 1n, x + 2n, x + 3n ], big = 2n ** BigInt(32 + one);
const found = [];
for (let i = 0; i < 40; i++) { found[i % 7] = bigs(big + BigInt(i)); waste.last = bigs(big); }
check('big', found.map(l => l.map(x => x - big).join()).join(' '), '35,36,37,38 36,37,38,39 37,38,39,40 38,39,40,41 39,40,41,42 33,34,35,36 34,35,36,37');
const rest = (...list) => { list.push(one); return list; };
check('rest', `${rest()} ${rest(4, 5)} ${rest(...words.slice(0, 3)).length}`, '1 4,5,1 4');
const named = [ one, 2 ];
named.label = 'n'; named.push(3); waste();
check('with a name', `${named.label} ${named} ${Object.keys(named)}`, 'n 1,2,3 0,1,2,label');

if (failed !== 0) throw new Error(`${failed} wrong`);
console.log('ok');
