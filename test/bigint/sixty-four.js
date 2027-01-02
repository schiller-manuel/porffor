// what fits 64 bits is calculated and kept without a type or a block, and what doesn't as well when nobody asks for the rest of it
const run = JSON.parse('true'), M = 2n ** 64n - 1n;
let failed = 0;
const check = (name, got, want) => {
  if (Object.is(got, want)) return;
  if (++failed < 20) console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};
const S = x => BigInt.asIntN(64, x), U = x => BigInt.asUintN(64, x);
// the same number of a size that nobody knows
const any = x => BigInt(`${x}`);
const ENDS = [ 0n, 1n, 3n, 10n, 63n, 64n, 2n ** 32n, 2n ** 41n, 2n ** 53n, 2n ** 61n, 2n ** 62n - 1n, 2n ** 62n, 2n ** 63n - 1n, 2n ** 63n, 2n ** 63n + 1n, M, 2n ** 64n, 2n ** 90n + 5n ];
const all = [];
for (const x of ENDS) if (run) all.push(any(x), any(-x));
const cut = x => { const m = any(2n ** 64n), r = x % m; return r < 0n ? r + m : r; };
const cutSigned = x => { const r = cut(x); return r > any(2n ** 63n - 1n) ? r - any(2n ** 64n) : r; };
const attempt = f => { try { return f(); } catch (e) { return e.constructor.name; } };
for (const x of all) {
  check(`U(${x})`, U(x), cut(x));
  check(`S(${x})`, S(x), cutSigned(x));
}

