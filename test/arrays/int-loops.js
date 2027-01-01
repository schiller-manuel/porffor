// loops that add and multiply for bitwise operators and indices: they compute with ints until an element is none

const show = x => Object.is(x, -0) ? '-0' : typeof x === 'string' ? `'${x}'` : String(x);
const check = (name, got, want) => {
  const text = Array.isArray(got) ? Array.from(got, show).join() : show(got);
  if (text !== want) throw new Error(`${name}: got ${text}, want ${want}`);
};

// what an element can be that is not an int, each after a few that are
const odd = [ 0.5, -0, NaN, Infinity, 2147483648, 4294967295, 4294967296, -2147483649, 2 ** 53, 1e300, '7', undefined, null, true, { valueOf: () => 3 } ];
const ints = [ 0, 1, -1, 5, 1023, -2147483648, 2147483647, 77 ];
const withOdd = x => [ ...ints, x, ...ints ];

// multiply and add with a carry, the way big numbers do
function mulAdd(from, to, x, c) {
  let i = 0, j = 0, n = from.length;
  const xl = x & 0x3fff, xh = x >> 14;
  while (--n >= 0) {
    let l = from[i] & 0x3fff;
    const h = from[i++] >> 14;
    const m = xh * l + h * xl;
    l = xl * l + ((m & 0x3fff) << 14) + to[j] + c;
    c = (l >> 28) + (m >> 14) + xh * h;
    to[j++] = l & 0xfffffff;
  }
  return c;
}
{
  const from = ints.map(x => x & 0xfffffff), to = ints.map((x, i) => i * 1000003);
  const c = mulAdd(from, to, 0x7654321, 9);
  check('mulAdd', [ c, ...to ], '36,9,125076836,146358629,210590094,233064941,5000487,150358641,21316578');
  const got = [];
  for (const x of odd) {
    const to = withOdd(x).map(x => x);
    got.push(mulAdd(withOdd(1), to, 12345, 1), to[8], to[9]);
  }
  check('mulAdd to odd elements', got, '0,12345,0,0,12345,0,0,0,0,0,0,0,0,12345,268435448,0,12344,0,0,12345,0,0,12344,268435448,0,12344,0,0,0,0,0,1234570,0,0,0,0,0,12345,0,0,12346,0,0,12348,0');
  got.length = 0;
  for (const x of odd) {
    const to = withOdd(2);
    got.push(mulAdd(withOdd(x), to, 12345, 1), to[8], to[16]);
  }
  check('mulAdd from odd elements', got, '0,2,1049393,0,2,1049393,0,2,1049393,0,2,1049393,0,2,1049393,0,268423113,1049393,0,2,1049393,0,268423113,1049393,0,2,1049393,0,2,1049393,0,86417,1049393,0,2,1049393,0,2,1049393,0,12347,1049393,0,37037,1049393');
  const holes = [ 1, 2, 3 ];
  holes[5] = 4;
  check('mulAdd holes', [ mulAdd([ 1, 1, 1, 1, 1, 1 ], holes, 7, 0), ...holes ], '0,8,9,10,0,0,11');
}

// sums that go past 32 bits are cut only at the end
function hash(a, seed) {
  let h = seed;
  for (let i = 0; i < a.length; i++) h = (h * 31 + a[i]) | 0;
  return h;
}
function sums(a, b) {
  let x = 0, y = 0;
  for (let i = 0; i < a.length; i++) {
    x = (x + a[i] + b[i]) >>> 0;
    y ^= a[i] - b[i];
  }
  return [ x, y ];
}
const all = (name, fn, want) => {
  const got = [];
  for (const x of odd) got.push(fn(withOdd(x)));
  check(name, got.flat(), want);
};
all('hash', a => hash(a, 7), '-1994734695,-1994734695,893968374,893968374,152748953,-187280232,-1994734695,1960203416,492778138,893968374,-1990537893,893968374,-1994734695,492778138,1172836508');
all('hash from a fraction', a => hash(a, 0.75), '-56298024,1751156439,893968374,893968374,-396327209,-736356394,1751156439,1411127254,1751156439,893968374,643193785,893968374,1751156439,-56298024,623760346');
all('sums', a => sums(a, withOdd(3)), '4419,-2,4419,-3,2208,0,2208,0,2147488067,2147483645,4418,-4,4419,-3,2147488066,2147483644,4420,-3,2208,0,223081,4,2208,0,4419,-3,4420,-2,4422,0');
all('sums on the right', a => sums(withOdd(3), a), '4419,2,4419,3,2208,0,2208,0,2147488067,-2147483645,4418,4,4419,3,2147488066,-2147483644,4420,3,2208,0,24325,-4,2208,0,4419,3,4420,2,4422,0');

