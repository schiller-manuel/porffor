// loops whose indexes are checked once in front of them: lengths that are just enough, one too short, or change on the way

const show = x => Object.is(x, -0) ? '-0' : typeof x === 'string' ? `'${x}'` : String(x);
const check = (name, got, want) => {
  const text = Array.isArray(got) ? Array.from(got, show).join() : show(got);
  if (text !== want) throw new Error(`${name}: got ${text}, want ${want}`);
};
const bytes = n => { const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = i * 7 + 1; return a; };
const doubles = n => { const a = new Float64Array(n); for (let i = 0; i < n; i++) a[i] = i + 0.5; return a; };
const ints = n => { const a = []; for (let i = 0; i < n; i++) a.push(i * 3 + 1); return a; };
const o = JSON.parse('0') & 1; // makes numbers unknown while compiling

const upTo = (n, k) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = 0; i < k; i++) s += a[i] * b[i]; return s; };
check('up to', [ upTo(9, 9), upTo(9, 10), upTo(9, 8), upTo(0, 0), upTo(3, -1), upTo(3, 2.5), upTo(3, NaN) ], '4653,NaN,3228,0,0,138,0');
const through = (n, k) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = 0; i <= k; i++) s += a[i] * b[i]; return s; };
check('up to and with', [ through(4, 3), through(4, 4), through(4, -1) ], '358,NaN,0');
const from = (n, k) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = k; i < a.length; i++) s += a[i] * b[i]; return s; };
check('from', [ from(4, 2), from(4, 4), from(4, 7), from(4, -1) ], '325,0,0,NaN');
const down = n => { const a = bytes(n), b = ints(n); let s = 0; for (let i = a.length - 1; i >= 0; i--) s = s * 2 + a[i] * b[i]; return s; };
check('down', [ down(6), down(1), down(0) ], '26709,1,0');
const downTo = (n, k) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = k; i--;) s = s * 2 + a[i] * b[i]; return s; };
check('while i--', [ downTo(5, 5), downTo(5, 0), downTo(5, 6) ], '8277,0,NaN');
const before = (n, k) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = k; i > 0; i--) s = s * 2 + a[i - 1] * b[i - 1]; return s; };
check('the one before', [ before(5, 5), before(5, 6), before(5, -5) ], '8277,NaN,0');
const until = (n, k) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = 0; i !== k; i++) s += a[i] * b[i]; return s; };
check('until equal', [ until(5, 5), until(5, 6), until(5, 0) ], '735,NaN,0');
const twos = (n, k) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = 0; i !== k; i += 2) { if (i > 20) return -1; s += a[i] * b[i]; } return s; };
check('until equal by twos', [ twos(6, 6), twos(6, 5), twos(7, 8) ], '483,-1,1300');

const pairs = n => { const a = doubles(n), b = ints(n); let s = 0; for (let i = 0; i < a.length; i += 2) s += a[i] * b[i + 1]; return s; };
check('pairs', [ pairs(6), pairs(7), pairs(0) ], '99,NaN,0');
const triples = (n, k) => { const a = doubles(n), b = ints(n); let s = 0; for (let i = 0; i + 2 < k; i += 3) s += a[i] * b[i + 1] - a[i + 2]; return s; };
check('triples', [ triples(9, 9), triples(9, 10), triples(9, 11), triples(9, 12) ], '174,174,174,NaN');
const steps = (n, k) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = 0; i < n; i += k) s += a[i + k - 1] - b[i]; return s; };
check('steps', [ steps(12, 1), steps(12, 4), steps(12, 5), steps(12, 12), steps(12, 13) ], '264,111,NaN,77,NaN');
const back = (n, k) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = n - 1; i >= 0; i += k) { if (i > 40) return -1; s = s * 2 + a[i] * b[i]; } return s; };
check('steps back', [ back(9, -1), back(9, -4), back(9, -20), back(9, 8) ], '584597,6455,1425,-1');
const doubled = n => { const a = bytes(n), b = ints(n); let s = 0; for (let w = 1; w < n; w *= 2) s += a[w] * b[w - 1]; return s; };
check('doubled', [ doubled(1), doubled(2), doubled(16), doubled(17) ], '0,8,1612,6810');
const halves = (n, x) => { const a = doubles(n); let lo = 0, hi = n; while (lo < hi) { const mid = lo + hi >> 1; if (a[mid] < x) lo = mid + 1; else hi = mid; } return lo; };
check('halves', [ halves(9, 0), halves(9, 4), halves(9, 99) ], '0,4,9');

