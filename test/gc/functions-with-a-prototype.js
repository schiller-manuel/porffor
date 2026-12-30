// A function that gets a prototype object of its own is two blocks. A collection between them must not read what was
// in the function's block before: here numbers that are addresses in the middle of other blocks, and what is there.
const rounds = Math.random() < 2 ? 500000 : 0;
const check = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${got}, expected ${want}`); };

const kept = [], left = [];
let seed = 1, sum = 0;
for (let i = 0; i < rounds; i++) {
  for (let k = 0; k < 4; k++) {
    seed = seed * 1103515245 + 12345 & 0x7fffffff;
    left[k] = { k, at: (seed >> 8 & 0xffff0) + 12, there: 0x3fffff00 + k };
  }
  const one = left[i & 3];
  sum += (one.at & 15) - 12 + (one.there & 15) - one.k;

  function Point(x) { this.x = x; }
  Point.prototype.next = function () { return this.x + i; };
  const p = new Point(i);
  sum += p.next() - 2 * i;
  if (i % 1000 === 0) kept.push({ i, Point, p });
}

check(sum, 0, 'sum');
for (const { i, Point, p } of kept) {
  check(p.next(), 2 * i, 'method');
  check(new Point(1).next(), i + 1, 'method of one made later');
  check(p instanceof Point, true, 'instanceof');
  check(p.constructor, Point, 'constructor');
}
console.log('ok');
