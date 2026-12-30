// small functions that call themselves
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = fn(); } catch (e) { got = `${e.constructor.name}: ${e.message}`; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const more = process.argv.length > 5, n = more ? 3 : 20;

function fib(n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }
test('integers', 6765, () => fib(n));
test('fractions', 12238, () => fib(n + 0.5));
test('texts as numbers', 6765, () => fib(more ? 1 : '20'));

function product(n) { return n < 2 ? 1 : n * product(n - 1); }
test('beyond 32 bits', 2432902008176640000, () => product(n));
function doubled(n, x) { return n === 0 ? x : doubled(n - 1, x + x) + doubled(n - 1, x); }
test('beyond 32 bits in the middle', 5904840951, () => doubled(10, n * 5000 - 1));

function ack(m, n) { return m === 0 ? n + 1 : n === 0 ? ack(m - 1, 1) : ack(m - 1, ack(m, n - 1)); }
test('as an argument', 61, () => ack(more ? 1 : 3, 3));

const hanoi = (n, from, to, over) => n === 0 ? '' : hanoi(n - 1, from, over, to) + from + to + hanoi(n - 1, over, to, from);
test('texts', 'abacbcabcacbab', () => hanoi(more ? 1 : 3, 'a', 'b', 'c'));

class Tree {
  constructor(depth) { this.depth = depth; this.left = depth ? new Tree(depth - 1) : null; this.right = depth > 1 ? new Tree(depth - 2) : null; }
  size() { return 1 + (this.left ? this.left.size() : 0) + (this.right ? this.right.size() : 0); }
  most(best = 0) { return Math.max(this.depth, best, this.left?.most(best) ?? 0); }
}
test('methods', 28656, () => new Tree(n).size());
test('default values', 20, () => new Tree(n).most());

let steps = 0;
const walk = (list, at) => { if (at === list.length) return; steps++; walk(list, at + 1); };
test('variables around it', 5, () => { walk([ n, 2, 3, 4, 5 ], 0); return steps; });

const deep = n => n === 0 ? 0 : 1 + deep(n - 1);
test('deep', 5000, () => deep(n * 250));
const endless = n => endless(n + 1) + 1;
test('endless', 'RangeError', () => { try { return endless(n); } catch (e) { return e.constructor.name; } });
test('after it', 5000, () => deep(n * 250));
const down = n => { if (n === 0) throw new Error('at the bottom'); return down(n - 1) + 1; };
test('throws', 'Error: at the bottom', () => down(n));
const caught = n => { try { return n < 2 ? down(n) : caught(n - 1) + caught(n - 2); } catch (e) { return n; } };
test('catches', 6765, () => caught(n));

function counted() { return arguments.length === 0 ? 0 : 1 + counted(...[ ...arguments ].slice(1)); }
test('arguments', 3, () => counted(n, 2, 3));
if (failed) process.exit(1);
