// loops that make one number out of the characters of a text: 16 of them are added up at once, in another order.
// Each is compared with the same sum over a list of numbers

const later = String(Date.now()).slice(99), num = x => Number(later + x);
const long = (n, f) => { let s = later; for (let i = 0; i < n; i++) s += String.fromCharCode(f(i)); return s; };
const texts = [ 'a', 'hello', 'fifteen letters', 'sixteen letters!', 'seventeen letters', 'caf\u00e9 \u00ff and a few more words that follow', '\0\0\0', 'a \u{1f600} and \u{1f680} words' ]
  .map(x => later + x).concat(later, [ 31, 32, 33, 47, 200 ].flatMap(n => [ long(n, i => 32 + i * 7 % 224), long(n, i => i * 1237 % 65536) ]));
const seeds = [ 0, 1, -1, 5381, 0x811c9dc5, 2 ** 31, 2 ** 32, 2 ** 32 + 1, -(2 ** 32) - 1, 0.5, -0, NaN, Infinity, 2 ** 50, -(2 ** 51), 2 ** 53, 1e300 ].map(num);
const codes = s => s.split('').map(x => x.charCodeAt(0)), points = s => s.split('').map((_, i) => s.codePointAt(i));

const same = (name, is, should, ...more) => { if (!Object.is(is, should)) throw new Error(`${name}: ${is} instead of ${should} ${more.map(x => JSON.stringify(x)).join(' ')}`); };
const check = (name, loop, sum, list = codes) => {
  let all = 0;
  for (const s of texts) for (const h of seeds) {
    const is = loop(s, h);
    same(name, is, sum(list(s), h), s, h);
    all = (all * 7 + (is | 0)) % 1000003;
  }
  console.log(name, all);
};

check('java', (s, h) => { for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; return h; },
  (l, h) => { for (const c of l) h = h * 31 + c | 0; return h; });
check('shifted', (s, h) => { for (let i = 0, n = s.length; i < n; i++) { const c = s.charCodeAt(i); h = (h << 5) - h + c; h |= 0; } return h; },
  (l, h) => { for (const c of l) { h = (h << 5) - h + c; h |= 0; } return h; });
check('and itself', (s, h) => { let i = 0; while (i < s.length) { h = (h << 5) - h + s[i].charCodeAt(0); h = h & h; i++; } return h; },
  (l, h) => { for (const c of l) { h = (h << 5) - h + c; h = h & h; } return h; });
check('without a sign', (s, h) => { for (let i = 0; i < s.length; ++i) h = h * 33 + s.charAt(i).charCodeAt(0) + 1 >>> 0; return h; },
  (l, h) => { for (const c of l) h = h * 33 + c + 1 >>> 0; return h; });
check('imul', (s, h) => { for (let i = 0; i < s.length; i += 1) h = Math.imul(65599, h) + s.charCodeAt(i) | 0; return h; },
  (l, h) => { for (const c of l) h = Math.imul(65599, h) + c | 0; return h; });
check('too large to be exact', (s, h) => { for (let i = 0; i < s.length; i++) h = (h * 16777619 >>> 0) + s.charCodeAt(i) >>> 0; return h; },
  (l, h) => { for (const c of l) h = (h * 16777619 >>> 0) + c >>> 0; return h; });
check('less', (s, h) => { for (let i = 0; i < s.length; i++) h = h * -31 - s.charCodeAt(i) * 7 - 5 | 0; return h; },
  (l, h) => { for (const c of l) h = h * -31 - c * 7 - 5 | 0; return h; });
check('every second', (s, h) => { for (let i = 0; i < s.length; i += 2) h = h * 31 + s.charCodeAt(i) | 0; return h; },
  (l, h) => { for (let i = 0; i < l.length; i += 2) h = h * 31 + l[i] | 0; return h; });
check('beside it', (s, h) => { for (let i = 0; i < s.length; i++) h = h * 31 + s[i].charCodeAt(1) | 0; return h; },
  (l, h) => l.length ? 0 : h);
check('exclusive or', (s, h) => { for (let i = 0; i < s.length; i++) h = h * 33 ^ s.charCodeAt(i); return h; },
  (l, h) => { for (const c of l) h = h * 33 ^ c; return h; });

check('from far away', (s, h) => { h = (h | 0) * 65536 + 1; for (let i = 0; i < s.length; i++) h = h * 1000003 + s.charCodeAt(i) | 0; return h; },
  (l, h) => { h = (h | 0) * 65536 + 1; for (const c of l) h = h * 1000003 + c | 0; return h; });

