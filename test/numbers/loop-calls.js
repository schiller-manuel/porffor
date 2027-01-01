// small functions called in loops: the fast copy of a loop has what they do in place of the calls
const failed = [];
const is = (name, expected, ...values) => {
  const text = values.map(x => Object.is(x, -0) ? '-0' : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ');
  if (text !== expected) failed.push(`${name}: ${text}, expected ${expected}`);
};

// arguments
{
  const rotr = (x, n) => x >>> n | x << (32 - n);
  const three = (a, b, c = 7) => a + b * 2 + c * 3;
  const swap = (a, b) => b - a;
  const later = (a, b = a + 1, c = b * 2) => a + b * 10 + c * 100;
  const ignores = (a) => a + 1;
  let s = 0, t = 0, u = 0, v = 0, w = 0, i = 0;
  for (i = 0; i < 20; i++) {
    s = (s ^ rotr(i * 77777, 5) ^ rotr(s, 13)) | 0;
    t += three(i, 2) - three(1, i, i) + three(i, i, 0);
    u += swap(i, i * i) + swap(s & 3, t);
    v += later(i) + later(i, 2) + later(i, 2, 3);
    w += ignores(i, t++, u += 2);
  }
  is('arguments', '1598636468 310 6199 59470 210', s, t, u, v, w);
}

// undefined for a parameter that has a default, or that hasn't
{
  const f = (a, b = 5) => a * b, g = (a, b) => b ? a : -a, h = (a, b = true) => b ? a : -a;
  const run = (n, x) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += f(i, x) + g(i, x) + h(i, x);
    return s;
  };
  is('undefined', '180 225 -90 -90 225 135 NaN', run(10, 2), run(10, undefined), run(10, 0), run(10, null), run(10, '3'), run(10, true), run(10, NaN));
}

// order: values are taken before later arguments and the body change them
{
  let k = 0;
  const two = (a, b) => a * 100 + b, bump = a => { k += a; return a + k; }, set = v => k = v;
  let s = 0, i = 0;
  while (i < 12) {
    s += two(i, i++) + two(i++, i) + bump(k) + two(k, set(i)) + two(set(3), k) + two(k, bump(1));
    s %= 1000003;
  }
  is('order', '14422 4 12', s, k, i);
}
{
  const f = x => { t = 5; return x * 2 + t; };
  let t = 1, s = 0;
  for (let i = 0; i < 9; i++) {
    t = i;
    s += t * 2 + f(t) + f(t + 1) + t;
  }
  is('argument changed by the body', '387 5', s, t);
}

// parameters and variables that get other values
{
  const steps = x => { x = x * 3 + 1; x ^= x >> 3; x++; return x; };
  const redeclared = (x, y) => { var x = x + 1; var y; var z = y; var z = z + x; return x * y + z; };
  const branches = (x, lim) => { let r = x; if (x > lim) { r = lim; x -= lim; } else r += 1; r = r + x; return r; };
  const shadow = x => { const y = x + 1; { const x = y * 2, y2 = x + y; if (y2 > 10) return x; } return x; };
  let s = 0;
  for (let x = 0; x < 30; x++) s = (s + steps(x) + redeclared(x, 3) + branches(x, 11) + shadow(x)) | 0;
  is('variables', '4761', s);
}

// one name for different variables
let shared = 3;
{
  const f = x => x + shared, g = i => { const shared = i * 2; return f(shared) + shared; };
  const run = shared => { let s = 0; for (let i = 0; i < 10; i++) { const x = i + shared; s += f(x) + g(x) + g(i); } return s; };
  is('names', '5495 445', run(100), run(-1));
}