const previous = n => { const a = bytes(n), b = ints(n); let s = 0; for (let i = 0; i < n; i++) { if (i === 0) continue; s += a[i] - b[i - 1] * 2; } return s; };
check('but the first', [ previous(0), previous(1), previous(5) ], '0,0,30');
const next = n => { const a = bytes(n), b = ints(n); let s = 0; for (let i = 0; i < n; i++) s += a[i] - b[i + 1]; return s; };
check('the next', [ next(0), next(4) ], '0,NaN');
const sides = n => { const a = bytes(n), b = ints(n); let s = 0; for (let i = 1; i < n - 1; i++) s += a[i - 1] * b[i + 1]; return s; };
check('both sides', [ sides(0), sides(2), sides(3), sides(8) ], '0,0,7,1977');
const below = n => { const a = bytes(n), b = ints(n); let s = 0; for (let i = -2; i < n; i++) s = s * 3 + (a[i] ?? 100) + (b[i] ?? 10); return s; };
check('from below 0', [ below(3), below(0), below(1) ], '11956,440,1322');
const rest = (n, k) => { const a = bytes(n), b = ints(n); let s = 0, i = 0; for (; i < k - 3; i += 4) s += a[i] * b[i + 3]; for (; i < k; i++) s = s * 3 + a[i] * b[i]; return s; };
check('fours and the rest', [ rest(11, 11), rest(11, 8), rest(11, 3), rest(11, 12) ], '37898,648,210,NaN');
const masks = (n, k) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = -k; i < k; i++) s = s * 3 + (a[i % n] ?? 5) + b[i & 3] + a[(i >>> 1) % 4] | 0; return s; };
check('rests and masks', [ masks(4, 3), masks(5, 9), masks(3, 4) ], '9681,1072218482,0');
const four = n => { const a = bytes(n); let s = 0; for (let i = 0; i < 9; i++) s = s * 3 + (a[i & 3] ?? 9); return s; };
check('the last of four', [ four(4 + o), four(3 + o) ], '40837,37639');
const minus = n => { const a = bytes(n); let s = 0; for (let i = 0; i < 9; i++) s = s * 3 + (a[(i & 3) - 1] ?? 9); return s; };
check('the first of four', [ minus(4 + o), minus(2 + o) ], '71595,70119');
const least = (n, k) => { const a = bytes(n), b = ints(k), m = Math.min(a.length, b.length); let s = 0; for (let i = 0; i < m; i++) s += a[i] * b[i]; return s; };
check('the shorter one', [ least(5, 3), least(2, 9), least(0, 1), least(4, 4) ], '138,33,0,358');

const rows = (n, w, h) => { const a = bytes(n), b = ints(n); let s = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s = s * 3 + a[y * w + x] - b[y * w + x] | 0; return s; };
check('rows', [ rows(12, 4, 3), rows(12, 3, 4), rows(12, 5, 3), rows(12, 12, 1), rows(12, -4, -3), rows(12, 0, 9) ], '531416,531416,0,531416,0,0');
const columns = (n, w, h) => { const a = bytes(n), b = ints(n); let s = 0; for (let x = w - 1; x >= 0; x--) for (let y = h; y-- > 0;) s = s * 3 + a[x + w * y] - b[x + w * y] | 0; return s; };
check('columns', [ columns(12, 4, 3), columns(12, 4, 4) ], '10015608,336');
const corner = (n, k) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = 0; i < k; i++) for (let j = i; j < k; j++) s += a[j - i] * b[j]; return s; };
check('half of a square', [ corner(5, 5), corner(5, 6) ], '1640,NaN');
const waves = n => { const a = doubles(n); for (let w = 2; w <= n; w *= 2) for (let i = 0, h = w >> 1; i < n; i += w) for (let j = i; j < i + h; j++) { const x = a[j], y = a[j + h]; a[j] = x + y; a[j + h] = x - y; } return a.join(); };
check('butterflies', waves(8), "'32,-4,-8,0,-16,0,0,0'");
check('butterflies of 6', waves(6), "'8,-2,-4,0,NaN,NaN'");

