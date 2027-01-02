// loops with very large bodies, receivers that come out of arrays, and expressions whose value nobody uses
const failed = [];
const is = (name, expected, ...values) => {
  const text = values.map(x => Object.is(x, -0) ? '-0' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ');
  if (text !== expected) failed.push(`${name}: ${text}, expected ${expected}`);
};

// 48 rounds in one body
{
  const rot = (x, n) => x << n | x >>> 32 - n;
  const digest = x => {
    let a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
    for (let i = 0; i < x.length; i += 16) {
      const a0 = a, b0 = b, c0 = c, d0 = d;
      a = b + rot(a + (b & c | ~b & d) + x[i + 1] + 0, 5) | 0;
      d = a + rot(d + (a & b | ~a & c) + x[i + 6] + 1540483477, 10) | 0;
      c = d + rot(c + (d & a | ~d & b) + x[i + 11] + 3080966954, 15) | 0;
      b = c + rot(b + (c & d | ~c & a) + x[i + 0] + 326483135, 20) | 0;
      a = b + rot(a + (b & c | ~b & d) + x[i + 5] + 1866966612, 5) | 0;
      d = a + rot(d + (a & b | ~a & c) + x[i + 10] + 3407450089, 10) | 0;
      c = d + rot(c + (d & a | ~d & b) + x[i + 15] + 652966270, 15) | 0;
      b = c + rot(b + (c & d | ~c & a) + x[i + 4] + 2193449747, 20) | 0;
      a = b + rot(a + (b & c | ~b & d) + x[i + 9] + 3733933224, 5) | 0;
      d = a + rot(d + (a & b | ~a & c) + x[i + 14] + 979449405, 10) | 0;
      c = d + rot(c + (d & a | ~d & b) + x[i + 3] + 2519932882, 15) | 0;
      b = c + rot(b + (c & d | ~c & a) + x[i + 8] + 4060416359, 20) | 0;
      a = b + rot(a + (b & c | ~b & d) + x[i + 13] + 1305932540, 5) | 0;
      d = a + rot(d + (a & b | ~a & c) + x[i + 2] + 2846416017, 10) | 0;
      c = d + rot(c + (d & a | ~d & b) + x[i + 7] + 91932198, 15) | 0;
      b = c + rot(b + (c & d | ~c & a) + x[i + 12] + 1632415675, 20) | 0;
      a = b + rot(a + (b & c | ~b & d) + x[i + 1] + 3172899152, 5) | 0;
      d = a + rot(d + (a & b | ~a & c) + x[i + 6] + 418415333, 10) | 0;
      c = d + rot(c + (d & a | ~d & b) + x[i + 11] + 1958898810, 15) | 0;
      b = c + rot(b + (c & d | ~c & a) + x[i + 0] + 3499382287, 20) | 0;
      a = b + rot(a + (b & c | ~b & d) + x[i + 5] + 744898468, 5) | 0;
      d = a + rot(d + (a & b | ~a & c) + x[i + 10] + 2285381945, 10) | 0;
      c = d + rot(c + (d & a | ~d & b) + x[i + 15] + 3825865422, 15) | 0;
      b = c + rot(b + (c & d | ~c & a) + x[i + 4] + 1071381603, 20) | 0;
      a = b + rot(a + (b ^ c ^ d) + x[i + 9] + 2611865080, 5) | 0;
      d = a + rot(d + (a ^ b ^ c) + x[i + 14] + 4152348557, 10) | 0;
      c = d + rot(c + (d ^ a ^ b) + x[i + 3] + 1397864738, 15) | 0;
      b = c + rot(b + (c ^ d ^ a) + x[i + 8] + 2938348215, 20) | 0;
      a = b + rot(a + (b ^ c ^ d) + x[i + 13] + 183864396, 5) | 0;
      d = a + rot(d + (a ^ b ^ c) + x[i + 2] + 1724347873, 10) | 0;
      c = d + rot(c + (d ^ a ^ b) + x[i + 7] + 3264831350, 15) | 0;
      b = c + rot(b + (c ^ d ^ a) + x[i + 12] + 510347531, 20) | 0;
      a = b + rot(a + (b ^ c ^ d) + x[i + 1] + 2050831008, 5) | 0;
      d = a + rot(d + (a ^ b ^ c) + x[i + 6] + 3591314485, 10) | 0;
      c = d + rot(c + (d ^ a ^ b) + x[i + 11] + 836830666, 15) | 0;
      b = c + rot(b + (c ^ d ^ a) + x[i + 0] + 2377314143, 20) | 0;
      a = b + rot(a + (b ^ c ^ d) + x[i + 5] + 3917797620, 5) | 0;
      d = a + rot(d + (a ^ b ^ c) + x[i + 10] + 1163313801, 10) | 0;
      c = d + rot(c + (d ^ a ^ b) + x[i + 15] + 2703797278, 15) | 0;
      b = c + rot(b + (c ^ d ^ a) + x[i + 4] + 4244280755, 20) | 0;
      a = b + rot(a + (b ^ c ^ d) + x[i + 9] + 1489796936, 5) | 0;
      d = a + rot(d + (a ^ b ^ c) + x[i + 14] + 3030280413, 10) | 0;
      c = d + rot(c + (d ^ a ^ b) + x[i + 3] + 275796594, 15) | 0;
      b = c + rot(b + (c ^ d ^ a) + x[i + 8] + 1816280071, 20) | 0;
      a = b + rot(a + (b ^ c ^ d) + x[i + 13] + 3356763548, 5) | 0;
      d = a + rot(d + (a ^ b ^ c) + x[i + 2] + 602279729, 10) | 0;
      c = d + rot(c + (d ^ a ^ b) + x[i + 7] + 2142763206, 15) | 0;
      b = c + rot(b + (c ^ d ^ a) + x[i + 12] + 3683246683, 20) | 0;
      a = a + a0 | 0; b = b + b0 | 0; c = c + c0 | 0; d = d + d0 | 0;
    }
    return [ a, b, c, d ];
  };
  const list = n => Array.from({ length: n }, (_, i) => Math.imul(i + 1, 0x9e3779b1) | 0);
  is('arrays', '[-456268662,-1315327077,1192503409,1486041828] [-456268662,-1315327077,1192503409,1486041828] [-456268662,-1315327077,1192503409,1486041828]', digest(list(64)), digest(new Int32Array(list(64))), digest(new Uint32Array(list(64))));
  const odd = list(64), short = list(40), texts = list(32);
  odd[37] = 0.5;
  texts[20] = '7';
  is('other values', '[470832670,1942808429,2026520414,2074971444] [352180808,2143407919,-1994518436,1775614835] [672968732,1072814139,425858573,1275044806]', digest(odd), digest(short), digest(texts));
}

// tables that were put into an array
{
  const tables = start => {
    const table = typeof Int32Array !== 'undefined' ? new Int32Array(1024) : new Array(1024), out = [];
    for (let n = 0; n !== 1024; ++n) table[n] = Math.imul(n ^ start, 0x5bd1e995);
    for (let n = 0; n !== 4; ++n) out[n] = table.subarray(n * 256, n * 256 + 256);
    return out;
  };
  const parts = tables(5), T0 = parts[0], T1 = parts[1], T2 = parts[2];
  const run = bytes => {
    let c = 0, i = 0;
    const end = bytes.length - 3;
    while (i < end) c = T0[bytes[i++] ^ c & 255] ^ T1[bytes[i++]] ^ T2[bytes[i++]];
    return c;
  };
  is('tables', '1919092906 1934256935 2110041345 1934256935', run(new Uint8Array(100).fill(7)), run([ 1, 2, 3, 4, 5, 6, 7, 8, 9 ]), run([ 1, 2, 300, 4, 5, 6, 7 ]), run([ 1, '2', 3, 4, 5, 6, 7 ]));
}

// values nobody uses
{
  const run = (a, n) => {
    let x = 0, y = 1, i = 0;
    for (i = 0; i < n; i++) {
      x += i, y ^= x;
      i % 3 === 1 && (y += 2);
      i % 4 === 2 || x--;
      i & 1 ? x++ : (y = y * 3 | 0);
      i, x, a[i & 3];
      void (x += a[i & 3]);
      a[i & 3] ^ 1, a[i & 3]++;
    }
    return [ x, y, i ];
  };
  const a = [ 1, 2, 3, 4 ], b = new Uint8Array([ 250, 251, 252, 253 ]), c = [ 1, '2', 3, 4 ];
  is('effects', '[300,722349,21] [7,7,8,9] [5378,6184171,40] [4,5,6,7] [12282,9420,9] [4,4,5,6]', run(a, 21), a, run(b, 40), Array.from(b), run(c, 9), c);
}

if (failed.length > 0) throw new Error(failed.join('\n'));
console.log('ok');
