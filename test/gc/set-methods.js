// the results of set methods on sets nobody holds any more: their members have to outlive the sets
const assert = (ok, what) => { if (!ok) throw new Error(what); };
const sizes = JSON.parse('[10,70,300]');
const kinds = {
  texts: i => 'member number ' + i,
  objects: i => ({ i, text: 'object number ' + i }),
  lists: i => [ i, 'list number ' + i ]
};
const read = { texts: x => x, objects: x => x.text, lists: x => x[1] };
const garbage = n => { let last; for (let i = 0; i < n; i++) last = [ 'garbage ' + i, { i } ]; return last; };

// only the sets hold what is in them. the second half of the first one is the first half of the second one
const both = [];
const make = (member, n) => {
  both[0] = new Set(); both[1] = new Set();
  for (let i = 0; i < n * 3; i++) {
    const x = member(i);
    if (i < n * 2) both[0].add(x);
    if (i >= n) both[1].add(x);
  }
};
const take = k => { const set = both[k]; both[k] = null; return set; };
const methods = {
  union: () => take(0).union(take(1)),
  intersection: () => take(0).intersection(take(1)),
  difference: () => take(0).difference(take(1)),
  symmetricDifference: () => take(0).symmetricDifference(take(1))
};
const wanted = n => ({ union: [ [ 0, n * 3 ] ], intersection: [ [ n, n * 2 ] ], difference: [ [ 0, n ] ], symmetricDifference: [ [ 0, n ], [ n * 2, n * 3 ] ] });

for (const kind in kinds) for (const n of sizes) for (const name in methods) for (let round = 0; round < 3; round++) {
  make(kinds[kind], n);
  garbage(50);
  const got = methods[name]();
  garbage(200);
  const members = [ ...got ].map(read[kind]);
  let k = 0;
  for (const [ from, to ] of wanted(n)[name]) for (let i = from; i < to; i++) {
    const text = read[kind](kinds[kind](i));
    assert(members[k] === text, `${name} of ${n} ${kind}: ${members[k]} at ${k}, not ${text}`);
    k++;
  }
  assert(members.length === k && got.size === k, `${name} of ${n} ${kind}: ${got.size} members`);
}
console.log('ok');