check('from far above', (s, h) => { h = (h | 0) * -65536 + 1; for (let i = 0; i < s.length; i++) h = h * 1000003 + s.charCodeAt(i) | 0; return h; },
  (l, h) => { h = (h | 0) * -65536 + 1; for (const c of l) h = h * 1000003 + c | 0; return h; });

// h grows, and is used as it is or only its low bits
check('growing', (s, h) => { for (let i = 0; i < s.length; i++) h = (h << 5) + h + s.charCodeAt(i); return h; },
  (l, h) => { for (const c of l) h = (h << 5) + h + c; return h; });
check('low bits', (s, h) => { for (let i = 0; i < s.length; i++) h = (h << 5) + h + s.charCodeAt(i); return h >>> 0; },
  (l, h) => { for (const c of l) h = (h << 5) + h + c; return h >>> 0; });
check('sdbm', (s, h) => { for (let i = 0; i < s.length; i++) h = s.charCodeAt(i) + (h << 6) + (h << 16) - h; return (h & 0xffff) + 1; },
  (l, h) => { for (const c of l) h = c + (h << 6) + (h << 16) - h; return (h & 0xffff) + 1; });
check('only added', (s, h) => { for (let i = 0; i < s.length; i++) h += s.charCodeAt(i); return h; },
  (l, h) => { for (const c of l) h += c; return h; });
check('the last one', (s, h) => { for (let i = 0; i < s.length; i++) h = h * 0 - s.charCodeAt(i); return h; },
  (l, h) => { for (const c of l) h = h * 0 - c; return h; });
check('negated', (s, h) => { for (let i = 0; i < s.length; i++) h = s.charCodeAt(i) * -1; return h; },
  (l, h) => { for (const c of l) h = c * -1; return h; });

// remainders and masks
check('% 1009', (s, h) => { for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1009; return h; },
  (l, h) => { for (const c of l) h = (h * 31 + c) % 1009; return h; });
check('% 1009 of an int', (s, h) => { h |= 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1009; return h; },
  (l, h) => { h |= 0; for (const c of l) h = (h * 31 + c) % 1009; return h; });
check('% a large one', (s, h) => { for (let i = 0; i < s.length; i++) { h = h * 131 + s.charCodeAt(i) + 1; h %= 1000000007; } return h; },
  (l, h) => { for (const c of l) { h = h * 131 + c + 1; h %= 1000000007; } return h; });
check('% 2 ** 31', (s, h) => { h = h >>> 0; for (let i = 0; i < s.length; i++) h = (h * 65599 + s.charCodeAt(i)) % 2147483648; return h; },
  (l, h) => { h = h >>> 0; for (const c of l) h = (h * 65599 + c) % 2147483648; return h; });
check('% 2 ** 32', (s, h) => { for (let i = 0; i < s.length; i++) h = (h * 37 + s.charCodeAt(i)) % 4294967296; return h; },
  (l, h) => { for (const c of l) h = (h * 37 + c) % 4294967296; return h; });
check('% and less', (s, h) => { for (let i = 0; i < s.length; i++) h = (h * 31 + 70000 - s.charCodeAt(i)) % 1009; return h; },
  (l, h) => { for (const c of l) h = (h * 31 + 70000 - c) % 1009; return h; });
check('% of 32 bits', (s, h) => { for (let i = 0; i < s.length; i++) h = ((h * 65599 >>> 0) + s.charCodeAt(i)) % 1000000007; return h; },
  (l, h) => { for (const c of l) h = ((h * 65599 >>> 0) + c) % 1000000007; return h; });
check('% in between', (s, h) => { for (let i = 0; i < s.length; i++) h = h * 31 % 65521 + s.charCodeAt(i); return h; },
  (l, h) => { for (const c of l) h = h * 31 % 65521 + c; return h; });
check('31 bits', (s, h) => { for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) & 0x7fffffff; return h; },
  (l, h) => { for (const c of l) h = h * 31 + c & 0x7fffffff; return h; });
check('16 bits', (s, h) => { for (let i = 0; i < s.length; i++) h = (h << 1) + s.charCodeAt(i) & 0xffff; return h; },
  (l, h) => { for (const c of l) h = (h << 1) + c & 0xffff; return h; });
check('with holes', (s, h) => { for (let i = 0; i < s.length; i++) h = h * 3 + s.charCodeAt(i) & 0xff00; return h; },
  (l, h) => { for (const c of l) h = h * 3 + c & 0xff00; return h; });
