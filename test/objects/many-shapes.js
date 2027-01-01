// A program can only have 32,767 shapes, and keys that are data only make 4,096 of them, so that
// maps leave enough for all other objects. Objects that would need another one keep their keys
// themselves: slower, but they have to behave the same, next to objects that do have a shape.
const eq = (a, b, what) => {
  if (a !== b) throw new Error(`${what}: ${String(a)} instead of ${String(b)}`);
};

const read = o => o.last;
const write = (o, v) => { o.last = v; };
const limits = [ [ 0, 5 ], [ 4080, 4110 ], [ 16370, 16400 ], [ 32740, 32790 ], [ 44990, 45000 ] ];
const kept = [];
for (let i = 0; i < 45000; i++) {
  const o = {};
  o['k' + i] = i;
  o.last = i;
  // some outgrow the room they were made with
  if (i % 3 === 0) for (let j = 0; j < 6; j++) o['x' + j] = j;
  write(o, read(o) + 1);
  eq(read(o), i + 1, 'read right after');
  if (i % 500 === 0 || limits.some(([ from, to ]) => i >= from && i < to)) kept.push([ i, o ]);
}

for (const [ i, o ] of kept) {
  const keys = 'k' + i + ',last' + (i % 3 === 0 ? ',x0,x1,x2,x3,x4,x5' : '');
  eq(Object.keys(o).join(), keys, 'keys');
  eq(o['k' + i], i, 'first value');
  eq(o.last, i + 1, 'last value');
  if (i % 3 === 0) eq(o.x5, 5, 'value outside');
  const copy = { ...o };
  eq(Object.keys(copy).join(), keys, 'keys of a copy');
  eq(JSON.stringify(copy), JSON.stringify(o), 'copy');
}

// shapes that are made now
class Point {
  constructor(x) { this.x = x; this.y = x + 1; }
  get sum() { return this.x + this.y; }
}
const usePoints = () => {
  const points = [];
  for (let i = 0; i < 100; i++) points.push(new Point(i));
  let total = 0;
  for (const p of points) {
    p.x++;
    p.a = 1; p.b = 2; p.c = 3; p.d = 4;
    total += p.sum + p.d;
    eq(Object.keys(p).join(), 'x,y,a,b,c,d', 'keys of a new shape');
  }
  eq(total, 10500, 'total');
};
usePoints();

// other ways to make objects whose keys are data
for (let i = 0; i < 6000; i++) {
  const a = 'a' + i, b = 'b' + i;
  const literal = { [a]: i, fixed: 1, [b]: 2 };
  eq(Object.keys(literal).join(), `${a},fixed,${b}`, 'keys of a literal');
  eq(literal[a] + literal.fixed + literal[b], i + 3, 'values of a literal');

  const parsed = JSON.parse(`{"${a}":${i},"${b}":{"${a}":2}}`);
  eq(Object.keys(parsed).join(), `${a},${b}`, 'parsed keys');
  eq(parsed[a] + parsed[b][a], i + 2, 'parsed values');

  const entries = Object.fromEntries([ [ a, i ], [ b, 2 ] ]);
  eq(entries[a] + entries[b], i + 2, 'values from entries');
  eq(JSON.stringify(Object.assign({ first: 0 }, entries)), `{"first":0,"${a}":${i},"${b}":2}`, 'assigned');
  eq(JSON.stringify({ first: 0, ...entries, last: 3 }), `{"first":0,"${a}":${i},"${b}":2,"last":3}`, 'spread');

  // the same keys in every object
  const row = {};
  for (const key of [ 'id', 'name', 'price' ]) row[key] = key + i;
  row.price += '!';
  eq(row.id + row.name + row.price, `id${i}name${i}price${i}!`, 'row');
}

// every subset of the keys a function sets makes a shape: more than there can be
const subset = n => {
  const o = {};
  if (n & 1) o.a = n;
  if (n & 2) o.b = n;
  if (n & 4) o.c = n;
  if (n & 8) o.d = n;
  if (n & 16) o.e = n;
  if (n & 32) o.f = n;
  if (n & 64) o.g = n;
  if (n & 128) o.h = n;
  if (n & 256) o.i = n;
  if (n & 512) o.j = n;
  if (n & 1024) o.k = n;
  if (n & 2048) o.l = n;
  if (n & 4096) o.m = n;
  if (n & 8192) o.n = n;
  if (n & 16384) o.o = n;
  if (n & 32768) o.p = n;
  return o;
};
const ends = o => [ o.a, o.h, o.p ];
for (let n = 0; n < 65536; n++) {
  const o = subset(n);
  const [ a, h, p ] = ends(o);
  eq(a, n & 1 ? n : undefined, 'first key of a subset');
  eq(h, n & 128 ? n : undefined, 'middle key of a subset');
  eq(p, n & 32768 ? n : undefined, 'last key of a subset');
  if (n % 97 === 0) {
    let keys = '';
    for (let i = 0; i < 16; i++) if (n >> i & 1) keys += 'abcdefghijklmnop'[i];
    eq(Object.keys(o).join(''), keys, 'keys of a subset');
  }
}

// no shapes are left now
usePoints();
class Late {
  constructor(x) { this.left = x; this.right = -x; }
  sum() { return this.left + this.right + this.more; }
}
for (let i = 0; i < 100; i++) {
  const late = new Late(i);
  late.more = i;
  eq(late.sum(), i, 'object of a late class');
  const literal = { late, i, other: 'x' };
  eq(literal.late.left + literal.i, 2 * i, 'late literal');
  eq(Object.keys(literal).join(), 'late,i,other', 'keys of a late literal');
}
