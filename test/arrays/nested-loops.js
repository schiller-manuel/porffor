// loops with loops in them: their fast copy can stop in each of them and behind each, the loop for any value goes on there

const show = x => Object.is(x, -0) ? '-0' : typeof x === 'string' ? `'${x}'` : String(x);
const list = x => Array.from(x, show).join();
const check = (name, got, want) => {
  const text = Array.isArray(got) ? list(got) : show(got);
  if (text !== want) throw new Error(`${name}: got ${text}, want ${want}`);
};
// of many results
const digest = texts => {
  let h = 7;
  for (const text of texts) {
    for (let i = 0; i < text.length; i++) h = Math.imul(h, 31) + text.charCodeAt(i) | 0;
  }
  return h;
};

const odd = [ 0.5, -0, 0, NaN, 4294967296, '7', undefined, null, true, { valueOf: () => 3 } ];
const rows = () => [ [ 1, 2, 3, 4 ], [ 5, 6, 7, 8 ], [ 9, 8, 7, 6 ], [ 5, 4, 3, 2 ] ];

// something in front of, between and behind loops, one of them in a branch, and jumps out of an inner one
function walk(m, b, n) {
  let s = 0, turns = 0, last;
  outer: for (let i = 0; i < n; i++) {
    s += b[i];
    for (let j = 0; j < m[i].length; j++) {
      s += m[i][j];
      b[i] += m[i][j];
      last = j;
    }
    s = s * 2 - b[i];
    if (b[i] & 1) {
      let k = i;
      do {
        s -= m[k][0];
        k--;
      } while (k >= 0);
      turns += b[0];
    }
    s ^= b[n - 1 - i];
    for (let j = i; j > 0; j--) {
      if (m[i][j] === 7) continue outer;
      if (m[i][j] > 90) break outer;
      b[j] = b[j - 1] + 1;
    }
    b[i]++;
  }
  return [ s, turns, last, ...b ];
}
{
  check('walk', walk(rows(), [ 1, 2, 3, 4 ], 4), '274,23,3,12,13,15,35');
  check('walk typed', walk(rows(), new Uint8Array([ 1, 2, 3, 4 ]), 4), '274,23,3,12,13,15,35');
  check('walk doubles', walk(rows(), new Float64Array([ 1, 2, 3, 4 ]), 4), '274,23,3,12,13,15,35');
  const far = rows();
  far[2][1] = 91;
  check('walk leaves', walk(far, [ 1, 2, 3, 4 ], 4), '470,11,3,12,13,15,118');
  // stops at each element there is
  const wants = [ '1109371253', '359973650', '359973650', '1124524520', '-653450234', '772121839', '1124524520', '359973650', '-1787110946', '-45207679' ];
  for (let k = 0; k < odd.length; k++) {
    const x = odd[k], got = [];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const m = rows();
        m[i][j] = x;
        got.push(list(walk(m, [ 1, 2, 3, 4 ], 4)));
      }
      const b = [ 1, 2, 3, 4 ];
      b[i] = x;
      got.push(list(walk(rows(), b, 4)));
    }
    check(`walk ${show(x)}`, digest(got), wants[k]);
  }
  const holes = rows();
  holes[1] = [ 5, , 7, 8 ];
  check('walk hole', walk(holes, [ 1, 2, 3, 4 ], 4), '50,23,3,12,13,15,35');
  check('walk other rows', walk([ [ 1, 2 ], new Uint8Array(3), '456', [] ], [ 1, 2, 3, 4 ], 4), '10935,0,2,5,6,7,11');
}

// rows that are the array written to, or the same row twice
{
  const b = [ 1, 2, 3, 4 ], m = rows();
  m[1] = b;
  m[3] = m[2];
  check('walk a row', walk(m, b, 4), '228,35,3,12,14,33,34');
}
// rows that a store replaces
function replace(m, b, n) {
  let s = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      s = s * 2 + (m[i][j] > 1 ? 1 : 0);
      b[i] = j;
      s = s * 2 + (m[i][j] > 0 ? 1 : 0);
    }
  }
  return s;
}
function own(m, n) {
  let s = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      s = s * 2 + (m[0][j] > 1 ? 1 : 0);
      m[i][0] = 5;
      s = s * 2 + (m[0][j] > 0 ? 1 : 0);
    }
  }
  return s;
}
{
  const m = rows(), n = rows();
  n[1] = n;
  check('rows replaced', [ replace(rows(), [ 1, 2, 3 ], 3), replace(m, m, 3), own(rows(), 3), own(n, 3) ], '131071,2080,131071,129024');
}

// variables without a value until an inner loop runs, and what they have afterwards
function late(a, n) {
  var x, y, i, j;
  for (i = 0; i < n; i++) {
    for (j = 2; j < i; j++) x = a[j];
    if (a[i] < 0) y = i;
  }
  return [ x, y, i, j ];
}
check('late', late([ 1, 2, 3, 4, 5 ], 5), '4,undefined,5,4');
check('late, never', late([ 1, 2, 3 ], 3), 'undefined,undefined,3,2');
check('late, stops', late([ 1, -2, 3, 4, '5', 6 ], 6), "'5',1,6,5");
check('late, stops in front', late([ '1', 2, 3 ], 3), 'undefined,undefined,3,2');
check('late, no iteration', late([ 1 ], 0), 'undefined,undefined,0,undefined');