// of both, of any, then cut to 64 bits. No list of more than 24 functions: what those get isn't known
const large = (op, a, b) => { const x = any(a), y = any(b); switch (op) { case '+': return x + y; case '-': return x - y; case '*': return x * y; case '&': return x & y; case '|': return x | y; case '^': return x ^ y; case '/': return x / y; case '%': return x % y; case '<<': return x << any(y % 99n); default: return x >> any(y % 99n); } };
const ss = (op, a, b) => { const x = S(a), y = S(b); switch (op) { case '+': return x + y; case '-': return x - y; case '*': return x * y; case '&': return x & y; case '|': return x | y; case '^': return x ^ y; case '/': return x / y; case '%': return x % y; case '<<': return x << y % 99n; default: return x >> y % 99n; } };
const uu = (op, a, b) => { const x = U(a), y = U(b); switch (op) { case '+': return x + y; case '-': return x - y; case '*': return x * y; case '&': return x & y; case '|': return x | y; case '^': return x ^ y; case '/': return x / y; case '%': return x % y; case '<<': return x << y % 99n; default: return x >> y % 99n; } };
const su = (op, a, b) => { const x = S(a), y = U(b); switch (op) { case '+': return x + y; case '-': return x - y; case '*': return x * y; case '&': return x & y; case '|': return x | y; case '^': return x ^ y; case '/': return x / y; case '%': return x % y; case '<<': return x << y % 99n; default: return x >> y % 99n; } };
const lowAny = (op, a, b) => { const x = any(a), y = any(b); switch (op) { case '+': return BigInt.asIntN(64, x + y); case '-': return BigInt.asIntN(64, x - y); case '*': return BigInt.asIntN(64, x * y); case '&': return BigInt.asIntN(64, x & y); case '|': return BigInt.asIntN(64, x | y); case '^': return BigInt.asIntN(64, x ^ y); case '/': return BigInt.asIntN(64, x / y); case '%': return BigInt.asIntN(64, x % y); case '<<': return BigInt.asIntN(64, x << y % 99n); default: return BigInt.asIntN(64, x >> y % 99n); } };
const lowSS = (op, a, b) => { const x = S(a), y = S(b); switch (op) { case '+': return x + y & M; case '-': return x - y & M; case '*': return x * y & M; case '&': return x & y & M; case '|': return (x | y) & M; case '^': return (x ^ y) & M; case '/': return x / y & M; case '%': return x % y & M; case '<<': return x << y % 99n & M; default: return x >> y % 99n & M; } };
const lowUU = (op, a, b) => { const x = U(a), y = U(b); switch (op) { case '+': return BigInt.asIntN(64, x + y); case '-': return BigInt.asIntN(64, x - y); case '*': return BigInt.asIntN(64, x * y); case '&': return BigInt.asIntN(64, x & y); case '|': return BigInt.asIntN(64, x | y); case '^': return BigInt.asIntN(64, x ^ y); case '/': return BigInt.asIntN(64, x / y); case '%': return BigInt.asIntN(64, x % y); case '<<': return BigInt.asIntN(64, x << y % 99n); default: return BigInt.asIntN(64, x >> y % 99n); } };
const lowSU = (op, a, b) => { const x = S(a), y = U(b); switch (op) { case '+': return BigInt.asUintN(64, x + y); case '-': return BigInt.asUintN(64, x - y); case '*': return BigInt.asUintN(64, x * y); case '&': return BigInt.asUintN(64, x & y); case '|': return BigInt.asUintN(64, x | y); case '^': return BigInt.asUintN(64, x ^ y); case '/': return BigInt.asUintN(64, x / y); case '%': return BigInt.asUintN(64, x % y); case '<<': return BigInt.asUintN(64, x << y % 99n); default: return BigInt.asUintN(64, x >> y % 99n); } };
for (const op of [ '+', '-', '*', '&', '|', '^', '/', '%', '<<', '>>' ]) for (const a of all) for (const b of all) {
  const same = (name, got, x, y, c) => { const want = attempt(() => large(op, x, y)); check(`${name} ${a} ${op} ${b}`, got, typeof want === 'bigint' ? c(want) : want); };
  same('both signed', attempt(() => ss(op, a, b)), S(a), S(b), x => x);
  same('both unsigned', attempt(() => uu(op, a, b)), U(a), U(b), x => x);
  same('signed and unsigned', attempt(() => su(op, a, b)), S(a), U(b), x => x);
  same('signed of any', attempt(() => lowAny(op, a, b)), a, b, cutSigned);
  same('unsigned of signed', attempt(() => lowSS(op, a, b)), S(a), S(b), cut);
  same('signed of unsigned', attempt(() => lowUU(op, a, b)), U(a), U(b), cutSigned);
  same('unsigned of both', attempt(() => lowSU(op, a, b)), S(a), U(b), cut);
}
// shifts by whole digits, and by more than there are
const FAR = [ 2n ** 190n, 2n ** 190n - 1n, 2n ** 128n, 2n ** 128n + 1n, 3n * 2n ** 127n, 2n ** 64n + 1n ], far = [];
for (const x of FAR) if (run) far.push(any(x), any(-x));
for (const x of far) for (const n of [ 1n, 63n, 64n, 65n, 127n, 128n, 190n, 191n, 192n, 500n ]) {
  const want = x < 0n ? -1n - (-1n - x) / 2n ** n : x / 2n ** n;
  check(`${x} >> ${n}`, `${S(x >> n)} ${U(x >> n)} ${S(x >> any(n))}`, `${cutSigned(want)} ${cut(want)} ${cutSigned(want)}`);
}

const order = (a, b) => (a < b ? '<' : '') + (a > b ? '>' : '') + (a <= b ? '≤' : '') + (a >= b ? '≥' : '') + (a === b ? '=' : '') + (a !== b ? '≠' : '') + (a == b ? '~' : '') + (a != b ? '!' : '');
const orders = [ (a, b) => order(S(a), S(b)), (a, b) => order(U(a), U(b)), (a, b) => order(S(a), U(b)), (a, b) => order(U(a), S(b)), (a, b) => order(S(a), any(b)), (a, b) => order(any(a), U(b)) ];
const places = [ [ S, S ], [ U, U ], [ S, U ], [ U, S ], [ S, any ], [ any, U ] ];
for (const a of all) for (const b of all) orders.forEach((f, i) => { const [ x, y ] = places[i]; check(`order ${i} of ${a} and ${b}`, f(a, b), order(any(x(a)), any(y(b)))); });

