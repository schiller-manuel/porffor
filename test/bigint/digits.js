// large ones of every length and form, compared with a calculation in numbers of 16 bits, the lowest first
const trim = d => { while (d.length && d[d.length - 1] === 0) d.pop(); return d; };
const parse = t => {
  const neg = t[0] === '-', from = neg ? 1 : 0, d = [];
  for (let e = t.length; e > from; e -= 4) d.push(parseInt(t.slice(Math.max(from, e - 4), e), 16));
  return { neg, d: trim(d) };
};
const text = x => {
  const d = trim(x.d);
  let t = '';
  for (let i = d.length; i--;) t += t === '' ? d[i].toString(16) : d[i].toString(16).padStart(4, '0');
  return t === '' ? '0' : (x.neg ? '-' : '') + t;
};
const less = (a, b) => {
  if (a.length !== b.length) return a.length < b.length;
  for (let i = a.length; i--;) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
};
const plus = (a, b) => {
  const d = [];
  let c = 0;
  for (let i = 0; i < a.length || i < b.length || c; i++) {
    c += (a[i] ?? 0) + (b[i] ?? 0);
    d.push(c & 65535);
    c >>= 16;
  }
  return d;
};
const minus = (a, b) => {
  const d = [];
  let c = 0;
  for (let i = 0; i < a.length; i++) {
    c += a[i] - (b[i] ?? 0);
    d.push(c & 65535);
    c >>= 16;
  }
  return trim(d);
};
const ONE = { neg: false, d: [ 1 ] };
const negated = x => ({ neg: !x.neg, d: x.d });
const sum = (x, y) => x.neg === y.neg ? { neg: x.neg, d: plus(x.d, y.d) } : less(x.d, y.d) ? { neg: y.neg, d: minus(y.d, x.d) } : { neg: x.neg, d: minus(x.d, y.d) };
const product = (x, y) => {
  const d = Array(x.d.length + y.d.length).fill(0);
  for (let i = 0; i < x.d.length; i++) {
    let c = 0;
    for (let j = 0; j < y.d.length; j++) {
      c += d[i + j] + x.d[i] * y.d[j];
      d[i + j] = c % 65536;
      c = Math.floor(c / 65536);
    }
    d[i + y.d.length] = c;
  }
  return { neg: x.neg !== y.neg, d };
};
const left = (x, by) => {
  const d = Array(by >> 4).fill(0);
  let c = 0;
  for (const v of x.d) {
    c += v * 2 ** (by & 15);
    d.push(c % 65536);
    c = Math.floor(c / 65536);
  }
  d.push(c);
  return { neg: x.neg, d };
};
// ~x of what is below 0, the same bits upside down
const right = (x, by) => {
  if (x.neg) return negated(sum(right(sum(negated(x), { neg: true, d: [ 1 ] }), by), ONE));
  const d = [];
  for (let i = by >> 4; i < x.d.length; i++) d.push((x.d[i] + (x.d[i + 1] ?? 0) * 65536) / 2 ** (by & 15) & 65535);
  return { neg: false, d };
};
const bits = (x, y, op) => {
  const p = x.neg ? minus(x.d, [ 1 ]) : x.d, q = y.neg ? minus(y.d, [ 1 ]) : y.d, d = [];
  const one = (a, b) => (op === '&' ? a & b : op === '|' ? a | b : a ^ b) & 65535;
  const neg = one(x.neg ? 65535 : 0, y.neg ? 65535 : 0) !== 0;
  for (let i = 0; i < p.length || i < q.length; i++) {
    const r = one((p[i] ?? 0) ^ (x.neg ? 65535 : 0), (q[i] ?? 0) ^ (y.neg ? 65535 : 0));
    d.push(neg ? r ^ 65535 : r);
  }
  return { neg, d: neg ? plus(d, [ 1 ]) : d };
};

let what = '';
const same = (r, x) => {
  const t = text(x);
  if (r.toString(16) !== t) throw new Error(`${what}: ${r.toString(16)} instead of ${t}`);
  // there is one form of each value
  const again = t[0] === '-' ? -BigInt('0x' + t.slice(1)) : BigInt('0x' + t);
  if (r !== again || !new Set([ r ]).has(again)) throw new Error(`${what}: ${t} has another form`);
};
const order = (r, x, y) => {
  const z = x.neg !== y.neg ? x.neg : x.neg ? less(y.d, x.d) : less(x.d, y.d);
  if (r !== z) throw new Error(`${what}: ${r}`);
};

let s = 7;
const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s >>> 0; };
const digit = () => (rnd().toString(16) + rnd().toString(16)).padStart(16, '0').slice(-16);
const texts = JSON.parse('[ "0", "1", "5", "1fffffffffffffff", "2000000000000000", "3fffffffffffffff", "4000000000000000", "4000000000000001", "7fffffffffffffff", "8000000000000000", "ffffffffffffffff" ]');
for (const n of JSON.parse('[ 2, 3, 4, 5, 30, 31, 32 ]')) {
  texts.push('f'.repeat(16 * n), '1' + '0'.repeat(16 * n - 16), '8' + '0'.repeat(16 * n - 1), '1' + '0'.repeat(16 * n - 17) + '1');
  texts.push(Array.from({ length: n }, digit).join('').replace(/^0+/, ''));
}
const values = [];
for (const t of texts) values.push(BigInt('0x' + t));
for (const t of texts) values.push(-BigInt('0x' + t));

for (let i = 0; i < values.length; i++) {
  const a = values[i], x = parse(a.toString(16));
  what = `-(${a})`;
  same(-a, negated(x));
  what = `~(${a})`;
  same(~a, negated(sum(x, ONE)));
  for (let j = 0; j < values.length; j++) {
    const b = values[j], y = parse(b.toString(16));
    if (x.d.length > 8 && y.d.length > 8 && (i + j) % 5) continue;
    what = `${a} and ${b}`;
    same(a + b, sum(x, y));
    same(a - b, sum(x, negated(y)));
    same(a & b, bits(x, y, '&'));
    same(a | b, bits(x, y, '|'));
    same(a ^ b, bits(x, y, '^'));
    order(a < b, x, y);
    order(b < a, y, x);
    if ((a === b) !== (i === j || text(x) === text(y))) throw new Error(`${what}: ===`);
    if (x.d.length * y.d.length < 600) same(a * b, product(x, y));
  }
  for (const by of JSON.parse('[ 0, 1, 2, 31, 61, 62, 63, 64, 65, 127, 128, 129, 191, 1919, 1984, 2047, 2048, 4100 ]')) {
    const n = BigInt(by);
    what = `${a} by ${by}`;
    same(a << n, left(x, by));
    same(a >> -n, left(x, by));
    same(a >> n, right(x, by));
    same(a << -n, right(x, by));
  }
  for (const by of JSON.parse('[ 274877906944, 549755813952 ]')) if (a >> BigInt(by) !== (a < 0n ? -1n : 0n)) throw new Error(`${a} by ${by}`);
  what = `${a} by a constant`;
  same(a << 1n, left(x, 1));
  same(a << 63n, left(x, 63));
  same(a << 64n, left(x, 64));
  same(a << 100n, left(x, 100));
  same(a << 2047n, left(x, 2047));
  same(a << 2048n, left(x, 2048));
  same(a >> 1n, right(x, 1));
  same(a >> 64n, right(x, 64));
  same(a >> 100n, right(x, 100));
  same(a >> 2047n, right(x, 2047));
  same(a >> 2048n, right(x, 2048));
  same(a >> -65n, left(x, 65));
  same(a << -65n, right(x, 65));
}
console.log('ok');