// the test of an inner loop moves i on even when it ends the loop, so there is no limit to it
function past(n, a) {
  let s = 0;
  for (let i = 0; s < n; s++) {
    while (i++ < 10) a[1]++;
    a[0] = i * 700719925474099;
  }
  return a;
}
check('past the limit', past(30001, [ 0, 0 ]), '21029305683403186000,10');

// sums over all iterations of all loops: past 2 ** 53 they are not exact
function total(n, a) {
  let s = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 1000; j++) s += a[j & 1] >>> 0;
  }
  return s;
}
check('total', [ total(30, [ -1, -1 ]), total(3000, [ -1, -1 ]), total(3000, [ -1, '-2' ]) ], '128849018850000,12884901885902848,12884901883048578');

// checked in front of a loop, but the loop moves the index. Behind the end are more numbers
function runs(a, n) {
  let s = 0;
  for (let i = 0; i < n; ) {
    const x = a[i];
    let k = 0;
    while (a[i] === x) {
      i++;
      k++;
    }
    s = s * 10 + k;
  }
  return s;
}
check('runs', [ runs([ 1, 1, 2, 3, 3, 3 ], 6), runs(new Int32Array([ 1, 1, 2, 3, 3, 3, 3, 3 ]).subarray(0, 6), 6) ], '213,213');

// checked only where a continue does not get to
function skips(a, n) {
  let s = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; s += a[j], j++) {
      if (j >= i) continue;
      s -= a[j] * 3;
    }
  }
  return s;
}
check('skips', [ skips([ 1, 2, 3, 4 ], 4), skips(new Int32Array([ 1, 2, 3, 4 ]).subarray(0, 3), 4) ], '10,NaN');

// a number in front of a loop, a boolean in it
function kinds(a, b, n) {
  let s = 0;
  for (let i = 0; i < n; i++) {
    s += a[0];
    for (let j = 0; j < n; j++) {
      b[j] = a[0];
      a[j] = j > 1;
    }
    a[i] = s;
  }
  return [ s, ...a, ...b ];
}
check('kinds', [ ...kinds([ 1, 2, 3 ], [ 4, 5, 6 ], 3), ...kinds([ 1, 2 ], [ 3, 4 ], 2) ], '2,false,false,2,false,false,false,2,false,2,1,false');

// a loop that stops must not run again if it stops behind another one: with a test at its end, and with stores
function again(a, b, n) {
  let s = 0;
  for (let i = 0; i < n; i++) {
    let j = 0;
    do {
      b[j] += i + 1;
      j++;
    } while (j < 3);
    s += a[i];
  }
  return [ s, ...b ];
}
function update(a, b, n) {
  let s = 0;
  for (let i = 0; i < n; s += a[i], i++) {
    for (let j = 0; j < 3; j++) b[j] += i + 1;
  }
  return [ s, ...b ];
}
for (const fn of [ again, update ]) {
  check(fn.name, [ ...fn([ 1, 2, 3 ], [ 4, 5, 6 ], 3), ...fn([ 1, '2', 3 ], [ 4, 5, 6 ], 3), ...fn([ 1, 2 ], [ 4, 5, 6 ], 3) ], "6,10,11,12,'123',10,11,12,NaN,10,11,12");
}

// continue and break to each of three loops
function jumps(a, n) {
  let s = 0;
  one: for (let i = 0; i < n; i++) {
    two: for (let j = 0; j < n; j++) {
      for (let k = 0; k < n; k++) {
        const x = a[(i * 7 + j * 3 + k) & 15];
        if (x === 1) continue two;
        if (x === 2) continue one;
        if (x === 3) break two;
        if (x === 4) break one;
        if (x === 5) break;
        s += x * (i + 1) + j * k;
      }
      s -= j;
    }
    s ^= i;
  }
  return s;
}
{
  const got = [];
  for (const x of [ 1, 2, 3, 4, 5, 6.5, '6', undefined ]) {
    for (let i = 0; i < 16; i++) {
      const a = [ 6, 7, 8, 9, 6, 7, 8, 9, 6, 7, 8, 9, 6, 7, 8, 9 ];
      a[i] = x;
      got.push(show(jumps(a, 6)));
    }
  }
  check('jumps', digest(got), '-1619111339');
}

// what a loop stored in the iteration it stops in is taken back, what loops before it did stays
function stores(a, b, n) {
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      a[j] += b[i];
      a[j] *= 2;
      if (b[j] > 5) continue;
      a[j] -= b[j];
    }
    a[i]++;
    a[0] -= b[n - 1 - i];
  }
  return a;
}
// the last store of a loop that not every iteration has
function marks(a, b, c, n) {
  let s = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (b[j] > 4) a[j] += i + 1;
      s += c[j];
    }
  }
  return [ s, ...a ];
}
check('marks', [ ...marks([ 1, 2, 3 ], [ 5, 1, 5 ], [ 1, 2, 3 ], 3), ...marks([ 1, 2, 3 ], [ 5, 1, 5 ], [ 1, '2', 3 ], 3) ], "18,7,2,9,'123123123',7,2,9");
{
  check('stores', stores([ 1, 2, 3 ], [ 4, 5, 6 ], 3), '10,47,89');
  const got = [];
  for (const x of odd) {
    for (let i = 0; i < 3; i++) {
      const a = [ 1, 2, 3 ], b = [ 4, 5, 6 ];
      a[i] = x;
      got.push(list(stores(a, [ 4, 5, 6 ], 3)));
      b[i] = x;
      got.push(list(stores([ 1, 2, 3 ], b, 3)));
    }
  }
  check('stores, odd elements', digest(got), '-1995452520');
}