// an iteration that has stored something when it meets one
function shiftRight(a, b) {
  let carry = 0;
  for (let i = 0; i < a.length - 1; i++) {
    b[i] = (a[i] * 3 + carry) & 255;
    carry = (a[i + 1] + b[i] * 7) >> 4;
    a[i] = carry;
  }
  return carry;
}
{
  const got = [];
  for (const x of odd) {
    const a = [ 1, 200, 3, x, 7, 1000, 2 ], b = [], c = [ 0, 0, 0, 0, 0, 0 ];
    got.push(shiftRight(a.slice(), b), shiftRight(a, c), ...a.slice(2, 5), ...b.slice(2, 4), ...c.slice(2, 4), b.length);
  }
  check('stores before odd elements', got, '1,1,23,10,76,53,24,53,24,6,1,1,23,10,76,53,23,53,23,6,111,111,0,0,71,53,0,53,0,6,111,111,0,0,71,53,0,53,0,6,1,1,-134217705,10,76,53,23,53,23,6,1,1,23,9,75,53,20,53,20,6,1,1,23,10,76,53,23,53,23,6,1,1,-134217705,9,75,53,20,53,20,6,1,1,23,10,76,53,24,53,24,6,111,111,0,0,71,53,0,53,0,6,18,18,460,98,114,53,225,53,225,6,111,111,0,0,71,53,0,53,0,6,1,1,23,10,76,53,23,53,23,6,1,1,23,11,76,53,26,53,26,6,2,2,23,14,77,53,32,53,32,6');
}

// a factor from outside
function scale(from, to, by) {
  for (let i = 0; i < from.length; i++) to[i] = (from[i] * by) >> 3;
  return to;
}
{
  const small = [ 1, -2, 300, 0, 65535 ];
  const got = [];
  for (const by of [ 3, 0.3, -0, -7, 4294967295, 2 ** 31, NaN, '5', undefined ]) {
    got.push(...scale(small, [], by), ...scale(new Uint8Array(small), new Uint8Array(5), by), ...scale(new Int16Array(small), new Float64Array(5), by));
  }
  check('scale', got, '0,-1,112,0,24575,0,95,16,0,95,0,-1,112,0,-1,0,0,11,0,2457,0,9,1,0,9,0,0,11,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-1,1,-263,0,-57344,255,33,217,0,32,-1,1,-263,0,0,-1,0,-38,0,-8192,255,224,250,0,224,-1,0,-38,0,0,-268435456,0,0,0,-268435456,0,0,0,0,0,-268435456,0,0,0,-268435456,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-2,187,0,40959,0,158,27,0,159,0,-2,187,0,-1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0');
}

// bytes keep the low bits, clamped ones round
function fill(to, from, k) {
  for (let i = 0; i < from.length; i++) to[i] = from[i] * 3 + k;
  return to;
}
for (const [ type, want ] of [
  [ Uint8Array, '1,254,2,45,1,1,254,1,45,0,1,254,0,45,0,1,254,254,45,253,1,254,0,45,0,1,254,22,45,21' ],
  [ Int8Array, '1,-2,2,45,1,1,-2,1,45,0,1,-2,0,45,0,1,-2,-2,45,-3,1,-2,0,45,0,1,-2,22,45,21' ],
  [ Uint16Array, '1,65534,2,301,1,1,65534,1,301,0,1,65534,0,301,0,1,65534,65534,301,65533,1,65534,0,301,0,1,65534,22,301,21' ],
  [ Int32Array, '1,-2,2,301,1,1,-2,1,301,0,1,-2,0,301,0,1,-2,-2,301,-3,1,-2,0,301,0,1,-2,22,301,21' ],
  [ Uint32Array, '1,4294967294,2,301,1,1,4294967294,1,301,0,1,4294967294,0,301,0,1,4294967294,4294967294,301,4294967293,1,4294967294,0,301,0,1,4294967294,22,301,21' ],
  [ Uint8ClampedArray, '1,0,2,255,2,1,0,1,255,0,1,0,0,255,0,1,0,255,255,255,1,0,255,255,255,1,0,22,255,21' ],
  [ Float32Array, '1,-2,2.5,301,1.899999976158142,1,-2,1,301,0.4000000059604645,1,-2,NaN,301,NaN,1,-2,12884901888,301,12884901888,1,-2,Infinity,301,Infinity,1,-2,22,301,21.399999618530273' ],
  [ Float64Array, '1,-2,2.5,301,1.9,1,-2,1,301,0.4,1,-2,NaN,301,NaN,1,-2,12884901886,301,12884901885.4,1,-2,3e+300,301,3e+300,1,-2,22,301,21.4' ]
]) {
  const got = [];
  for (const x of [ 0.5, -0, NaN, 4294967295, 1e300, '7' ]) got.push(...fill(new type(4), [ 0, -1, x, 100 ], 1), fill(new type(1), [ x ], 0.4)[0]);
  check(`fill ${type.name}`, got, want);
}

