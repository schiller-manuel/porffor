// Functions called from a fast version, which knows more about the arguments than the versions of the function were made for
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = fn(n) + ' ' + fn(n + 1); } catch (e) { got = e; }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const n = process.argv.length > 5 ? 2 : 1;

const add = (g, x) => g(n) * 100 + x;
const numbers = k => {
  const own = a => a + k, list = [];
  for (let i = 0; i < 8 * n; i++) list.push(own);
  const first = add(own, 5);
  let t = 0;
  for (let i = 0; i < 6 * n; i++) t += add(list[i], i);
  return first + ' ' + t;
};
test('numbers', '205 1215 305 1815', numbers);

const text = (g, x) => g(n) + ':' + x;
const texts = k => {
  const own = a => a + k, list = [];
  for (let i = 0; i < 8 * n; i++) list.push(own);
  const first = text(own, 5);
  let t = '';
  for (let i = 0; i < 3 * n; i++) t += text(list[i], 'x') + ' ';
  return first + ' ' + t;
};
test('text', '2:5 2:x 2:x 2:x  3:5 3:x 3:x 3:x ', texts);

const second = (g, x) => { g(n); return x; };
const results = k => {
  let calls = 0;
  const own = a => { calls += a + k; }, list = [];
  for (let i = 0; i < 8 * n; i++) list.push(own);
  const first = second(own, 5);
  let t = '';
  for (let i = 0; i < 3 * n; i++) t += second(list[i], 'x' + i);
  return first + ' ' + t + ' ' + calls;
};
test('another result', '5 x0x1x2 8 5 x0x1x2 12', results);

const field = (g, x) => { g(n); return x.a; };
const objects = k => {
  let calls = 0;
  const own = a => { calls += a + k; }, list = [];
  for (let i = 0; i < 8 * n; i++) list.push(own);
  const first = field(own, { a: n });
  let t = '';
  for (let i = 0; i < 3 * n; i++) t += field(list[i], { b: i, a: 'y' + i });
  return first + ' ' + t + ' ' + calls;
};
test('objects', '1 y0y1y2 8 1 y0y1y2 12', objects);

function Box(v) { this.v = v; }
function put(x) { return this.v * 100 + x; }
const receivers = k => {
  const o = new Box(k), list = [];
  for (let i = 0; i < 8 * n; i++) list.push(o);
  const first = put.call(o, 5);
  let t = 0;
  for (let i = 0; i < 6 * n; i++) t += put.call(list[i], i);
  return first + ' ' + t;
};
test('this', '105 615 205 1215', receivers);

class Runner {
  constructor(v) { this.v = v; }
  run(g, x) { return g(this.v) * 100 + x; }
}
class Other extends Runner {}
const methods = k => {
  const own = a => a + k, list = [], r = new Runner(k), o = new Other(k + 1);
  for (let i = 0; i < 8 * n; i++) list.push(own);
  const first = r.run(own, 5) + ' ' + o.run(own, 6);
  let t = 0;
  for (let i = 0; i < 6 * n; i++) t += r.run(list[i], i) + o.run(list[i], 2 * i);
  return first + ' ' + t;
};
test('methods', '205 306 3045 405 506 5445', methods);

const rest = (g, ...xs) => { let t = g(n); for (let i = 0; i < xs.length; i++) t += xs[i]; return t; };
const rests = k => {
  const own = a => a + k, list = [];
  for (let i = 0; i < 8 * n; i++) list.push(own);
  const first = rest(own, 5, 6);
  let t = '';
  for (let i = 0; i < 3 * n; i++) t += rest(list[i], i, 'x') + ' ';
  return first + ' ' + t;
};
test('rest', '13 2x 3x 4x  14 3x 4x 5x ', rests);

const both = (g, h, x) => g(n) * 1000 + h(n) * 100 + x;
const pairs = k => {
  const own = a => a + k, more = a => a * k, list = [], others = [];
  for (let i = 0; i < 8 * n; i++) { list.push(own); others.push(more); }
  const first = both(own, more, 5);
  let t = 0;
  for (let i = 0; i < 6 * n; i++) t += both(list[i], others[i], i) + both(own, others[i], i) + both(list[i], more, i);
  return first + ' ' + t;
};
test('two of them', '2105 37845 3205 57645', pairs);

const maybe = (g, x) => (g === undefined ? 0 : g(n)) * 100 + x;
const missing = k => {
  const own = a => a + k, list = [];
  for (let i = 0; i < 4 * n; i++) list.push(own);
  const first = maybe(own, 5);
  let t = 0;
  for (let i = 0; i < 6 * n; i++) t += maybe(list[i], i);
  return first + ' ' + t;
};
test('past the end', '205 815 305 1215', missing);

const fewer = (g, x) => g(n) * 100 + (x === undefined ? 7 : x);
const leftOut = k => {
  const own = a => a + k, list = [];
  for (let i = 0; i < 8 * n; i++) list.push(own);
  const first = fewer(own, 5);
  let t = 0;
  for (let i = 0; i < 6 * n; i++) t += fewer(list[i]);
  return first + ' ' + t;
};
test('left out', '205 1242 305 1842', leftOut);

const either = (g, h, x) => { g(n); h(n); return x; };
const oneKnown = k => {
  let calls = 0;
  const own = a => { calls += a + k; }, more = a => { calls += a * k; }, others = [];
  for (let i = 0; i < 8 * n; i++) others.push(more);
  const first = either(own, more, 5);
  let t = '';
  for (let i = 0; i < 6 * n; i++) t += either(own, others[i], 'x' + i);
  return first + ' ' + t + ' ' + calls;
};
test('one of them known', '5 x0x1x2x3x4x5 21 5 x0x1x2x3x4x5 35', oneKnown);

function method(g, x) { return g(this === undefined ? 0 : this.v) * 100 + x; }
const onThis = k => {
  const own = a => a + k, o = new Box(n), list = [];
  for (let i = 0; i < 8 * n; i++) list.push(o);
  const first = method.call(o, own, 5);
  let t = 0;
  for (let i = 0; i < 6 * n; i++) t += method.call(list[i], own, i);
  return first + ' ' + t;
};
test('this and a function', '205 1215 305 1815', onThis);

let reads = 0;
const counter = { get next() { return ++reads; }, set next(x) { reads += x; } };
class Doubled { #v = 1; get next() { return this.#v *= 2; } set next(x) { this.#v = x; } }
const doubled = new Doubled();
const sum = (o, m) => { let t = 0; for (let i = 0; i < m; i++) t += o.next; return t; };
const raise = (o, m) => { for (let i = 0; i < m; i++) o.next += i; };
const accessors = k => {
  reads = k;
  const first = sum(counter, 4 * n);
  raise(counter, 3);
  const second = sum(doubled, 3);
  raise(doubled, 3);
  return [ first, second, doubled.next, reads ].join();
};
test('accessors of single objects', '14,14,136,58 18,1904,17416,66', accessors);

if (failed) throw new Error(failed + ' failed');