check('code points', (s, h) => { for (let i = 0; i < s.length; i++) h = h * 31 + s.codePointAt(i) | 0; return h; },
  (l, h) => { for (const c of l) h = h * 31 + c | 0; return h; }, points);

// a part of the text. Behind its end there is NaN
const part = (s, h, i, to) => { for (; i < to; i++) h = h * 31 + s.charCodeAt(i) | 0; return h * 1000 + i; };
for (const [ from, to ] of [ [ 0, 5 ], [ 3, 40 ], [ -2, 20 ], [ 7, 7 ], [ 20, 3 ], [ 1, 300 ], [ -300, 30 ] ]) check(`from ${from} to ${to}`,
  (s, h) => part(s, h, num(from) | 0, num(to) | 0),
  (l, h) => { let i = from; for (; i < to; i++) h = h * 31 + (i < 0 || i >= l.length ? NaN : l[i]) | 0; return h * 1000 + i; });

// what follows the loop
check('the place', (s, h) => { let i = 0; h |= 0; for (; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; return i * 3 + (h & 1); },
  (l, h) => { h |= 0; for (const c of l) h = h * 31 + c | 0; return l.length * 3 + (h & 1); });
check('how many', (s, h) => { let n; for (let i = 0; i < (n = s.length); i++) h = h * 31 + s.charCodeAt(i) | 0; return h + n; },
  (l, h) => { for (const c of l) h = h * 31 + c | 0; return h + l.length; });
const upper = new Map(texts.map(x => [ x, x.toUpperCase() + 'and more' ]));
// used only where a number isn't as small as most, which another version of the function is for
const sizes = [ 1, 2, 3, 2 ** 30 ].map(x => (num(x) | 0) * 1024);
check('as it was', (s, h) => { for (let i = 0; i < s.length; i++) h = h + (s.charCodeAt(i) * 0 + 0); return h; },
  (l, h) => h);
check('the length, later', (s, h) => { let n; h |= 0; for (let i = 0; i < (n = s.length); i++) h = h * 31 + s.charCodeAt(i) | 0; const size = sizes[h & 3]; return size > 2 ** 32 ? n * 3 : h; },
  (l, h) => { h |= 0; for (const c of l) h = h * 31 + c | 0; return (h & 3) === 3 ? l.length * 3 : h; });
check('all of it, later', (s, h) => { for (let i = 0; i < s.length; i++) h = (h << 5) + h + s.charCodeAt(i); if (sizes[h & 3] > 2 ** 32) return h; return h | 0; },
  (l, h) => { for (const c of l) h = (h << 5) + h + c; return (h & 3) === 3 ? h : h | 0; });
check('two texts', (s, h) => { const t = upper.get(s); for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) + t.charCodeAt(i) | 0; return h; },
  (l, h) => { const t = codes(String.fromCharCode(...l).toUpperCase()); l.forEach((c, i) => { h = h * 31 + c + t[i] | 0; }); return h; });
check('twice', (s, h) => { for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; for (let i = 0; i < s.length; i++) h = h * 33 + s.charCodeAt(i) >>> 0; return h; },
  (l, h) => { for (const c of l) h = h * 31 + c | 0; for (const c of l) h = h * 33 + c >>> 0; return h; });
check('word by word', (s, h) => { let all = 0; for (const w of s.split(' ')) { let n = h | 0; for (let i = 0; i < w.length; i++) n = n * 31 + w.charCodeAt(i) | 0; all = all * 31 + n | 0; } return all; },
  (l, h) => { let all = 0, n = h | 0; for (const c of [ ...l, 32 ]) if (c === 32) { all = all * 31 + n | 0; n = h | 0; } else n = n * 31 + c | 0; return all; });
check('on and on', (s, h) => { for (let k = 0; k < 3; k++) for (let i = 0; i < s.length; i++) h = (h << 5) + h + s.charCodeAt(i); return h | 0; },
  (l, h) => { for (const c of [ ...l, ...l, ...l ]) h = (h << 5) + h + c; return h | 0; });
let rounds = 0;
const count = () => { rounds++; };
check('counted', (s, h) => { const before = rounds; for (let i = 0; i < s.length; i++) { h = h * 31 + s.charCodeAt(i) | 0; count(); } return h * 1000 + rounds - before; },
  (l, h) => { for (const c of l) h = h * 31 + c | 0; return h * 1000 + l.length; });