// elements as indices
const table = [ 10, 20, 30, 40, 50, 60 ];
function lookup(a, by, add) {
  const out = [];
  for (let i = 0; i < a.length; i++) out[i] = table[a[i]];
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const x = table[a[i] * by + add];
    if (x !== undefined) sum += x;
  }
  out.push(sum);
  return out;
}
check('lookup', lookup([ 0, 5, 2, 1 ], 1, 0), '10,60,30,20,120');
check('lookup odd', lookup([ 0, 0.5, -0, 2, '1', 6, -1, 4294967295, NaN, undefined, 1 ], 2, 1), '10,undefined,10,30,20,undefined,undefined,undefined,undefined,undefined,20,210');
check('lookup fractions', lookup([ 0.25, 0.5, 1.25 ], 4, 0), 'undefined,undefined,undefined,110');
function follow(next, from) {
  const seen = [];
  let steps = 0;
  for (let at = from; at !== -1 && steps < 10; at = next[at]) {
    seen[steps] = at;
    steps++;
  }
  return seen;
}
check('follow', follow([ 3, -1, 1, 4, 2 ], 0), '0,3,4,2,1');
check('follow odd', follow([ 3, -1, 1, '4', 2 ], 0), "0,3,'4',2,1");
check('follow a hole', follow([ 1, 2, , 4 ], 0), '0,1,2,undefined,undefined,undefined,undefined,undefined,undefined,undefined');
function count(a, size) {
  const counts = [];
  for (let i = 0; i < size; i++) counts[i] = 0;
  for (let i = 0; i < a.length; i++) counts[a[i] % size]++;
  return counts;
}
check('count', count([ 1, 5, 9, 2, 4, 0, 3 ], 4), '2,3,1,1');
check('count odd', count([ 1, 5, 2.5, -1, -0, -4, '6', 3 ], 4), '2,2,1,1');

// the sign of a zero is lost in bits and seen everywhere else
function signs(a, b) {
  const out = [];
  let last = 1, bits = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] * b[i];
    bits += (x + 1) | 0;
    last = -a[i];
    out[i] = 1 / x;
  }
  out.push(last, bits);
  return out;
}
check('signs', signs([ 1, -1, 0, -5, 0 ], [ 0, 0, 0, 2, -3 ]), 'Infinity,-Infinity,Infinity,-0.1,-Infinity,-0,-5');
function products(a, b) {
  const out = [];
  let any = 0;
  for (let i = 0; i < a.length; i++) {
    out[i] = a[i] * b[i];
    any |= a[i] * b[i];
  }
  out.push(any);
  return out;
}
check('products', products([ 1, -1, 0, -5, 0 ], [ 0, 0, 0, 2, -3 ]), '0,-0,0,-10,-0,-10');
const bytes = new Int8Array([ 1, -1, 0, -5, 0 ]), more = new Int8Array([ 0, 0, 0, 2, -3 ]);
check('signs of bytes', signs(bytes, more), 'Infinity,-Infinity,Infinity,-0.1,-Infinity,-0,-5');
check('products of bytes', products(bytes, more), '0,-0,0,-10,-0,-10');
function floats(a, b, to) {
  for (let i = 0; i < a.length; i++) to[i] = a[i] * b[i];
  return to;
}
check('floats', [ ...floats(bytes, more, new Float32Array(5)), ...floats(bytes, more, new Int16Array(5)) ], '0,-0,0,-10,-0,0,0,0,-10,0');

// a variable for one thing after the other
function reused(a, b) {
  const out = [];
  var x = 'before';
  for (let i = 0; i < a.length; i++) {
    x = a[i] & 15;
    out[i * 3] = x * 2;
    x = a[i] * 0.5;
    out[i * 3 + 1] = x;
    x = a[i] > b[i];
    out[i * 3 + 2] = x ? 1 : 0;
  }
  out.push(x);
  return out;
}
check('reused', reused([ 1, 2, 300 ], [ 3, 1, 5 ]), '2,0.5,0,4,1,1,24,150,1,true');
check('reused, no loop', reused([], []), "'before'");
function skipped(a) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    let x = a[i] * 0.5;
    if (x > 10) continue;
    x = (a[i] * 3) | 0;
    if (x === 9) x = 100.5;
    sum += x;
  }
  return sum;
}
check('skipped', skipped([ 1, 2, 50, 3, 4.5 ]), '122.5');
function inUpdate(a) {
  const out = [];
  let x = 0, i = 0;
  for (; i < a.length; i += x) {
    x = a[i] * 0.25;
    if (x < 1) {
      x = 2;
      continue;
    }
    out.push(x);
    x = 1;
  }
  return out;
}
check('in the update', inUpdate([ 1, 2, 5, 7, 3, 4 ]), '1.25,1.75');

// two names for one array: what is known about an element ends when the other one is written
function aliased(a, b, x) {
  let bits = 0;
  for (let i = 0; i < a.length; i++) {
    a[i] = (a[i] + 1) | 0;
    b[i] = x;
    bits = (bits + a[i]) | 0;
    b[i] = i;
    bits = (bits * 3 + a[i]) | 0;
  }
  return bits;
}
{
  const a = [ 1, 2, 3 ], b = [ 0, 0, 0 ], got = [];
  for (const x of [ 5, 0.5, 4294967295, -0 ]) got.push(aliased(a, b, x), aliased(a, a, x));
  check('aliased', got, '124,200,72,5,72,-34,72,5');
}