// with others than their own kind, some of them where they are cut
const marks = (...l) => l.map(Number).join(''), none = x => x === undefined, few = [ 1n, M, 5n ], below = [ -1n, -(2n ** 40n), 7n ];
const I40 = x => BigInt.asIntN(40, x), U40 = x => BigInt.asUintN(40, x), quarter = x => { if (x % 4n) throw new RangeError(); return x / 4n; };
const total = l => { let s = 0n; for (let i = 0; i < l.length; i++) s = U(s + l[i]); return s; };
const MIXED = [
  (a, b) => BigInt.asUintN(40, a) / BigInt.asIntN(40, b), (a, b) => BigInt.asUintN(40, a) % BigInt.asIntN(40, b), (a, b) => (U(a) >> 1n) / S(b), (a, b) => (U(a) >> 1n) % S(b), (a, b) => U(a) * 4n / 1000n,
  (a, b) => a * b % BigInt.asIntN(40, b), (a, b) => a * b % BigInt.asUintN(40, b), (a, b) => a * b % U(b), (a, b) => U(a) * S(b), (a, b) => U(a) + S(b), (a, b) => U(a) - S(b),
  (a, b) => marks(S(a) < U(b), S(a) > U(b), S(a) <= U(b), S(a) >= U(b), S(a) === U(b), S(a) != U(b)), (a, b) => marks(U(a) < S(b), U(a) > S(b), U(a) <= S(b), U(a) >= S(b), U(a) !== S(b), U(a) == S(b)),
  (a, b) => marks(a * 5n === b * 5n, a * 5n !== b * 5n, a * 5n == U(b), a * 5n < S(b), a * 5n >= b * 5n), (a, b) => BigInt(Number(BigInt.asIntN(40, a)) / 4),
  (a, b) => { const p = a * 0x100000001b3n, x = few[Number(b & 3n)]; return none(x) ? p + 1n : U(p + x); },
  (a, b) => { const x = below[Number(b & 3n)]; return x === undefined ? 1n : U(a * x) + x; }
];
const WHOLE = [
  (a, b) => any(U40(a)) / any(I40(b)), (a, b) => any(U40(a)) % any(I40(b)), (a, b) => any(U(a) >> 1n) / any(S(b)), (a, b) => any(U(a) >> 1n) % any(S(b)), (a, b) => any(any(U(a)) * 4n) / any(1000n),
  (a, b) => any(a * b) % any(I40(b)), (a, b) => any(a * b) % any(U40(b)), (a, b) => any(a * b) % any(U(b)), (a, b) => any(U(a)) * any(S(b)), (a, b) => any(U(a)) + any(S(b)), (a, b) => any(U(a)) - any(S(b)),
  (a, b) => { const x = any(S(a)), y = any(U(b)); return marks(x < y, x > y, x <= y, x >= y, x === y, x != y); }, (a, b) => { const x = any(U(a)), y = any(S(b)); return marks(x < y, x > y, x <= y, x >= y, x !== y, x == y); },
  (a, b) => marks(`${a}` === `${b}`, `${a}` !== `${b}`, `${a * 5n}` === `${U(b)}`, any(a * 5n) - any(S(b)) < 0n, any(a - b) >= 0n), (a, b) => quarter(any(I40(a))),
  (a, b) => { const x = few[Number(b & 3n)]; return x === undefined ? any(a * 0x100000001b3n) + 1n : cut(a * 0x100000001b3n + x); },
  (a, b) => { const x = [ '-1', '-1099511627776', '7' ][Number(b & 3n)]; return x ? cut(a * any(x)) + any(x) : 1n; }
];
MIXED.forEach((f, i) => { const g = WHOLE[i]; for (const a of all) for (const b of all) check(`mixed ${i} of ${a} and ${b}`, attempt(() => f(a, b)), attempt(() => g(a, b))); });
for (let n = 0; n <= all.length; n++) check(`sum of ${n}`, total(all.slice(0, n)), cut(all.slice(0, n).reduce((x, y) => any(x + y), 0n)));

