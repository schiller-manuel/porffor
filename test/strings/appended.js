// texts that grow by += and are looked at in between
const eq = (a, b, what) => { if (!Object.is(a, b)) throw new Error(what + ': got ' + String(a) + ', expected ' + String(b)); };
const any = [ x => x, x => x ][Date.now() > 0 ? 0 : 1];
const parts = n => Array.from({ length: n }, (_, i) => String.fromCharCode(97 + i % 26));

// comparisons and arithmetic between two appends leave what others hold alone
{
  let s = '', kept = [], same = 0, less = 0, sum = 0;
  for (const p of parts(200)) {
    s += p;
    if (s === kept[kept.length - 1]) same++;
    if (s < 'b') less++;
    if (s != 'abc' && s !== 'abcd') sum++;
    sum += s * 0 === 0 ? 1 : 0;
    if (!s) throw new Error('empty');
    if (typeof s !== 'string') throw new Error('type');
    kept.push(s);
  }
  eq(kept.map(x => x.length).join(), Array.from({ length: 200 }, (_, i) => i + 1).join(), 'lengths');
  eq(kept.every((x, i) => x === kept[199].slice(0, i + 1)), true, 'every one is a start of the last');
  eq([ same, less, sum ].join(), '0,200,198', 'counts');
}

// code that runs in the middle of an operator and appends
const trap = (all, f) => ({ valueOf() { f(); return all; } });
{
  let s = 'x';
  s += 'y';
  const held = [];
  const run = [
    [ 'a < b', () => s < trap('xz', () => { s += '1'; held.push(s); }) ],
    [ 'a > b', () => s > trap('xz', () => { s += '2'; }) ],
    [ 'a == b', () => s == trap('xy12', () => { s += '3'; }) ],
    [ 'a != b', () => s != trap('xy123', () => { s += '4'; }) ],
    [ 'a - b', () => s - trap(1, () => { s += '5'; }) ],
    [ 'b < a', () => trap('xy', () => { s += '6'; }) < s ],
    [ 'b == a', () => trap('xy12345', () => { s += '7'; }) == s ],
    [ 'b - a', () => trap(3, () => { s += '8'; }) - s ],
    [ 'b * a', () => trap(3, () => { s += '9'; }) * s ],
    [ 'a % b', () => s % trap(3, () => { s += '0'; }) ]
  ];
  eq(run.map(([ what, f ]) => what + ' ' + f()).join('; '), 'a < b true; a > b false; a == b true; a != b false; a - b NaN; b < a true; b == a false; b - a NaN; b * a NaN; a % b NaN', 'results');
  eq(s, 'xy1234567890', 'all of them ran');
  eq(held[0], 'xy1', 'held text');
}
{
  // the text an operator took must not grow under it
  let s = '1';
  s += '2';
  eq(s - trap(2, () => { s += '3'; }), 10, 'minus');
  eq(s * trap(2, () => { s += '4'; }), 246, 'times');
  eq(s / trap(2, () => { s += '5'; }), 617, 'divided');
  eq(s == trap(12345, () => { s += '6'; }), true, 'equal to a number');
  eq(s < trap(123457, () => { s += '7'; }), true, 'less than a number');
  eq(s >= trap(1234567, () => { s += '8'; }), true, 'at least a number');
  eq(trap(12345678, () => { s += '9'; }) == s, true, 'the text from before counts');
  eq(s, '123456789', 'grown');
}

// tests, conditions, loops
{
  let s = '', n = 0;
  while (s !== 'aaaaaaaaaa') { s += 'a'; n++; }
  eq(n, 10, 'while');
  for (s = ''; s < 'bbbb'; s += 'b') n++;
  eq(n + s, '14bbbb', 'for');
  do s += 'c'; while (!(s > 'bbbbcc'));
  eq(s, 'bbbbccc', 'do');
  let t = '';
  t += '';
  eq(t ? 1 : 2, 2, 'empty is false');
  t += 'x';
  eq((t ? 1 : 2) + (t && 5 ? 1 : 0) + (!t ? 5 : 0) + (!!t ? 7 : 0), 9, 'filled is true');
  const u = t || 'y';
  t += 'z';
  eq(u + t, 'xxz', 'value of ||');
}

// captured, in objects, kept by a closure
{
  let s = '';
  const add = x => { s += x; return s === 'ab' || s > 'b'; }, get = () => s;
  const got = [ add('a'), get(), add('b'), get(), add('c'), get() ];
  eq(got.join(), 'false,a,true,ab,false,abc', 'closure');
  const o = { s: '' }, all = [];
  for (const p of parts(30)) { o.s += p; if (o.s !== 'abc' && o.s < 'b') all.push(o.s); }
  eq(all.length + all[0] + all[28].length, '29a30', 'property');
}

