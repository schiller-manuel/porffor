// BigInts around the sizes from which they are kept in another way, compared with sums of digits done with numbers, and kept in objects,
// arrays, maps and weak maps while others are made
const is = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`); };
const values = [ 0n ];
for (const bits of [ 1, 31, 32, 41, 42, 51, 52, 53, 61, 62, 63, 64, 65, 127, 128, 192 ]) for (let d = -2n; d <= 2n; d++) values.push((1n << BigInt(bits)) + d, d - (1n << BigInt(bits)));

// digits of 12 bits, lowest first, of the value without its sign
const digits = v => { const t = (v < 0n ? -v : v).toString(16), l = []; for (let i = t.length; i > 0; i -= 3) l.push(parseInt(t.slice(Math.max(0, i - 3), i), 16)); while (l.length && l[l.length - 1] === 0) l.pop(); return l; };
const text = (l, negative) => { while (l.length && l[l.length - 1] === 0) l.pop(); return l.length ? (negative ? '-' : '') + l.map((x, i) => i === l.length - 1 ? x.toString(16) : x.toString(16).padStart(3, '0')).reverse().join('') : '0'; };
const order = (a, b) => { if (a.length !== b.length) return a.length < b.length ? -1 : 1; for (let i = a.length; i--;) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; return 0; };
const plus = (a, b) => { const r = []; let c = 0; for (let i = 0; i < a.length || i < b.length || c; i++) { c += (a[i] ?? 0) + (b[i] ?? 0); r.push(c & 4095); c >>= 12; } return r; };
const minus = (a, b) => { const r = []; let c = 0; for (let i = 0; i < a.length; i++) { c += a[i] - (b[i] ?? 0); r.push(c & 4095); c >>= 12; } return r; };
const times = (a, b) => { const r = Array(a.length + b.length).fill(0); for (let i = 0; i < a.length; i++) { let c = 0; for (let j = 0; j < b.length; j++) { c += a[i] * b[j] + r[i + j]; r[i + j] = c & 4095; c >>= 12; } r[i + b.length] += c; } return r; };
const sum = (a, an, b, bn) => an === bn ? text(plus(a, b), an) : order(a, b) < 0 ? text(minus(b, a), bn) : text(minus(a, b), an);

const kept = values.map(digits), below = values.map(v => v < 0n);
values.forEach((v, i) => { is(v.toString(16), text([ ...kept[i] ], below[i]), 'digits'); is(BigInt(String(v)), v, 'text'); is(String(v)[0] === '-', below[i], 'sign'); });
values.forEach((a, i) => values.forEach((b, j) => {
  const what = `${a} and ${b}`, x = kept[i], y = kept[j], an = below[i], bn = below[j];
  is((a + b).toString(16), sum(x, an, y, bn), what);
  is((a - b).toString(16), sum(x, an, y, !bn), what);
  is((a * b).toString(16), text(times(x, y), an !== bn), what);
  const c = an !== bn ? an ? -1 : 1 : order(x, y) * (an ? -1 : 1);
  is(a < b, c < 0, what); is(a <= b, c <= 0, what); is(a > b, c > 0, what); is(a >= b, c >= 0, what); is(a === b, c === 0, what); is(a == b, c === 0, what); is(a !== b, c !== 0, what);
  if (b === 0n) return;
  const q = a / b, r = a % b, rest = digits(r);
  is(q * b + r, a, what); is(order(rest, y), -1, what); is(r === 0n || r < 0n === an, true, what); is(q === 0n || q < 0n === (an !== bn), true, what);
}));

const truth = v => v ? 1 : 0, twoComplement = (v, bits) => Array.from({ length: bits }, (_, i) => (v >> BigInt(i)) & 1n ? 1 : 0).reverse().join('');
for (const v of values) {
  is(truth(v), v === 0n ? 0 : 1, `truth of ${v}`); is(!v, v === 0n, `! of ${v}`); is(-v + v, 0n, `-${v}`); is(~v, -v - 1n, `~${v}`); is(-(-v), v, `-(-${v})`);
  is(v == Number(v), BigInt(Number(v)) === v, `${v} as a number`); is(v === Number(v), false, `${v} as a number`); is(Object(v) == v, true, `${v} as an object`);
  for (const n of [ 1n, 31n, 63n, 64n, 65n, 130n ]) {
    const by = 2n ** n;
    is(v << n, v * by, `${v} << ${n}`); is(v >> n, v < 0n ? (v - by + 1n) / by : v / by, `${v} >> ${n}`); is(v << -n, v >> n, `${v} << -${n}`);
    const low = ((v % by) + by) % by;
    is(BigInt.asUintN(Number(n), v), low, `lowest ${n} of ${v}`); is(BigInt.asIntN(Number(n), v), low * 2n >= by ? low - by : low, `lowest ${n} of ${v}`); is(v & (by - 1n), low, `lowest ${n} of ${v}`);
  }
}
for (const a of values) for (const b of [ 0n, 1n, -1n, 0xffffn, -(1n << 62n), 1n << 63n, -(1n << 63n), 1n << 64n, (1n << 130n) - 5n, -(1n << 130n) + 5n ]) {
  const x = twoComplement(a, 200), y = twoComplement(b, 200), join = f => BigInt.asIntN(200, BigInt('0b' + [ ...x ].map((c, i) => f(+c, +y[i])).join('')));
  is(a & b, join((p, q) => p & q), `${a} & ${b}`); is(a | b, join((p, q) => p | q), `${a} | ${b}`); is(a ^ b, join((p, q) => p ^ q), `${a} ^ ${b}`);
}

const map = new Map(), set = new Set(), weak = new WeakMap(), objects = values.map((v, i) => ({ v, i, list: [ v, -v ] }));
values.forEach((v, i) => { map.set(v, i); set.add(v); weak.set(objects[i], v); });
const mixed = values.flatMap(v => [ v, String(v), Number(v), null ]);
let junk = 0n;
for (let i = 0; i < 60000; i++) junk = (junk * 6364136223846793005n + BigInt(i)) & ((1n << 192n) - 1n);
is(junk > 0n, true, 'others');
values.forEach((v, i) => {
  const same = values.lastIndexOf(v), what = `${v} kept`;
  is(objects[i].v, v, what); is(objects[i].list[1], -v, what); is(weak.get(objects[i]), v, what); is(map.get(v + 1n - 1n), same, what); is(set.has(v * 3n / 3n), true, what); is(mixed[i * 4], v, what);
  is(mixed.indexOf(v), values.indexOf(v) * 4, what); is(mixed.includes(v), true, what); is(values.indexOf(v), values.findIndex(x => x === v), what);
});
is(map.size, new Set(values.map(String)).size, 'size');
is([ ...set ].sort((a, b) => a < b ? -1 : a > b ? 1 : 0).map(String).join(), [ ...new Set(values) ].sort((a, b) => Number(a > b) - Number(a < b)).map(String).join(), 'sorted');
console.log('ok');