for (const x of all) {
  const s = any(S(x)), u = any(U(x));
  let a = S(x), b = U(x), c = S(x), d = U(x);
  check(`steps of ${x}`, [ ++a, a--, --a, ++b, b--, --b ].join(), [ s + 1n, s + 1n, s - 1n, u + 1n, u + 1n, u - 1n ].join());
  c = S(c + 1n); d = U(d - 1n);
  check(`round the end from ${x}`, `${c} ${d}`, `${cutSigned(s + 1n)} ${cut(u - 1n)}`);
  check(`- and ~ of ${x}`, [ -S(x), ~S(x), -U(x), ~U(x), S(-S(x)), U(-S(x)), S(~U(x)), U(-U(x)), U(-any(x)), S(~any(x)) ].join(), [ -s, ~s, -u, ~u, cutSigned(-s), cut(-s), cutSigned(~u), cut(-u), cut(-x), cutSigned(~x) ].join());
  check(`truth of ${x}`, [ !S(x), !U(x), S(x) ? 1 : 0, U(x) ? 1 : 0, !!(U(x) & 1n), S(x) || 7n, U(x) && 7n ].join(), [ s === 0n, u === 0n, s === 0n ? 0 : 1, u === 0n ? 0 : 1, x % 2n !== 0n, s || 7n, u && 7n ].join());
  check(`others of ${x}`, [ Number(S(x)), Number(U(x)), S(x).toString(16), U(x).toString(36), typeof U(x), S(x) == Number(s), U(x) < 1.5 ].join(), [ Number(s), Number(u), s.toString(16), u.toString(36), 'bigint', s == Number(s), u < 2n ].join());
  for (const n of [ 0, 1, 8, 31, 32, 53, 62, 63, 64 ]) check(`${n} bits of ${x}`, `${BigInt.asUintN(n, S(x))} ${BigInt.asIntN(n, U(x))} ${BigInt.asUintN(n, x * x)}`, `${cut(s) % 2n ** BigInt(n)} ${n ? cutSigned(u * 2n ** BigInt(64 - n)) / 2n ** BigInt(64 - n) : 0n} ${x * x % 2n ** BigInt(n)}`);
}