// values of an append used in lists of expressions
{
  let s = '', n = 0, last;
  s += 'a', n++, s += 'b', last = s, s += 'c', n += s.length;
  eq(s + n + last, 'abc4ab', 'comma');
  const f = x => (s += x, n -= 1, s);
  const a = f('d'), b = f('e');
  eq(a + '|' + b + '|' + n, 'abcd|abcde|2', 'comma in a function');
  const g = () => (s += 'f', s === 'abcdef' ? (s += 'g', s) : s);
  eq(g() + g(), 'abcdefgabcdefgf', 'comma with a condition');
  let i = 0;
  const h = (i++, i += 2, i--, i);
  eq(h, 2, 'numbers');
  let big = 1n;
  const j = (big++, big += 2n, big);
  eq(j, 4n, 'bigints');
  const o = { n: 1, get up() { return ++this.n; } }, k = (o.n++, o.up, o.n += 1, delete o.zero, o.n);
  eq(k, 4, 'properties and getters');
  let threw = '';
  try { (null.x, n = 100); } catch (e) { threw = e.constructor.name; }
  eq(threw + n, 'TypeError2', 'unused read still throws');
  try { (missing, n = 100); } catch (e) { threw = e.constructor.name; }
  eq(threw + n, 'ReferenceError2', 'unused name still throws');
  try { (Symbol('s') + 1, n = 100); } catch (e) { threw = e.constructor.name; }
  eq(threw + n, 'TypeError2', 'unused sum still throws');
  try { (1n + 1, n = 100); } catch (e) { threw = e.message.slice(0, 10); }
  eq(threw + n, 'Cannot mix2', 'unused mixed sum still throws');
}

// typeof next to every kind of name
{
  const values = [ 'text', any('ä€'), 1, NaN, true, undefined, null, 5n, 2n ** 80n, Symbol('s'), {}, [], () => 1, class { }, new String('x'), new Number(1), Object(1n), Object(Symbol('t')), new Date(0), /x/, new Map() ];
  const names = [ 'string', 'number', 'boolean', 'undefined', 'bigint', 'symbol', 'object', 'function', 'text' ];
  const checks = [
    x => typeof x === 'string', x => typeof x === 'number', x => typeof x === 'boolean', x => typeof x === 'undefined', x => typeof x === 'bigint', x => typeof x === 'symbol', x => typeof x === 'object', x => typeof x === 'function', x => typeof x === 'text',
    x => 'string' == typeof x, x => 'number' == typeof x, x => 'boolean' == typeof x, x => 'undefined' == typeof x, x => 'bigint' == typeof x, x => 'symbol' == typeof x, x => 'object' == typeof x, x => 'function' == typeof x, x => 'text' == typeof x
  ];
  const no = [
    x => typeof x !== 'string', x => typeof x !== 'number', x => typeof x !== 'boolean', x => typeof x !== 'undefined', x => typeof x !== 'bigint', x => typeof x !== 'symbol', x => typeof x !== 'object', x => typeof x !== 'function', x => typeof x !== 'text'
  ];
  values.forEach((x, i) => {
    const t = typeof x;
    checks.forEach((f, j) => eq(f(x), t === names[j % 9], `value ${i}, check ${j}`));
    no.forEach((f, j) => eq(f(x), t !== names[j], `value ${i}, not ${j}`));
  });
}

// read once more before the sum is stored
{
  const kept = [], x = any('12');
  let s = '-', top = '';
  const add = y => { s += y; }, keep = () => { kept.push(s); return ''; };
  for (let i = 0; i < 4; i++) {
    add('ab');
    const sum = s + x, old = s;
    s = sum;
    kept.push(old);
    const next = s + 'c';
    keep();
    s = next;
  }
  eq(kept.join(), '-ab,-ab12,-ab12cab,-ab12cab12,-ab12cab12cab,-ab12cab12cab12,-ab12cab12cab12cab,-ab12cab12cab12cab12', 'variable of a function');
  kept.length = 0;
  for (const o of [ { s: '' }, any({ s: '', [any('b')]: 1 }), new class { s = ''; }() ]) for (let i = 0; i < 3; i++) {
    o.s += 'ab';
    const sum = o.s + x, old = o.s;
    o.s = sum;
    kept.push(old, o.s.length);
  }
  eq(kept.join(), Array(3).fill('ab,4,ab12ab,8,ab12ab12ab,12').join(), 'field');
  kept.length = 0;
  const list = any([ '', 1 ]);
  for (let i = 0; i < 3; i++) {
    list[0] += 'ab';
    const sum = list[0] + x, old = list[0];
    list[0] = sum;
    kept.push(old);
  }
  eq(kept.join(), 'ab,ab12ab,ab12ab12ab', 'element');
  for (let i = 0; i < 3; i++) top += 'ab';
  eq(top, 'ababab', 'plain');
}