// one further than what's known about an index
const after = (n, k) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = 0; i < n; i++) { if (i < k) continue; s = s * 2 + a[i - k] + (b[i - k - 1] ?? 9); } return s; };
check('after k', [ after(5 + o, 2 + o), after(5 + o, o), after(5 + o, 7 + o) ], '77,405,0');
const loop = (n, k) => { const a = bytes(n); let s = 0, i = 0; for (;;) { if (i >= k) break; s = s * 2 + (a[i] ?? 9); if (!(i < n - 1)) break; s += a[++i]; } return s; };
check('left in the middle', [ loop(5, 5), loop(5, 3), loop(0, 2) ], '607,119,9');
const ten = n => { const a = bytes(n); let s = 0; for (let i = 0; i < 10; i += 4) s = s * 2 + (a[i] ?? 9); return s; };
check('up to 8', [ ten(8), ten(9), ten(10) ], '71,119,119');
const two = (n, k) => { const a = bytes(n); let s = 0; for (let i = 0; i < k; i++) s = s * 2 + a[i] + (a[i + 2] ?? 9); return s; };
check('one and two on', [ two(6, 4), two(6, 5), two(6, 6) ], '394,826,1697');
const skips = (n, k, from) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = from; i !== k; i++) { if (a[i] === undefined) return -s; s += b[i]; } return s; };
check('past the end it had', [ skips(6, 6, 0), skips(6, 3, 4), skips(6, 3, 6), skips(6, 7, 2) ], '51,-29,-0,-46');
const odds = (n, k) => { const a = bytes(n), b = ints(n); let s = 0; for (let i = 0; i !== k; i += 2) { if (a[i] === undefined) return -s; s += b[i]; } return s; };
check('past the end by twos', [ odds(6 + o, 4 + o), odds(6 + o, 5 + o), odds(6 + o, 6 + o) ], '8,-21,21');
const missed = (n, k) => { const a = bytes(n); let s = 0; for (let i = 0; i < 20; i++) { if (i & 1) continue; if (i === k) break; s = s * 2 + (a[i] ?? 9); } return s; };
check('past an end it misses', [ missed(6, 6), missed(5, 5), missed(20, 7) ], '63,9207,15205');
const signs = (n, k) => { const a = bytes(n), by = k & 1 ? 1 : -1; let s = 0; for (let i = 4, j = 0; j < 4 && i < n; i += by, j++) s = s * 2 + (a[i - 4] ?? 9); for (let i = n - 1, j = 0; j < 4 && i >= 0; i += by, j++) s = s * 2 + (a[i] ?? 7); return s; };
check('up or down', [ signs(9, 0), signs(9, 1), signs(5, 1) ], '1914,1977,297');
const back1 = n => { const a = bytes(n); let s = 0; for (let i = n - 1, k = 0; k < 9 && i >= 0; k++) { s = s * 2 + (a[i] ?? 9); if (k & 1) i--; i++; } return s; };
check('one back or none, then one on', [ back1(5), back1(12) ], '9719,22263');
const along = n => { const a = bytes(n); let s = 0; for (let i = 0, j = 0; i < n; i++, j += 2) s = s * 2 + (a[j - 2 * i - 1] ?? 9); for (let i = 0, j = 0; i < n; i++, j += 2) s = s * 2 + (a[2 * i - j - 1] ?? 9) + a[j - 2 * i]; return s; };
check('two counters', [ along(4), along(0) ], '2310,0');
const apart = (n, k) => { const a = bytes(n); let s = 0; for (let i = 0, j = 0; i < n; i += k, j += 2 * k) s = s * 2 + (a[j - 2 * i - 1] ?? 9); for (let i = 0, j = 0; i < n; i += k, j += 2 * k) s = s * 2 + (a[2 * i - j - 1] ?? 9) + a[2 * i - j]; return s; };
check('k and 2 * k apart', [ apart(9, 4), apart(3, 1) ], '574,574');
const unlike = (n, p, q) => { const a = bytes(n); let s = 0, i = 0, j = 0; while (i < 6) { s = s * 2 + (a[j - i * p] ?? 9); i++; if (i & 1) { j += p; continue; } j += q; } return s; };
check('two kinds of steps', [ unlike(1 + o, 1 + o, 1 + o), unlike(1 + o, 1 + o, 2 + o), unlike(4 + o, o, 1 + o) ], '63,183,189');
const inside = n => { const a = bytes(n); let s = 0; for (let i = 0, j = 0; i < 4; i++) { s = s * 2 + (a[j] ?? 9); for (let k = 0; k < 2; k++) j++; } return s; };
check('counted in an inner loop', [ inside(1), inside(9) ], '71,169');
const above = (n, w, h) => { const a = bytes(n); let s = 0; for (let y = -1; y < h; y++) for (let x = 0; x < w; x++) s = s * 2 + (a[y * w + 2] ?? 9); return s; };
check('from row -1', [ above(9, 1, 3), above(9, 2, 3), above(9, 3, 2), above(5, 3, 2) ], '197,1389,5124,4935');
// numbers that wrap aren't what they were
const shifted = (n, k) => { const a = bytes(n); let s = 0; for (let i = 0; i < k && i << 28 < 5; i += 16) s = s * 2 + (a[i] ?? 9); return s; };
check('shifted out', [ shifted(9 + o, 9 + o), shifted(9 + o, 40 + o) ], '1,31');
const cut = (n, k) => { const a = bytes(n); let s = 0; for (let i = 0; i < k && (i * 2 ** 29 | 0) < 5; i += 4) s = s * 2 + (a[i] ?? 9); return s; };
check('cut to 32 bits', [ cut(5 + o, 5 + o), cut(5 + o, 12 + o) ], '31,71');
const unsigned = (n, k) => { const a = bytes(n); let s = 0; for (let i = 0; i < k; i++) if (i - 5 >>> 0 > 3) s = s * 2 + (a[i - 9] ?? 9); return s; };
check('without a sign', [ unsigned(9 + o, 15 + o), unsigned(5 + o, 14 + o), unsigned(5 + o, 16 + o) ], '18318,9141,36591');
const far = (n, w, h) => { const a = bytes(n); let s = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (x > 9) return s; s = s * 2 + (a[4 * (y * w + x)] ?? 9); } return s; };
check('a test past 2 ** 64', [ far(9, 2, 2), far(9, 2 ** 31 - 1, 2 ** 31 - 3) ], '247,16375');

