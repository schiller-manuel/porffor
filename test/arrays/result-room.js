// map, Array.from, toReversed and toSorted know how long their result gets, whatever happens on the way
const same = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${a} instead of ${b}`); };
const show = a => a.length + ':' + Array.from({ length: Math.min(a.length, 12) }, (_, i) => i in a ? String(a[i]) : '-').join(',');

for (const n of [ 0, 1, 3, 4, 5, 6, 50, 1000 ]) {
  const nums = [], texts = [];
  for (let i = 0; i < n; i++) { nums.push(i * 7 % 11); texts.push('t' + i); }
  const twice = nums.map(x => x * 2), halves = nums.map(x => x / 2), long = texts.map(x => x + '!'), pairs = nums.map((x, i) => [ x, i ]);
  same(twice.length, n, 'map');
  for (let i = 0; i < n; i++) if (twice[i] !== nums[i] * 2 || halves[i] !== nums[i] / 2 || long[i] !== 't' + i + '!' || pairs[i][1] !== i) throw new Error('map at ' + i);
  twice.push(5);
  same(twice.length, n + 1, 'push to a result');
  same(twice[n], 5, 'pushed');
  const back = nums.toReversed(), sorted = nums.toSorted((a, b) => a - b);
  for (let i = 0; i < n; i++) if (back[i] !== nums[n - 1 - i] || i > 0 && sorted[i - 1] > sorted[i]) throw new Error('at ' + i);
  same(back.length + sorted.length, 2 * n, 'toReversed, toSorted');
}

// mixed contents and holes
const mixed = [ 1, 'a', null, , undefined, { v: 3 }, 2n, true, , ];
same(show(mixed), '9:1,a,null,-,undefined,[object Object],2,true,-', 'mixed');
same(show(mixed.map(x => x)), '9:1,a,null,-,undefined,[object Object],2,true,-', 'map with holes');
same(show(mixed.toReversed()), '9:undefined,true,2,[object Object],undefined,undefined,null,a,1', 'toReversed with holes');
same(show(mixed.filter(() => true)), '7:1,a,null,undefined,[object Object],2,true', 'filter with holes');
same(show([ 3, , 1 ].toSorted()), '3:1,3,undefined', 'toSorted with holes');
same(1 / [ 0, -0 ].map(x => x)[1], -Infinity, 'minus zero');
same(1 / [ 0, 'a' ].map(x => x)[0], Infinity, 'zero');

// arrays that get longer or shorter meanwhile
const longer = [ 1, 2, 3, 4, 5, 6 ];
same(show(longer.map(x => { longer.push(x); return x; })), '6:1,2,3,4,5,6', 'longer');
const shorter = [ 1, 2, 3, 4, 5, 6 ];
same(show(shorter.map(x => { shorter.length = 3; return x; })), '6:1,2,3,-,-,-', 'shorter');
const emptied = [ 1, 'b', 3, 4, 5, 6 ];
same(show(emptied.map(x => { emptied.length = 0; return x; })), '6:1,-,-,-,-,-', 'emptied');

// lengths that say little about what is there
const holes = new Array(3000000);
holes[1500000] = 7;
const mapped = holes.map(x => x + 1);
same(mapped.length, 3000000, 'many holes');
same(mapped[1500000], 8, 'among holes');
same(1499999 in mapped, false, 'hole');
same(show(Array.from({ length: 3.7 }, (_, i) => i)), '3:0,1,2', 'length 3.7');
same(show(Array.from({ length: -2 }, (_, i) => i)), '0:', 'length -2');
same(show(Array.from({ length: NaN })), '0:', 'length NaN');
same(show(Array.from({ length: '6' }, (_, i) => i * i)), '6:0,1,4,9,16,25', 'length text');
same(show(Array.from({ length: 7 })), '7:undefined,undefined,undefined,undefined,undefined,undefined,undefined', 'length alone');
const many = Array.from({ length: 1200000 }, (_, i) => i);
same(many.length, 1200000, 'many');
same(many[1199999], 1199999, 'last of many');
same(many.map(x => -x)[1199999], -1199999, 'last of many mapped');