// only the lowest bits are asked for, or more than those after all
const CHAINS = [
  (a, b) => U((a ^ b) * 0x100000001b3n + ~a), (a, b) => U(-(a * b) ^ (a << 7n)), (a, b) => S((a - b) * (a + b) << 3n | 1n), (a, b) => (a * a * a ^ b * b * b) & M, (a, b) => U((a * b + 1n) ** 5n), (a, b) => (a << 100n) + b & M,
  (a, b) => U(a * b >> 3n), (a, b) => U(a * b / 3n), (a, b) => U(a * b % 1000003n), (a, b) => U((a * b > 0n ? a : b) * b), (a, b) => { const p = a * b; return U(p) + (p >> 64n); }, (a, b) => { const p = a * b; return U(p + a) ^ (p === 0n ? 1n : 2n); },
  (a, b) => { let p = a * b; p++; return U(p * p); }, (a, b) => BigInt.asUintN(65, a * b), (a, b) => (a * b & 2n ** 70n - 1n) + (a * b & 0xffn), (a, b) => U(a + b) * U(a - b), (a, b) => { const p = a * b; return `${U(p)} ${p}`; }, (a, b) => U(BigInt.asIntN(32, a * b) * b)
];
const LARGE = [
  (a, b) => cut((a ^ b) * 0x100000001b3n - a - 1n), (a, b) => cut(-(a * b) ^ a * 128n), (a, b) => cutSigned(any((a * a - b * b) * 8n) | 1n), (a, b) => cut(any(a * a * a) ^ any(b * b * b)), (a, b) => { const p = any(a * b + 1n); return cut(p * p * p * p * p); }, (a, b) => cut(b),
  (a, b) => cut(any(a * b) >> 3n), (a, b) => cut(any(a * b) / 3n), (a, b) => cut(any(a * b) % 1000003n), (a, b) => cut(any(any(a * b) > 0n ? a : b) * b), (a, b) => cut(a * b) + any(any(a * b) >> 64n), (a, b) => any(cut(a * b + a)) ^ any(a === 0n || b === 0n ? 1n : 2n),
  (a, b) => cut(any(a * b + 1n) * any(a * b + 1n)), (a, b) => { const r = any(a * b) % 2n ** 65n; return r < 0n ? r + 2n ** 65n : r; }, (a, b) => any(any(a * b) & 2n ** 70n - 1n) + any(any(a * b) & 0xffn), (a, b) => cut(a + b) * cut(a - b), (a, b) => { const p = any(a * b); return `${cut(p)} ${p}`; }, (a, b) => cut(cutSigned(any(a * b) * 2n ** 32n) / 2n ** 32n * b)
];
CHAINS.forEach((f, i) => { for (const a of all) for (const b of all) check(`chain ${i} of ${a} and ${b}`, f(a, b), LARGE[i](a, b)); });

const power = (x, n) => { let r = 1n; for (let i = 0n; i < n; i++) r = any(r * x); return r; };
for (const x of all) for (let n = 0n; n < 7n && run; n++) check(`${x} ** ${n}`, `${S(x) ** n} ${U(any(x) ** n)} ${S(U(x) ** (n & 3n))}`, `${power(S(x), n)} ${cut(power(x, n))} ${cutSigned(power(U(x), n % 4n))}`);

// generators of random numbers and hashes, their first values are written down elsewhere
class SplitMix { constructor(seed) { this.state = U(seed); this.count = 0; } next() { this.count++; let z = this.state = U(this.state + 0x9e3779b97f4a7c15n); z = U((z ^ z >> 30n) * 0xbf58476d1ce4e5b9n); z = U((z ^ z >> 27n) * 0x94d049bb133111ebn); return z ^ z >> 31n; } }
const mix = new SplitMix(BigInt(+!run));
check('splitmix64', [ mix.next(), mix.next(), mix.next() ].map(x => x.toString(16)).join(), 'e220a8397b1dcdaf,6e789e6aa1b965f4,6c45d188009454f');
check('state', `${mix.state} ${mix.count}`, `${3n * 0x9e3779b97f4a7c15n & M} 3`);
const fnv = text => { let h = 0xcbf29ce484222325n; for (let i = 0; i < text.length; i++) h = (h ^ BigInt(text.charCodeAt(i))) * 0x100000001b3n & M; return h; };
check('fnv', fnv(run ? 'hello' : '').toString(16), 'a430d84680aabd0b');
const rotate = (x, n) => (x << n | x >> 64n - n) & M;
check('rotate', [ 1n, 31n, 63n ].map(n => rotate(U(any(0x8000000000000003n)), n)).join(), [ 7n, 0x1c0000000n, 0xc000000000000001n ].join());