check('held by a function', (s, h) => { for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; return (() => h)(); },
  (l, h) => { for (const c of l) h = h * 31 + c | 0; return h; });

// nothing to read
const java = s => { let h = 7; for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; return h; };
const first = (s, n) => { let h = 7; for (let i = 0; i < n; i++) h = (h << 5) + h + s.charCodeAt(i); return h; };
for (const x of [ texts[4], undefined, texts[5], null ]) {
  const tried = f => { try { return String(f()); } catch (e) { return e.name; } };
  const is = [ tried(() => java(x)), tried(() => first(x, 16)), tried(() => first(x, 0)) ].join();
  if (x == null) same('nothing', is, 'TypeError,TypeError,7');
  console.log(is);
}

// h fits into 32 bits until the last round
const last = (s, h) => { for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i); return h; };
let back = 31;
for (let i = 0; i < 4; i++) back = Math.imul(back, 2 - Math.imul(31, back));
for (const n of [ 1, 15, 16, 17, 32, 40 ]) {
  let h = num(2 ** 31 - 1);
  for (let i = 0; i < n; i++) h = Math.imul(h, back);
  same('beyond 32 bits', last(later + '\0'.repeat(n - 1) + 'z', h), 2 ** 31 - 1 + 122, n);
}

// h is a whole number for many rounds, and then too large to be exact
const many = long(3e5, i => 97 + i % 26).repeat(5), sum = (s, h) => { for (let i = 0; i < s.length; i++) h = (h << 5) + h + s.charCodeAt(i); return h; };
let exact = 5381n;
for (const c of codes(many)) exact += BigInt(Number(exact & 0xffffffffn) << 5) + BigInt(c);
same('many', sum(many, 5381), Number(exact));
console.log(Number(exact));
const most = (later + '\uffff').repeat(1.1e6), times = (s, h) => { for (let i = 0; i < s.length; i++) h += s.charCodeAt(i) * 131071; return h; };
let rounded = num(0);
for (let i = 0; i < 1.1e6; i++) rounded += 65535 * 131071;
same('too many', times(most, num(0)), rounded);
console.log(rounded, rounded - 1.1e6 * (65535 * 131071));
const start = s => { let h = 0; for (let i = 0; i < s.length; i++) h += s.charCodeAt(i) * 131071; return h >>> 0; };
same('too many from 0', start(most), rounded >>> 0);
const again = (s, n) => { let h = 0; for (let k = 0; k < n; k++) for (let i = 0; i < s.length; i++) h += s.charCodeAt(i) * 131071; return h >>> 0; };
same('too many in all', again((later + '\uffff').repeat(1e5), num(11)), rounded >>> 0);
const more = (s, h, n) => { for (let i = 0; i < s.length; i++) h += s.charCodeAt(i) * 131071; for (let k = 0; k < n; k++) h += 1099511627775; return h >>> 0; };
let after = num(5e5) * (65535 * 131071);
for (let k = 0; k < 9000; k++) after += 1099511627775;
same('and more after it', more((later + '\uffff').repeat(5e5), num(0), num(9000)), after >>> 0);
console.log(after, after >>> 0);

// texts from outside: one that's known, one that changes now and then, one that the loop itself changes, one of a closure
const KNOWN = 'a text that is known before the program runs, and long enough', plain = (l, h) => { for (const c of l) h = h * 31 + c | 0; return h; };
let shared = later + 'the first one';
const known = h => { for (let i = 0; i < KNOWN.length; i++) h = h * 31 + KNOWN.charCodeAt(i) | 0; return h; };
const variable = h => { for (let i = 0; i < shared.length; i++) h = h * 31 + shared.charCodeAt(i) | 0; return h; };
const changing = h => { for (let i = 0; i < shared.length; i++) { h = h * 31 + shared.charCodeAt(i) | 0; if (i === 17) shared = later + 'another text, also long enough for it'; } return h; };
const inside = s => { const f = h => { for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; return h; }; return f(1) + f(2); };
let all = 0;
for (const s of texts) {
  const h = num(7), l = codes(s);
  shared = s;
  same('known', known(h), plain(codes(later + KNOWN), h));
  same('variable', variable(h), plain(l, h), s);
  same('closure', inside(s), plain(l, 1) + plain(l, 2), s);
  same('changing', changing(h), plain(s.length > 18 ? [ ...l.slice(0, 18), ...codes(shared).slice(18) ] : l, h), s);
  all = (all * 7 + variable(h)) % 1000003;
}
console.log('from outside', all);
