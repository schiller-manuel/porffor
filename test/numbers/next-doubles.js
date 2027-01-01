// loops may compute their next doubles in another order than written
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got}, not ${want}`); };
const P = new Float64Array(JSON.parse('[0.5,-0.25,1.75,3,7,-0.0]'));
const show = (...list) => list.map(x => Object.is(x, -0) ? '-0' : String(x)).join(' ');

function squares(x, y, n) {
  let a = 0, b = 0, i = 0;
  while (i < n && a * a + b * b < 4) {
    const t = a * a - b * b + x;
    b = 2 * a * b + y;
    a = t;
    i++;
  }
  return show(a, b, i);
}
function sums(x, y, n) {
  let a = x, b = y;
  for (let i = 0; i < n; i++) {
    const t = a + b;
    a = b;
    b = t;
  }
  return show(a, b);
}
function swaps(x, y, n) {
  let a = x, b = y;
  for (let i = 0; i < n; i++) [ a, b ] = [ b, a * 0.5 ];
  return show(a, b);
}
function three(x, y, n) {
  let a = x, b = y, c = 1;
  for (let i = 0; i < n; i++) {
    const p = b - c * 0.5, q = c * a - 1, r = a + b * 0.25;
    c = r;
    a = p;
    b = q;
  }
  return show(a, b, c);
}
function before(x, y, n) {
  let a = x, last = y, s = 0;
  for (let i = 0; i < n; i++) {
    const next = a * 0.5 + y;
    s += a * 2;
    last = a;
    a = next;
  }
  return show(a, last, s);
}
function branches(x, y, n) {
  let a = x, b = y;
  for (let i = 0; i < n; i++) {
    const p = a * 0.5 - b, q = b * a;
    if (i & 1) {
      a = q - a;
      b = p;
      continue;
    }
    b = q + b * 0.125;
    a = p;
  }
  return show(a, b);
}
function nested(x, y, n) {
  let a = x, b = y;
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < n; i++) {
      const t = b * 0.5 + x;
      b = a - b * b * 0.125;
      a = t;
    }
    const t = a - b;
    b = a * 0.5;
    a = t;
  }
  return show(a, b);
}
function stored(x, y, n) {
  let a = x;
  const list = [];
  for (let i = 0; i < n; i++) {
    const next = a * y + 1;
    list.push(a);
    a = next + a;
  }
  return show(a, ...list);
}
check('squares', squares(P[0], P[1], P[4]), '-2.055420018499717 -0.7100702375173569 5');
check('squares again', squares(P[5], P[2], P[3]), '-3.0625 1.75 2');
check('sums', sums(P[0], P[1], P[4]), '0.75 1.25');
check('sums again', sums(P[5], P[2], P[3]), '3.5 5.25');
check('swaps', swaps(P[0], P[1], P[4]), '-0.03125 0.03125');
check('swaps again', swaps(P[5], P[2], P[3]), '0.875 -0');
check('three', three(P[0], P[1], P[4]), '-1.0106955310329795 -1.170454084504854 -1.4560869520064443');
check('three again', three(P[5], P[2], P[3]), '-0.953125 -2.21875 -1.33203125');
check('before', before(P[0], P[1], P[4]), '-0.4921875 -0.484375 -3.03125');
check('before again', before(P[5], P[2], P[3]), '3.0625 2.625 8.75');
check('branches', branches(P[0], P[1], P[4]), '-0.7749605758968681 -0.23883478751111675');
check('branches again', branches(P[5], P[2], P[3]), '1.77734375 -1.632080078125');
check('nested', nested(P[0], P[1], P[4]), '0.18211831856895555 0.464402533877571');
check('nested again', nested(P[5], P[2], P[3]), '0.16110793722538827 -0.002007061144590627');
check('stored', stored(P[0], P[1], P[4]), '3.532806396484375 0.5 1.375 2.03125 2.5234375 2.892578125 3.16943359375 3.3770751953125');
check('stored again', stored(P[5], P[2], P[3]), '11.3125 -0 1 3.75');
