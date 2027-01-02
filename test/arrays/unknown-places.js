// what a loop over unknown values knows about an entry that it reads: a number can take its place
const data = JSON.parse('{"a":[1,"x",3,null,5,true,7,{"v":8}],"o":{"n":1,"t":"x","l":[1,2],"q":{"v":1}},"p":{"n":2}}');

// read, written by another name, read again
function again(a, b, i, j, n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const t = a[i];
    b[j] = k * 2;
    const u = a[i];
    b[j + 1] = t;
    b[j + 2] = u;
  }
  return b[j + 1] + ' ' + b[j + 2] + ' ' + a[i];
}
for (let r = 0; r < 40; r++) again(data.a.slice(), data.a.slice(), 0, 0, 5);
const l = data.a.slice();
console.log(again(l, l, 0, 0, 5), again(l, l, 1, 1, 5), again(l, l, 2, 1, 5), again(l, data.a.slice(), 1, 1, 5));

// the same with properties
function named(o, p, n) {
  let s = '';
  for (let k = 0; k < n; k++) {
    const t = o.n;
    p.n = k * 2;
    const u = o.n;
    p.t = t;
    p.u = u;
  }
  return o.n + ' ' + p.t + ' ' + p.u;
}
for (let r = 0; r < 40; r++) named(JSON.parse('{"n":1,"t":0,"u":0}'), JSON.parse('{"n":2,"t":0,"u":0}'), 5);
const o = JSON.parse('{"n":1,"t":0,"u":0}');
console.log(named(o, o, 5), named(JSON.parse('{"n":"x","t":0,"u":0}'), o, 5), named(JSON.parse('{"n":"x"}'), JSON.parse('{"n":3,"t":0,"u":0}'), 5));

// an entry that is read at the start of each round, and another way to it
function first(a, b, n) {
  let s = 0;
  const seen = [ 0, 0, 0, 0, 0, 0 ];
  for (let k = 0; k < n; k++) {
    const t = a[0];
    b[0] = k;
    seen[k] = t === a[0] ? 1 : 2;
    s += b[0];
  }
  return s + ' ' + seen.join();
}
for (let r = 0; r < 40; r++) first(data.a.slice(), data.a.slice(), 5);
const m = JSON.parse('[1,2,3]');
console.log(first(m, m, 5), first(JSON.parse('[1]'), JSON.parse('[2]'), 5), first(JSON.parse('["x"]'), JSON.parse('[2]'), 5));

// sums that start as zeros and get numbers or texts from outside
function means(points, of, n) {
  const sums = [], count = [];
  for (let c = 0; c < n; c++) { sums.push(points[0].map(() => 0)); count.push(0); }
  for (let i = 0; i < points.length; i++) {
    const p = points[i], c = of[i], s = sums[c];
    count[c]++;
    for (let j = 0; j < p.length; j++) s[j] += p[j];
  }
  return sums.map((s, c) => s.map(v => v / count[c]));
}
const points = JSON.parse('[[1,2],[3,4.5],[5,6],[7,-8],[0,10]]'), of = JSON.parse('[0,1,1,0,1]');
for (let k = 0; k < 3; k++) console.log(JSON.stringify(means(points, of, 2)));
points[1][1] = 'x';
points[4][0] = -0;
console.log(JSON.stringify(means(points, of, 2)));

// a sum that begins with a list and goes on with what a loop gives
function joined(l) {
  let s = [];
  for (const x of l) s += x;
  return s;
}
function counted(l, n) {
  let s = [], k = 0;
  for (const x of l) if (k++ < n) s += x;
  return s + '/' + k;
}
const lists = JSON.parse('[[1,2,3],[7],[],["a",5],[4,"b"],[null,1],[0,0,0.5]]');
for (let r = 0; r < 40; r++) joined(lists[r % 3]), counted(lists[r % 3], r % 4);
console.log(lists.map(joined).join(' '), lists.map(l => typeof joined(l)).join());
console.log(lists.map(counted).join(' '));
