// Math functions a program replaces are called as they are now

let failed = 0;
const same = (actual, expected, what) => {
  if (Object.is(actual, expected)) return;
  failed++;
  console.log(`${what}: ${String(actual)}, expected ${String(expected)}`);
};

const max = Math.max;
same(Math.max(1, 2), 2, 'before');
Math.max = (a, b) => `${a} or ${b}`;
same(Math.max(1, 2), '1 or 2', 'replaced');
same(max(1, 2), 2, 'the original');
Math.max = max;
same(Math.max(1, 2), 2, 'restored');

const key = [ 'floor' ][0];
Math[key] = () => 'by key';
same(Math[key](1.5), 'by key', 'replaced and called by key');

console.log(failed === 0 ? 'ok' : `${failed} failed`);
if (failed) throw new Error(failed + ' failed');
