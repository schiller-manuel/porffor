// variables that functions share, made before some of them have their big integer
const list = JSON.parse('["5","-7","0","18446744073709551615","9223372036854775808","-9223372036854775809","170141183460469231731687303715884105727"]').map(BigInt);
const signed = x => BigInt.asIntN(64, x), unsigned = x => BigInt.asUintN(64, x);
const text = x => typeof x === 'bigint' ? x.toString() : String(x);
const check = (what, a, b) => { if (a !== b) throw new Error(`${what}: ${a} instead of ${b}`); };

function branch(a, b) {
  let out = '';
  if (a > 0n) out += [ 1n, b ].map(x => x + a).join();
  let p = signed(b - 2251799813685250n);
  const get = () => p;
  p = signed(p + 1n);
  let q = unsigned(a * b);
  const add = x => q = unsigned(q + x);
  add(a);
  return `${out} ${get()} ${q} ${add(1n)} ${q}`;
}
function loop(a, n) {
  const all = [];
  for (let i = 0; i < n; i++) {
    if (i & 1) all.push(() => a + BigInt(i));
    const s = signed(a * BigInt(i)), u = unsigned(a - BigInt(i)), w = a << BigInt(i);
    all.push(() => s ^ u, () => w);
  }
  return all.map(f => f()).join();
}
function never(a, b, k) {
  let r = 'none';
  if (k > 1) r = [ a ].map(x => x === b).join();
  if (k > 2) { const s = signed(a ^ b), u = unsigned(a ^ b); r += [ 1n, 2n ].map(x => x * s - u).join(); }
  return r;
}
function early(a, b) {
  let r = '';
  const get = () => s + u;
  if (b > 0n) r += [ a ].map(x => x - b).join();
  try { r += get(); } catch (e) { r += e.constructor.name; }
  let s = signed(a), u = unsigned(b);
  r += get();
  s = signed(s + u);
  return `${r} ${get()}`;
}
function other(a, b) {
  if (b !== 0n) list.some(x => x === a);
  var s, u = unsigned(a);
  const get = () => `${s} ${u}`, first = get();
  s = signed(b);
  return `${first} ${get()}`;
}
const step = by => { const f = x => signed(x + f.by); f.by = signed(by); f.count = unsigned(by); return f; };

const S = x => { x &= (1n << 64n) - 1n; return x >> 63n ? x - (1n << 64n) : x; }, U = x => x & (1n << 64n) - 1n;
for (const a of list) {
  for (const b of list) {
    const p = S(b - 2251799813685249n), q = U(a * b + a);
    check('branch', branch(a, b), `${a > 0n ? `${1n + a},${b + a}` : ''} ${p} ${q} ${U(q + 1n)} ${U(q + 1n)}`);
    for (let k = 0; k < 4; k++) {
      const s = S(a ^ b), u = U(a ^ b);
      check('never', never(a, b, k), k > 1 ? `${a === b}${k > 2 ? `${s - u},${2n * s - u}` : ''}` : 'none');
    }
    check('early', early(a, b), `${b > 0n ? a - b : ''}ReferenceError${S(a) + U(b)} ${S(S(a) + U(b)) + U(b)}`);
    check('other', other(a, b), `undefined ${U(a)} ${S(b)} ${U(a)}`);
    const f = step(a);
    check('step', `${f(b)} ${f.by} ${f.count}`, `${S(b + S(a))} ${S(a)} ${U(a)}`);
  }
  const want = [];
  for (let i = 0n; i < 5n; i++) { if (i & 1n) want.push(a + i); want.push(S(a * i) ^ U(a - i), a * 2n ** i); }
  check('loop', loop(a, 5), want.map(text).join());
}
console.log('ok');
