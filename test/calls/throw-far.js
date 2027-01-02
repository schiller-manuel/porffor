// what functions on the way to a handler had in registers is there again after a throw
let failed = 0;
const test = (name, want, got) => { if (String(got) !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); } };
const thrower = x => { throw x; };
const every = (i, k) => { if (i % k === 0) throw i; return i; };

function pressure(n, k, p, q, r, t) {
  let a = p + 1, b = q + 2, c = r + 3, d = t + 4, e = a * b, f = c * d, g = e - f, h = a / 4, j = b / 8, sum = 0, text = '';
  const s = 's' + p, o = { p }, list = [ p, q, r ];
  for (let i = 1; i <= n; i++) {
    const u = a + i, v = b - i, w = c * i, x = d / 4, y = s + i, z = o.p + i;
    try {
      sum += every(i, k) + u;
      a += 0.5;
      e -= 1;
      text += 'k';
    } catch (err) {
      sum += err * 2 + v + w + x + z + e + f + g + h + j;
      text += y.length + list.length;
      b += 0.25;
    }
    sum += a + b + c + d + u - v;
  }
  return [ sum, a, b, c, d, e, f, g, h, j, text.length, s, o.p, list.join('/') ].join();
}
test('some throw', '9792.5,19,8,6,8,-26,48,-40,0.5,0.5,50,s1,1,1/2/3', pressure(50, 3, 1, 2, 3, 4));
test('all throw', '16296.875,2.5,17,6.5,8.5,11.25,55.25,-44,0.625,0.5625,50,s1.5,1.5,1.5/2.5/3.5', pressure(50, 1, 1.5, 2.5, 3.5, 4.5));
test('none throws', '6962.5,25,0,0,0,-50,0,0,0,0,50,s-1,-1,-1/-2/-3', pressure(50, 1000, -1, -2, -3, -4));

function deep(n, x, y, z) {
  const k = x * 1.5, l = y * 2.5, m = z * 3.5, s = 'd' + n;
  if (n === 0) thrower(k + l + m);
  let r = 0;
  if (n % 3 === 0) {
    try { r = deep(n - 1, k, l, m); } catch (e) { r = e + k - l + m; if (n % 2 === 0) throw r + s.length; }
  } else r = deep(n - 1, y, z, x);
  return r + k * 2 + l * 3 + m * 4 + s.length;
}
test('through many', '1 threw 141.5k1,2 threw 143k2,3 1064.5k3,6 592.759k6,7 558.2510.5k7,9 1620.12513.5k9', [ 1, 2, 3, 6, 7, 9 ].map(n => {
  const half = n * 1.5, name = 'k' + n;
  try { return n + ' ' + deep(n, 1, 2, 3) + half + name; } catch (e) { return n + ' threw ' + e + half + name; }
}));
if (failed) process.exit(1);