// writes, and what the other copy of a loop does after one that doesn't fit
const put = (n, k, x) => { const a = bytes(n), b = ints(n); for (let i = 0; i < k; i++) { a[i] = x + i; b[i] = i; } return `${a.join()} ${b.join()}`; };
check('written', put(3, 3, 5), "'5,6,7 0,1,2'");
check('written past the end', put(3, 5, 9), "'9,10,11 0,1,2,3,4'");
const move = (n, k) => { const a = bytes(n), b = ints(n); for (let i = n - 1; i >= k; i--) { a[i] = a[i - k]; b[i] = b[i - k]; } return `${a.join()} ${b.join()}`; };
check('moved up', [ move(4, 1), move(4, 5), move(4, -1) ].join(' '), "'1,1,8,15 1,1,4,7 1,8,15,22 1,4,7,10 0,0,0,0 ,,,'");
const other = (n, x) => { const a = ints(n), b = bytes(n); let s = 0; for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { s += a[i] * b[i]; if (i === 1 && k === 1) a[2] = x; } return s; };
check('another on the way', [ other(4, 9), other(4, 0.5), other(4, NaN), other(4, -0) ], '1134,879,NaN,864');
const odd = (n, x) => { const a = ints(n); let s = 0; for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { s += a[i]; if (i === 1 && k === 1) a[2] = x; } return s; };
check('something else on the way', [ odd(4, '7'), odd(4, undefined), odd(4, null) ], "'2771014710',NaN,52");
const longer = n => { const a = ints(n), b = bytes(9); let s = 0; for (let k = 0; k < 3; k++) for (let i = 0; i < a.length; i++) { s = s * 2 + a[i] - b[i] | 0; if (i === k) a[a.length] = i; } return [ s, ...a ]; };
check('longer on the way', longer(3), '-119602,1,4,7,0,1,2');
const shorter = n => { const a = ints(n), b = bytes(n); let s = 0; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { s = s * 2 + (a[i] ?? 50) - b[i] | 0; if (i === 1) a.length = 3; } return s; };
check('shorter on the way', shorter(5), '429');
const inner = (n, k) => { const a = ints(n), b = bytes(k); let s = 0; for (let i = 0; i < k; i++) { s += b[i]; for (let j = 0; j <= i; j++) s = s * 2 + a[j] | 0; } return s; };
check('inner loops of other lengths', [ inner(3, 3), inner(3, 5), inner(5, 3), inner(0, 2) ], '539,0,539,0');