// where they are kept
const kept = { low: -(2n ** 63n), high: 2n ** 63n - 1n, most: M, none: 0n, list: [ M, 1n, 2n ** 63n ], signs: [ -1n, 2n ** 63n - 1n, -(2n ** 63n) ] };
const looks = o => `${o.low} ${o.high} ${o.most} ${o.none} ${o.list} ${o.signs}`;
const before = '-9223372036854775808 9223372036854775807 18446744073709551615 0 18446744073709551615,1,9223372036854775808 -1,9223372036854775807,-9223372036854775808';
check('object', looks(kept), before);
const second = structuredClone(kept), third = { ...kept, more: 1 };
if (run) { kept.low = S(kept.low - 1n); kept.high = S(kept.high + 1n); kept.most = U(kept.most + 1n); kept.none = U(~kept.none); kept.list.push(U(-5n)); kept.signs[1] = S(kept.signs[2] * 3n); kept.list.length--; kept.list.unshift(7n); }
check('changed', looks(kept), '9223372036854775807 -9223372036854775808 0 18446744073709551615 7,18446744073709551615,1,9223372036854775808 -1,-9223372036854775808,-9223372036854775808');
check('copies', `${looks(second)} ${third.low} ${third.most} ${third.more}`, `${before} -9223372036854775808 18446744073709551615 1`);
let outer = 0n;
const add = x => { outer = U(outer * 31n + x); return () => outer = U(outer + 1n); };
check('variables', `${add(M)()} ${add(5n)()} ${outer}`, '0 6 6');

// lists of them, with others in the end
const list = [], other = [];
for (let i = 0; i < 3000 && run; i++) { list.push(mix.next()); other.push({ i }); }
const mixed = [ 'x', ...list, undefined ], shown = [];
mixed.push(...list);
for (let i = 0; i < 3000 && run; i++) if (mixed[i + 1] !== list[i] || mixed[i + 3002] !== list[i]) shown.push(i);
check('copied into others', `${mixed.length} ${shown} ${typeof mixed[3001]}`, '6002  undefined');
const sum = list.reduce((a, b) => U(a + b), 0n), signs = list.map(S);
check('mapped', signs.reduce((a, b) => a + b, 0n) & M, sum);
signs.sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
check('sorted', signs.every((x, i) => !i || signs[i - 1] <= x) && signs[0] < 0n && signs.at(-1) > 0n, true);
list.sort((a, b) => a < b ? 1 : -1);
check('sorted down', list.every((x, i) => !i || list[i - 1] >= x) && list[0] > 2n ** 63n, true);
check('found', [ list.indexOf(list[77]), list.includes(any(list[2999])), list.includes(-1n), list.lastIndexOf(5n), list.findIndex(x => x < 2n ** 63n) > 1000 ].join(), '77,true,false,-1,true');
const taken = [ list.pop(), list.shift(), ...list.splice(5, 2), ...list.slice(-1) ];
check('taken', list.length + taken.length - taken.filter(x => x >= 0n && x <= M).length, 2996);
list.length = 2; list[4] = 9n;
check('holes', `${list[2]} ${3 in list} ${list[4]} ${list.map(x => x > 9n)}`, 'undefined false 9 true,true,,,false');
const texts = new Map(signs.slice(0, 50).map((x, i) => [ x, i ]));
check('keys', signs.slice(0, 50).every((x, i) => texts.get(any(x)) === i) && !texts.has(1n) && [ ...texts.keys() ][49] === signs[49], true);

// something is missing on the way
const hash = (l, n) => { let h = 0xcbf29ce484222325n, gone = ''; for (let i = 0; i < n; i++) { const p = (h ^ BigInt(i)) * 0x100000001b3n, x = l[i]; h = p + (x ?? 1n) & M; if (x === undefined) gone += i; } return `${h}${gone}`; };
const slowly = (l, n) => { let h = any(0xcbf29ce484222325n), gone = ''; for (let i = 0; i < n; i++) { h = any(cut(any(h ^ BigInt(i)) * 0x100000001b3n + any(l[i] ?? 1n))); if (l[i] === undefined) gone += i; } return `${h}${gone}`; };
for (const l of [ [ 1n, 2n, 3n, 4n ], [ 1n, , 3n, M ], [] ]) check(`hash of ${l}`, hash(l, 6), slowly(l, 6));

console.log(failed ? `${failed} failed` : 'ok');
