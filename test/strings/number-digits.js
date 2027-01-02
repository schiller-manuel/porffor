// Numbers as text in every base, filled up in front, and as parts of longer texts.
const cut = String(Date.now()).slice(99); // empty, but not known while compiling
const num = x => Number(cut + x);
const fail = [];
const same = (what, got, want) => { if (got !== want && fail.length < 30) fail.push(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
const error = (what, f, name) => {
  let got = 'nothing';
  try { f(); } catch (e) { got = e.name; }
  same(what, got, name);
};

// whole numbers up to 2 ** 53, digit by digit
const digits = (n, radix) => {
  const all = '0123456789abcdefghijklmnopqrstuvwxyz', minus = n < 0;
  let a = minus ? -n : n, s = '';
  do { const d = a % radix; s = all[d] + s; a = (a - d) / radix; } while (a > 0);
  return minus ? '-' + s : s;
};
const filled = (s, to, by) => by.repeat(Math.max(0, to - s.length)) + s;

const ints = [ 0, 1, -1, 9, 10, 15, 16, 35, 36, 99, 100, 127, 128, 255, 256, -255, 999, 1000, 4095, 4096, 65535, 65536, 99999, 1e6, 16777215, 16777216, 0x7fffffff, -0x7fffffff, -0x80000000 ].map(num);
const wholes = [ ...ints, 0x80000000, 0xffffffff, 0x100000000, -0x100000000, 4294967297, 1e10, 99999999999, 2 ** 40 - 1, 2 ** 52, 2 ** 53 - 1, 1 - 2 ** 53, 1e15, 123456789012345 ].map(num);

// each base on its own, of small and of large numbers
const small = {
  2: n => (n | 0).toString(2), 3: n => (n | 0).toString(3), 8: n => (n | 0).toString(8), 10: n => (n | 0).toString(10),
  16: n => (n | 0).toString(16), 32: n => (n | 0).toString(32), 36: n => (n | 0).toString(36)
};
const large = {
  2: n => n.toString(2), 4: n => n.toString(4), 7: n => n.toString(7), 10: n => n.toString(10), 16: n => n.toString(16), 32: n => n.toString(32), 36: n => n.toString(36)
};
for (const r in small) for (const n of ints) same(`${n} | 0 in ${r}`, small[r](n), digits(n, +r));
for (const r in large) for (const n of wholes) same(`${n} in ${r}`, large[r](n), digits(n, +r));
const inAny = (n, r) => n.toString(r), intInAny = (n, r) => (n | 0).toString(r);
for (let r = 2; r <= 36; r++) {
  for (const n of wholes) same(`${n} in any ${r}`, inAny(n, num(r)), digits(n, r));
  for (const n of ints) same(`${n} | 0 in any ${r}`, intInAny(n, num(r)), digits(n, r));
}
same('a part of a base', inAny(num(255), num(16.9)), 'ff');
for (const r of [ 0, 1, 37, -16, 1.9, NaN, Infinity, -Infinity, 2 ** 32 + 16 ]) {
  error(`base ${r}`, () => inAny(num(5), num(r)), 'RangeError');
  error(`base ${r} of a whole number`, () => intInAny(num(5), num(r)), 'RangeError');
}
error('base 1, known', () => num(5).toString(1), 'RangeError');
error('base 37, known', () => num(5).toString(37), 'RangeError');
const maybe = (n, r) => n.toString(r);
same('no base', maybe(num(255), undefined), '255');
same('a base as text', maybe(num(255), '16' + cut), 'ff');

// no whole numbers
const odd = [
  [ 0.5, '0.1', '0.8', '0.i', '0.5' ], [ -0.5, '-0.1', '-0.8', '-0.i', '-0.5' ], [ 255.75, '11111111.11', 'ff.c', '73.r', '255.75' ],
  [ -0, '0', '0', '0', '0' ], [ NaN, 'NaN', 'NaN', 'NaN', 'NaN' ], [ Infinity, 'Infinity', 'Infinity', 'Infinity', 'Infinity' ], [ -Infinity, '-Infinity', '-Infinity', '-Infinity', '-Infinity' ],
  [ 2 ** 53, '1' + '0'.repeat(53), '20000000000000', '2gosa7pa2gw', '9007199254740992' ], [ 2 ** 64, '1' + '0'.repeat(64), '10000000000000000', '3w5e11264sg00', '18446744073709552000' ],
  [ 1e21, null, '3635c9adc5dea00000', null, '1e+21' ]
];
for (const [ n, two, hex, most, ten ] of odd) {
  const x = num(n);
  if (two !== null) same(`${n} in 2`, large[2](x), two);
  same(`${n} in 16`, large[16](x), hex);
  if (most !== null) same(`${n} in 36`, large[36](x), most);
  same(`${n} in 10`, large[10](x), ten);
  same(`${n} in any 16`, inAny(x, num(16)), hex);
}

// filled up in front
const fills = [
  [ 'ff, 2', n => (n | 0).toString(16).padStart(2, '0'), 16, 2, '0' ],
  [ 'ff, 8', n => (n | 0).toString(16).padStart(8, '0'), 16, 8, '0' ],
  [ 'ff, 9', n => (n | 0).toString(16).padStart(9, '0'), 16, 9, '0' ],
  [ 'ff, 4 dots', n => (n | 0).toString(16).padStart(4, '.'), 16, 4, '.' ],
  [ 'bits, 8', n => (n | 0).toString(2).padStart(8, '0'), 2, 8, '0' ],
  [ 'bits, 32', n => (n | 0).toString(2).padStart(32, '0'), 2, 32, '0' ],
  [ 'three', n => (n | 0).toString(3).padStart(12, '0'), 3, 12, '0' ],
  [ 'text, 2', n => String(n | 0).padStart(2, '0'), 10, 2, '0' ],
  [ 'text, 5', n => String(n | 0).padStart(5, '0'), 10, 5, '0' ],
  [ 'text, spaces', n => String(n | 0).padStart(6), 10, 6, ' ' ],
  [ 'text, spaces, known', n => String(n | 0).padStart(6, undefined), 10, 6, ' ' ],
  [ 'sum, 3', n => ('' + (n | 0)).padStart(3, '0'), 10, 3, '0' ],
  [ 'sum the other way, 3', n => ((n | 0) + '').padStart(3, '0'), 10, 3, '0' ],
  [ 'a digit', n => (n | 0).toString().padStart(3, 7), 10, 3, '7' ],
  [ 'é', n => (n | 0).toString().padStart(4, 'é'), 10, 4, 'é' ],
  [ '☃', n => (n | 0).toString().padStart(4, '☃'), 10, 4, '☃' ],
  [ 'none', n => (n | 0).toString(16).padStart(0, '0'), 16, 0, '0' ],
  [ 'less than none', n => (n | 0).toString(16).padStart(-3, '0'), 16, 0, '0' ],
  [ 'a part', n => (n | 0).toString(16).padStart(4.9, '0'), 16, 4, '0' ],
  [ 'long', n => (n | 0).toString(16).padStart(300, '0'), 16, 300, '0' ],
  [ 'longer', n => (n | 0).toString(16).padStart(70000, '0'), 16, 70000, '0' ]
];
for (const [ name, f, radix, to, by ] of fills) for (const n of to > 9999 ? ints.slice(0, 2) : ints) same(`${name} of ${n}`, f(n), filled(digits(n, radix), to, by));
same('nothing to fill up with', (num(5) | 0).toString(16).padStart(4, ''), '5');
same('two to fill up with', (num(5) | 0).toString(16).padStart(6, 'ab'), 'ababa5');
const fillTo = (n, to) => n.toString(16).padStart(to, '0'), textTo = (n, to) => String(Math.abs(n)).padStart(to, '0');
for (const to of [ 0, 1, 2, 3, 7, 8, 9, 16, 20, 65, 1000, 65536, 65537, 1e5 ]) for (const n of to > 999 ? wholes.slice(-2) : wholes) {
  same(`${n} up to ${to}`, fillTo(n, num(to)), filled(digits(n, 16), to, '0'));
  same(`|${n}| up to ${to}`, textTo(n, num(to)), filled(digits(Math.abs(n), 10), to, '0'));
}
for (const to of [ NaN, -5, -Infinity, 0.9, -0 ]) same(`up to ${to}`, fillTo(num(255), num(to)), 'ff');
error('up to Infinity', () => fillTo(num(255), num(Infinity)), 'RangeError');
error('up to too many', () => fillTo(num(255), num(2 ** 40)), 'RangeError');
for (const [ n, , hex, , ten ] of odd) {
  same(`${n} filled up`, fillTo(num(n), num(24)), filled(hex, 24, '0'));
  same(`${n} filled up as text`, String(num(n)).padStart(24, '_'), filled(ten, 24, '_'));
}

// as parts of longer texts
const colour = (r, g, b) => `#${(r & 255).toString(16).padStart(2, '0')}${(g & 255).toString(16).padStart(2, '0')}${(b & 255).toString(16).padStart(2, '0')}`;
const clock = s => String(s / 3600 | 0).padStart(2, '0') + ':' + String((s / 60 | 0) % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
const mixed = (a, b, c) => 'x' + (a | 0).toString(16) + '|' + (b | 0).toString(2).padStart(6) + '|' + c.toString(36) + '|' + String(c) + (a | 0).toString(8);
const wide = (a, s) => `☃${(a | 0).toString(16)}${s}${(a | 0).toString(10).padStart(5, '0')}`;
const twice = n => { const s = (n | 0).toString(16); return s + '/' + s.padStart(8, '0') + '/' + s; };
const both = n => { const s = (n | 0).toString(16); return s + s; };
const kept = n => { const s = (n | 0).toString(16); return `${s}, ${s.length}, ${s[0]}`; };
const cutOut = n => ('0' + (n & 255).toString(16)).slice(-2) + ((n & 255) + 256).toString(16).slice(1) + ('000' + (n & 65535).toString(16)).substr(-4);
const percent = n => '%' + (n & 255).toString(16).toUpperCase().padStart(2, '0') + (n & 255).toString(16).padStart(2, '0').toUpperCase();
const first = n => 'f' + (n | 0).toString(16), last = n => (n | 0).toString(16) + 'l', two = n => (n | 0).toString(16) + (n | 0).toString(2);
for (const n of ints) {
  const b = [ n & 255, n >>> 8 & 255, n >>> 16 & 255 ], hex = digits(n, 16);
  same(`colour of ${n}`, colour(...b), '#' + b.map(x => filled(digits(x, 16), 2, '0')).join(''));
  same(`clock of ${n}`, clock(n), [ Math.trunc(n / 3600), Math.trunc(n / 60) % 60, n % 60 ].map(x => filled(digits(x === 0 ? 0 : x, 10), 2, '0')).join(':'));
  same(`mixed ${n}`, mixed(n, n, n), `x${hex}|${filled(digits(n, 2), 6, ' ')}|${digits(n, 36)}|${digits(n, 10)}${digits(n, 8)}`);
  for (const s of [ '', 'a', '★' ]) same(`wide ${n}`, wide(n, s + cut), '☃' + hex + s + filled(digits(n, 10), 5, '0'));
  same(`twice ${n}`, twice(n), `${hex}/${filled(hex, 8, '0')}/${hex}`);
  same(`both ${n}`, both(n), hex + hex);
  same(`kept ${n}`, kept(n), `${hex}, ${hex.length}, ${hex[0]}`);
  const two16 = filled(digits(n & 255, 16), 2, '0');
  same(`cut out of ${n}`, cutOut(n), two16 + two16 + filled(digits(n & 65535, 16), 4, '0'));
  same(`percent ${n}`, percent(n), '%' + two16.toUpperCase() + two16.toUpperCase());
  same(`first ${n}`, first(n), 'f' + hex);
  same(`last ${n}`, last(n), hex + 'l');
  same(`two of ${n}`, two(n), hex + digits(n, 2));
}
for (const [ n, , hex, most, ten ] of odd) if (most !== null) same(`mixed ${n}`, mixed(num(5), num(5), num(n)), `x5|   101|${most}|${ten}5`);

// texts that grow
const grown = (from, n) => { let s = ''; for (let i = from; i < n; i++) s += i.toString(16).padStart(4, '0'); return s; };
const listed = (from, n) => { let s = '[' + cut; for (let i = from; i < n; i++) s += i.toString(7) + ','; return s + ']'; };
const signed = n => { let s = '' + cut; for (let i = -n; i < n; i++) s += (i | 0).toString(2).padStart(3, '_') + ' '; return s; };
let all = '', list = '[', bits = '';
for (let i = 0; i < 700; i++) { all += filled(digits(i, 16), 4, '0'); list += digits(i, 7) + ','; }
for (let i = -40; i < 40; i++) bits += filled(digits(i, 2), 3, '_') + ' ';
same('grown', grown(num(0), num(700)), all);
same('listed', listed(num(0), num(700)), list + ']');
same('signed', signed(num(40)), bits);

// the number changes before the text is used, and the text is used in another place
const later = n => { let k = n | 0; const s = k.toString(16); k += 5; return `${s} ${k}`; };
const branch = (n, x) => { const s = (n | 0).toString(16); if (x) return `yes ${s}`; return `no ${s}`; };
const loop = n => { const s = (n | 0).toString(16).padStart(4, '0'); let r = ''; for (let i = 0; i < 3; i++) r += s; return r; };
const order = n => { const seen = []; const o = { toString() { seen.push('o'); return 'O'; } }; const s = (seen.push('a'), n | 0).toString(16) + o + (seen.push('b'), n | 0).toString(2); return `${s} ${seen}`; };
same('later', later(num(250)), 'fa 255');
same('branch', branch(num(250), num(1) > 0) + branch(num(251), num(1) < 0), 'yes fano fb');
same('loop', loop(num(250)), '00fa00fa00fa');
same('order', order(num(5)), '5O101 a,o,b');

// what has the same names
const own = { toString(r) { return `own ${r}`; }, padStart(n, s) { return `${n}${s}`; } };
const some = (x, r) => x.toString(r);
same('own', some(own, num(16)), 'own 16');
same('a number after it', some(num(255), num(16)), 'ff');
same('a big number', some(BigInt(num(255)), num(16)), 'ff');
same('true', some(num(1) > 0, num(16)), 'true');
same('String of nothing', String() + String(undefined) + String(null), 'undefinednull');

if (fail.length) throw new Error(fail.join('\n'));
console.log('ok');
