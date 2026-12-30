// what is read from lists is put together at once when all of it is text, else part by part
const P = JSON.parse('[6, ["a", "bcd", "", "\\u4e2d", "e", "fg"], [0, 1, 2, 3], 40]');
const check = (name, got, want) => { if (!Object.is(got, want)) throw new Error(`${name}: ${got} instead of ${want}`); };
const plus = list => { let r = list[0]; for (let i = 1; i < list.length; i++) r += list[i]; return r; };
const letters = n => { const r = []; for (let i = 0; i < n; i++) r.push(String.fromCharCode(65 + i)); return r; };
const known = letters(6), made = letters(P[0]), copy = () => made.map(x => x), odd = P[1].map(x => x + '');

// any of them can be missing, two in front make a number
const four = (t, a, b, c, d) => t[a] + t[b] + t[c] + t[d];
const right = (t, a, b, c, d) => t[a] + (t[b] + (t[c] + t[d]));
const pairs = (t, a, b, c, d) => (t[a] + t[b]) + '-' + (t[c] + t[d]);
const mixed = (t, a, b, c, d) => t[a] + b + (t[c] + 0.5) + t[d] + '.';
const all = (name, t) => {
  for (let n = 0; n < 81; n++) {
    const at = i => { const x = i % 3 | 0; return x === 2 ? P[0] + (i & 1) : x * 3; };
    const a = at(n), b = at(n / 3), c = at(n / 9), d = at(n / 27), [ w, x, y, z ] = [ a, b, c, d ].map(k => t[k]), what = `${name} ${a} ${b} ${c} ${d}`;
    check(what, four(t, a, b, c, d), plus([ w, x, y, z ]));
    check(what + ' from the right', right(t, a, b, c, d), plus([ w, plus([ x, plus([ y, z ]) ]) ]));
    check(what + ' in pairs', pairs(t, a, b, c, d), plus([ plus([ w, x ]), '-', plus([ y, z ]) ]));
    check(what + ' with numbers', mixed(t, a, b, c, d), plus([ w, b, plus([ y, 0.5 ]), z, '.' ]));
  }
};
all('known', known);
all('made', made);

// what runs between two parts runs once, and sees what is there then
{
  let calls = 0;
  const count = x => { calls++; return x + ','; };
  const between = (t, n) => { let s = ''; for (let i = 0; i < n; i++) s = t[i] + count(i) + t[i + 1] + t[i + 2]; return s; };
  check('called between', between(made, 4), 'D3,EF');
  check('called between, then missing', between(made, 5), 'E4,Fundefined');
  check('once', calls, 9);
  const put = (t, i, x) => { const s = t[i] + (t[i] = x) + t[i] + t[i + 1]; return s + t[i]; };
  check('written between', put(copy(), 1, 'xy'), 'BxyxyCxy');
  check('written between, then missing', put(copy(), 5, 'xy'), 'Fxyxyundefinedxy');
  const each = (t, n) => { let s = t[0]; for (let i = 1; i < n; i++) { const x = s; s = x + t[i] + (t[i] = x + '!', i) + t[i + 1]; } return s; };
  check('in a loop', each(copy(), 4), 'AB1CC2DD3E');
}

// a text that grows next to them
{
  const none = P[1][2], f = x => '<' + x + '>';
  const rows = (t, n) => { let out = none; for (let i = 0; i < n; i++) out = out + t[i % 6] + f(i) + t[(i + 1) % 6]; return out; };
  check('grows', rows(odd, 7), 'a<0>bcdbcd<1><2>\u4e2d\u4e2d<3>ee<4>fgfg<5>aa<6>bcd');
  const misses = (t, n) => { let out = none; for (let i = 0; i < n; i++) out = out + t[i] + f(i) + t[i + 1]; return out; };
  check('grows, then missing', misses(made, 6), 'A<0>BB<1>CC<2>DD<3>EE<4>FF<5>undefined');
  const long = rows(made, P[3] * 500);
  check('long', long.length + long.slice(-18), '168890A<19998>BB<19999>C');
  const last = (t, n) => { let a = none, b = none; for (let i = 0; i < n; i++) { b = t[i] + a + t[i + 1]; a = a + t[i] + t[i + 1]; } return a + ' ' + b; };
  check('another one', last(made, 5), 'ABBCCDDEEF EABBCCDDEF');
  check('another one, then missing', last(made, 6), 'ABBCCDDEEFFundefined FABBCCDDEEFundefined');
}

// fields that aren't always there
{
  const name = o => o.first + ' ' + o.middle + o.last, list = P[2].map(i => i % 2 ? { first: 'a' + i, middle: 'b ', last: 'c' } : { first: 'd' + i, last: 'e' });
  check('fields', list.map(name).join(), 'd0 undefinede,a1 b c,d2 undefinede,a3 b c');
}

// a number that is no small one sends the sum to the general version when its first parts are only known
{
  const numbers = [ 7, 2 ** 53 - 1, 0.5, NaN, -3, -Infinity ].map(x => Number(P[1][2] + x));
  const inside = (t, s, a, b) => s + t[a] + 've' + (s + Math.floor(b) + 'rown') + ' fox';
  const twice = (t, s, a, b) => s + t[a] + '<' + (t[a + 1] + ':' + Math.floor(b)) + '|' + (s + Math.ceil(b)) + '>';
  const deeper = (t, s, a, b) => s + t[a] + t[a + 1] + '(' + s + (s.slice(1) + (s + Math.round(b) + 'x')) + ')';
  const told = f => numbers.map((b, n) => f(made, odd[n % 2], n % 5, b)).join(' ');
  check('a number inside', told(inside), 'aAvea7rown fox bcdBvebcd9007199254740991rown fox aCvea0rown fox bcdDvebcdNaNrown fox aEvea-3rown fox bcdAvebcd-Infinityrown fox');
  check('two of them', told(twice), 'aA<B:7|a7> bcdB<C:9007199254740991|bcd9007199254740991> aC<D:0|a1> bcdD<E:NaN|bcdNaN> aE<F:-3|a-3> bcdA<B:-Infinity|bcd-Infinity>');
  check('deeper', told(deeper), 'aAB(aa7x) bcdBC(bcdcdbcd9007199254740991x) aCD(aa1x) bcdDE(bcdcdbcdNaNx) aEF(aa-3x) bcdAB(bcdcdbcd-Infinityx)');
}