const grows = (n, m) => { const a = ints(n), b = bytes(m), list = []; for (let y = 0; y < 4; y++) list.push(bytes(9)); let s = 0; for (let y = 0; y < 4; y++) { const c = list[y]; if (y > 0) a[n + y - 1] = y; for (let i = 0; i < a.length; i++) s = s * 2 + (b[i] ?? 9) + c[i] | 0; } return s; };
check('inner loops with an array of their own', [ grows(3 + o, 4 + o), grows(3 + o, 9 + o) ], '2697433,2698780');
const mixed = (n, x) => { const a = ints(n); a[1] = x; let s = 0; for (let i = 0; i < n; i++) s = s * 2 + a[i]; return s; };
check('one that is something else', [ mixed(3, 5), mixed(3, 0.5), mixed(3, -0), mixed(3, undefined) ], '21,12,11,NaN');
const kinds = (n, k) => { const a = []; for (let i = 0; i < n; i++) a.push(i < k ? i + 3 : undefined); let s = 1; for (let i = 0; i < n; i++) s = s * 3 + a[i] | 0; return s; };
check('all numbers or not', [ kinds(5 + o, 9 + o), kinds(5 + o, 2 + o) ], '664,0');
const calls = n => { const a = ints(n), x = { valueOf() { a.length = 3; return 1; } }; let s = 0; for (let i = 0; i < n; i++) { s = s * 2 + (a[i] ?? 9); if (i === 1) s += +x; } return s; };
check('shorter by a call', [ calls(3), calls(6) ], '21,231');
const every = list => { let s = 0; for (let i = 0; i < list.length; i++) s = s * 2 + list[i] * 1; return s; };
check('other kinds of lists', [ every(bytes(3)), every([ 5, 6 ]), every('789'), every(doubles(2)), every({ length: 2, 0: 4, 1: 5 }) ], '35,16,53,2.5,13');
const name = f => { try { return f(); } catch (e) { return e.name; } };
const count = k => { const list = k > 1 ? bytes(k) : k ? undefined : new Uint8Array(new ArrayBuffer(3, { maxByteLength: 9 })).fill(5); let s = 0; for (let i = 0; i < list.length; i++) s += list[i]; return s; };
check('one that can grow, or nothing', [ name(() => count(3 + o)), name(() => count(o)), name(() => count(1 + o)) ], "24,15,'TypeError'");
// lists that can be missing: loops learn that they're there, it's the same list all the time or another one
const some = n => { const a = []; for (let i = 0; i < n; i++) a.push(i * 3 + 1); return a; };
const gone = k => k === 2 + o ? undefined : k === 4 + o ? null : some(k);
const missing = n => { let s = 1; for (let k = 0; k < n; k++) { const a = gone(k); if (a) for (let i = 0; i < a.length; i++) s = s * 3 + a[i] | 0; } return s; };
const maybe = k => { const a = gone(k); let s = 1; for (let i = 0; i < a.length; i++) s = s * 3 + a[i] | 0; return s; };
check('missing lists', [ missing(2 + o), missing(4 + o), missing(7 + o), maybe(3 + o), name(() => maybe(2 + o)), name(() => maybe(4 + o)) ], "4,136,24307948,55,'TypeError','TypeError'");
const replaced = (n, m) => { let a = gone(n), s = 1; const b = gone(m); for (let i = 0; i < a.length; i++) { s = s * 3 + a[i] | 0; if (i === 1) a = b; } return s; };
check('another list on the way', [ replaced(3 + o, 5 + o), replaced(5 + o, 3 + o), name(() => replaced(5 + o, 2 + o)), name(() => replaced(4 + o, 5 + o)) ], "538,55,'TypeError','TypeError'");
const swapped = (n, m) => { let a = gone(n), b = gone(m), s = 1; for (let k = 0; k < 3; k++) { for (let i = 0; i < a.length; i++) { s = s * 3 + a[i] | 0; a[i] += k; } const c = a; a = b; b = c; } return s; };
check('lists that take turns', [ swapped(3 + o, 5 + o), swapped(5 + o, 3 + o), name(() => swapped(3 + o, 2 + o)) ], "368848,3536917,'TypeError'");
const filled = (n, m) => { let a = gone(n), s = 1; for (let k = 0; k < 3; k++) { a ??= some(m); for (let i = 0; i < a.length; i++) { s = s * 3 + a[i] | 0; a[i] += k; } if (k === 1) a = undefined; } return s; };
check('made when missing', [ filled(3 + o, 5 + o), filled(2 + o, 3 + o), filled(4 + o, 1 + o) ], '367954,40879,40');
const words = (n, k) => { const v = new DataView(new ArrayBuffer(n)); let s = 0; for (let i = 0; i < k; i += 4) { v.setUint32(i, i + 1); s = s * 2 + v.getUint32(i); } return s; };
check('four bytes', [ name(() => words(12 + o, 12 + o)), name(() => words(11 + o, 11 + o)), name(() => words(9 + o, 9 + o)), name(() => words(11 + o, 8 + o)) ], "23,'RangeError','RangeError',7");
// sums and products that get large
const large = (n, k) => { let s = 0; for (let i = 0; i < n; i++) s += i * k + (i + k) * i; return s; };
check('large products', [ large(5, 2 ** 31 - 1), large(5, 2 ** 52), large(5, 2 ** 53), large(4, -(2 ** 60)), large(3, 0.1) ], '42949672970,90071992547409950,180143985094819870,-13835058055282164000,5.6000000000000005');
const sum = n => { const a = bytes(n); let s = 0, d = 0; for (let i = 0; i < n; i++) { s += a[i] * 2 ** 44 + 1; d -= (a[i] & 63) * 2 ** 47 + 1; } return [ s, d ]; };
check('sums past 2 ** 53', [ ...sum(3), ...sum(40) ], '422212465065987,-3377699720527875,83246224362176530,-170573835886657570');
const total = (n, x) => { const a = new Uint32Array(8).fill(x); let s = 0; for (let i = 0; i < n; i++) s += a[i & 7]; return s; };
const debts = (n, x) => { const a = new Uint32Array(8).fill(x); let s = 0; for (let i = 0; i < n; i++) s -= a[i & 7]; return s; };
check('sums of many', [ total(9 + o, 7), total(2 ** 21 + 9 + o, 2 ** 32 - 1), debts(9 + o, 7), debts(2 ** 21 + 9 + o, 2 ** 32 - 1) ], '63,9007237907349504,-63,-9007237907349504');
const powers = n => { let s = 1; for (let i = 1; i <= n; i++) s = s * i + 1; return s; };
check('past 2 ** 53', [ powers(5), powers(18), powers(19), powers(25) ], '326,17403456103284420,330665665962404000,4.2163840398198056e+25');
const zero = n => { let s = 0; for (let i = 0; i < 3; i++) s = i * n; return s; };
check('zeros with a sign', [ zero(-0), zero(0), zero(-1) ], '-0,0,-2');
