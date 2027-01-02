// f() and f?.() on a function that never changes: its result is known to be a number, a boolean or anything
const one = (a, b) => 1, half = x => x / 2, isOne = x => x === 1, any = x => x;
let count = 0;
const next = function () { return count++; };
function twice(n) { return n * 2; }
const same = (a, b) => { if (!Object.is(a, b)) throw new Error(`${String(a)} instead of ${String(b)}`); };

same(one(1, 2), 1);
same(one?.(1, 2), 1);
same(half(3), 1.5);
same(half?.(3), 1.5);
same(half?.(-0), -0);
same(half?.(NaN), NaN);
same(isOne(1), true);
same(isOne?.(1), true);
same(isOne?.(2), false);
same(any('a'), 'a');
same(any?.('a'), 'a');
same(any?.(), undefined);
same(next?.() + next?.() + next(), 3);
same(count, 3);
same(twice(4), 8);
same(twice?.(4), 8);
same(twice?.(4).toFixed(1), '8.0');
same(twice?.(4)?.toString().length, 1);

function inside(x) {
  const add = y => x + y;
  return add(1) + add?.(1) * twice?.(add?.(2));
}
same(inside(3), 44);

let nothing = null;
same(nothing?.(count++), undefined);
same(count, 3);
