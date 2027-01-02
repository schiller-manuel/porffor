// a comparison says nothing about a number when the other side can be a big integer
const same = (a, b, what) => { if (!Object.is(a, b)) throw new Error(`${what}: ${String(a)} instead of ${String(b)}`); };

const below = (x, y) => {
  if (x < y) return x > 100 ? 'large' : 'small';
  return 'no';
};
const above = (x, y) => {
  if (x > y) return x < -100 ? 'large' : 'small';
  return 'no';
};
const notAbove = (x, y) => {
  if (!(x >= y)) { if (x > 100) return 'large'; return 'small'; }
  return 'no';
};
const other = n => n % 3 === 0 ? 5 : n % 3 === 1 ? 1000n : 2n ** 70n;
const under = n => n % 3 === 0 ? -5 : n % 3 === 1 ? -1000n : -(2n ** 70n);

const got = [], want = [];
for (let i = 0; i < 9; i++) {
  const x = (i % 5) * 150;
  got.push(below(x, other(i)), above(-x, under(i)), notAbove(x, other(i)));
  const less = i % 3 === 0 ? x < 5 : true, size = !less ? 'no' : x > 100 ? 'large' : 'small';
  want.push(size, size, size);
}
same(got.join(), want.join(), 'sizes');

// counting up to one or the other
const count = end => {
  let n = 0;
  for (let i = 0; i < end; i++) if (i >= 7) n += 2; else n++;
  return n;
};
same(count(other(0)), 5, 'up to 5');
same(count(other(1)), 1993, 'up to 1000n');
console.log('ok');
