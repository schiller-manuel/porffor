// loops over generators in place whose fast version leaves in the middle
let failed = 0;
const check = (name, got, want) => { got = String(got); want = String(want); if (got !== want) { failed++; console.log(`${name}: ${got} instead of ${want}`); } };
const data = JSON.parse('{"ints":[1,2,3,4,5,6,7,8],"late":[1,2,3,4,5,6,7,8.5,9],"texts":[1,2,3,4,"5",6,7],"holes":[1,2,null,4,5],"by":{"n":2},"other":{"n":"3"},"half":{"n":0.5}}');

function* evens(list) {
  for (let i = 0; i < list.length; i += 2) yield list[i];
}
function total(list, by) {
  let s = 0, n = 0;
  for (const x of evens(list)) {
    s = s + x * by.n;
    n++;
  }
  return s + '/' + n;
}
check('integers', total(data.ints, data.by), '32/4');
check('a fraction', total(data.late, data.by), '50/5');
check('a text', total(data.texts, data.by), '32/4');
check('null', total(data.holes, data.by), '12/3');
check('by a text', total(data.ints, data.other), '48/4');
check('by a half', total(data.ints, data.half), '8/4');

function* pairs(list, step) {
  let last = 0;
  for (const x of list) {
    yield last;
    last = x;
    if (step) yield step;
  }
  return last;
}
function joined(list, step) {
  let s = 0;
  for (const x of pairs(list, step)) s = s * 3 + x;
  return s;
}
check('several yields', joined(data.ints, 1), [ 0, 1, 1, 1, 2, 1, 3, 1, 4, 1, 5, 1, 6, 1, 7, 1 ].reduce((s, x) => s * 3 + x, 0));
check('several yields, a fraction', joined(data.late, 0), [ 0, 1, 2, 3, 4, 5, 6, 7, 8.5 ].reduce((s, x) => s * 3 + x, 0));
check('several yields, a text', joined(data.texts, 0), [ 0, 1, 2, 3, 4, '5', 6 ].reduce((s, x) => s * 3 + x, 0));

// two at once, one half used when it leaves
function both(a, b) {
  let s = 0;
  for (const x of evens(a)) {
    for (const y of evens(b)) s += x * y;
    s = s % 1000;
  }
  return s;
}
const slowBoth = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 2) { for (let k = 0; k < b.length; k += 2) s += a[i] * b[k]; s = s % 1000; } return s; };
for (const [ n, a ] of [ 'ints', 'late', 'texts', 'holes' ].map(k => [ k, data[k] ])) for (const [ m, b ] of [ 'ints', 'late', 'texts', 'holes' ].map(k => [ k, data[k] ])) check(`both ${n} ${m}`, both(a, b), slowBoth(a, b));

// breaks and returns
function until(list, end) {
  let s = 0;
  for (const x of evens(list)) {
    if (x > end) break;
    s += x;
  }
  for (const x of evens(list)) if (x === end) return s + ' found';
  return s + ' none';
}
check('until', [ until(data.ints, 5), until(data.late, 4), until(data.texts, 6), until(data.holes, 5) ], [ '9 found', '4 none', '45 none', '6 found' ]);

// made before it leaves, gone over after it
const four = [ 1, 2, 3, Number(data.ints[3]) ];
function* upTo(n) { for (let i = 0; i < n; i++) yield i * 2; }
function early(k, n) {
  let s = 0;
  for (let i = 0; i < k; i++) {
    const made = upTo(n), x = four[i];
    for (const y of made) s += y;
    s += x === undefined ? 100 : x;
  }
  return s;
}
check('made early', early(4, 5), 90);
check('made early, past the end', early(6, 5), 330);
function earlyTwo(k, n) {
  let s = 0;
  for (let i = 0; i < k; i++) {
    const one = upTo(n), two = upTo(n + 1), x = four[i];
    for (const y of two) { if (y > 6) break; s += y; }
    for (const y of one) s += y * 100;
    s += x === undefined ? 0.5 : x;
  }
  return s;
}
check('two made early', earlyTwo(4, 5), 4 * 2012 + 10);
check('two made early, past the end', earlyTwo(6, 5), 6 * 2012 + 11);
function earlyList(k, n) {
  let s = '';
  for (let i = 0; i < k; i++) {
    const made = upTo(n), x = four[i], all = [ x, ...made ];
    s += all.join('') + ' ';
  }
  return s;
}
check('an array of one made early', earlyList(5, 3), '1024 2024 3024 4024 024 ');
if (failed) throw new Error(`${failed} failed`);
console.log('ok');