// returns
{
  const clamp = (x, lo, hi) => { if (x < lo) return lo; if (x > hi) return hi; return x; };
  const sign = x => { if (x > 0) { return 1; } else if (x < 0) return -1; return 0; };
  const nested = (a, b) => { if (a > 3) { if (b > 3) return 1; a += 10; } else { b = b * 2; if (b === 4) { return b; } } return a + b; };
  const digit = c => c >= 48 && c <= 57, inside = (x, y) => x >= 0 && x < 8 && y >= 0 && !(y >= 8);
  const nothing = x => { if (x > 5) return; shared += x; };
  let s = 0, n = 0, m = 0;
  for (let i = -20; i < 20; i++) {
    s += clamp(i, -7, 9) * 3 + sign(i) + nested(i, i & 7) + nested(i & 3, 2);
    if (digit(i + 50)) n++;
    if (!digit(i + 60) || inside(i, i + 2)) n += 100;
    m += inside(i, 1) ? 1 : 0;
    nothing(i);
  }
  is('returns', '397 3010 8 -192', s, n, m, shared);
}

// functions in functions, called with what others give
{
  const sq = x => x * x, sum = (a, b) => sq(a) + sq(b), dist = (a, b, c, d) => Math.sqrt(sum(a - c, b - d));
  const lerp = (a, b, t) => a + (b - a) * t;
  let s = 0;
  for (let i = 0; i < 25; i++) s += dist(i, 1, 2, i * 0.5) + lerp(lerp(i, 3, 0.25), lerp(sq(i), 5, 0.5), sq(0.5)) + sq(sq(i) % 7);
  is('nested', '1244.1542011199729', s);
}

// elements, also stored in a function
{
  const W = 9, grid = new Float64Array(W * W), plain = Array.from({ length: W * W }, (_, i) => i % 5), out = [];
  const at = (x, y) => grid[y * W + x], of = (list, x, y) => list[y * W + x], put = (x, y, v) => { grid[y * W + x] = v; };
  let pos = 0;
  const add = x => { out[pos++] = x; }, wrap = x => (x + W) % W;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) put(x, y, x * y + of(plain, y, x) / 4);
  for (let r = 0; r < 3; r++) for (let y = 0; y < W; y++) for (let x = 0; x < W; x++)
    put(x, y, (at(wrap(x - 1), y) + at(wrap(x + 1), y) + at(x, wrap(y - 1)) + at(x, wrap(y + 1))) / 4 + of(plain, x, y));
  for (let i = 0; i < W * W; i += 7) add(grid[i]);
  add(1); add(-0);
  is('elements', '["21.578948","34.169790","28.667348","19.486571","23.292658","30.080206","36.908366","35.448362","27.354801","35.925179","44.866466","39.819021","1.000000","0.000000"] 14 14', out.map(x => x.toFixed(6)), out.length, pos);
}

// results that are only there for a side effect, and booleans
{
  const odd = x => x % 2 === 1, not = b => !b, both = (a, b) => a && b, either = (a, b) => a || b;
  let count = 0, s = 0;
  const tick = () => { count++; }, twice = () => { tick(); tick(); return count; };
  for (let i = 0; i < 31; i++) {
    tick();
    twice();
    odd(i);
    if (both(odd(i), i > 9)) s += i;
    if (not(odd(i))) s -= 1;
    s += either(i % 3, 100) + both(i % 4, 7);
    const b = odd(i);
    if (b) s++;
  }
  is('effects', '93 1490', count, s);
}

// known arguments decide branches
{
  const mix = (a, b, mode) => { if (mode === 0) return a + b; if (mode === 1) return a - b; return mode > 5 ? a * b : a; };
  const DEBUG = false, LEVEL = 2, trace = x => { if (DEBUG) console.log('trace', x); if (LEVEL > 3 || !LEVEL) throw x; };
  let s = 0;
  for (let i = 0; i < 10; i++) {
    s += mix(i, 3, 0) + mix(i, 3, 1) * 2 + mix(i, 3, 6) + mix(i, 3, 2) + mix(i, 3, i & 7);
    trace(i);
    if (DEBUG) { for (const x of [ i ]) console.log(x); }
  }
  is('known', '356', s);
}

if (failed.length > 0) throw new Error(failed.join('\n'));
console.log('ok');
