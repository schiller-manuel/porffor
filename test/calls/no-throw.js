// try blocks in which nothing, something or only their own handlers throw
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, want, fn) => {
  let got;
  try { got = String(fn()); } catch (e) { got = 'threw ' + (e?.name ?? e); }
  if (got !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); }
};
const add = (a, b) => a + b;
const calm = (a, b) => { try { return add(a, b) * 2; } catch { return -1; } finally { a++; } };
test('nothing', '6,8,-2', () => [ calm(n, 2), calm(n, 3), calm(-1, 0) ]);
test('nothing with code behind it', '3 3 9', () => { let a = n, b = 0; try { a += 2; b = a; } finally { b *= 3; } return [ a, a, b ].join(' '); });
test('nothing in a loop', '0 1 2 | 12', () => { let s = '', t = 0; for (let i = 0; i < 9; i++) { try { if (i % 2) continue; if (i > 5) break; t += i; s += i / 2 + ' '; } finally { t++; } } return s + '| ' + (t + n - 2); });
const deep = x => { try { return x === 0 ? 0 : deep(x - 1) + 1; } catch (e) { return -1e6; } };
test('itself', '40', () => deep(39 + n));
const ever = x => ever(x + 1) + 1, tooDeep = () => { try { return ever(n); } catch (e) { return e.name; } };
test('no room left', 'RangeError', tooDeep);
const known = x => { try { return x.a + 1; } catch (e) { return e.name; } };
test('a property', '2,TypeError,NaN', () => [ known({ a: n }), known(n > 5 ? { a: 1 } : null), known({}) ]);
const digits = x => { try { return n.toFixed(x); } catch (e) { return e.name; } };
test('a built-in', '1.00,RangeError', () => [ digits(2), digits(200) ]);
const thrower = x => { if (x > 2) throw x; return x; };
const inner = x => { let r = ''; try { try { r += thrower(x); } catch (e) { r += 'c' + thrower(e - 1); } finally { r += 'f'; } } catch (e) { r += 'o' + e; } return r; };
test('from handlers', '1f,c2f,fo4', () => [ inner(n), inner(3), inner(5) ]);
const outer = x => { let r = ''; try { try { r += add(x, 1); } catch (e) { r += 'c' + thrower(9); } finally { r += 'f' + thrower(x); } } catch (e) { r += 'o' + e; } return r; };
test('only behind the inner one', '2f1,4o3', () => [ outer(n), outer(3) ]);
const last = x => { for (;;) { try { return add(x, 1); } finally { if (x > 1) break; } } return 'left'; };
test('left in finally', '2,left', () => [ last(n), last(2) ]);
const seen = x => { let k = x; try { k = 5; thrower(k * x); k = 6; } catch { k *= 10; } return k; };
test('values from before', '50,6', () => [ seen(n), seen(0) ]);
const even = x => { try { return x === 0 ? 'even' : odd(x - 1); } finally { x = 0; } }, odd = x => { try { return x === 0 ? 'odd' : even(x - 1); } catch { return '?'; } };
test('each other', 'even,odd', () => [ even(9 + n), even(6 + n) ]);
const one = x => { try { if (x === 7) throw 'seven'; return add(x, x); } catch (e) { return e; } };
test('its own throw', '2,seven', () => [ one(n), one(6 + n) ]);
const text = { toString() { throw new RangeError('no text'); } }, plus = x => { try { return 'a' + x; } catch (e) { return e.message; } };
test('conversions', 'a1,no text', () => [ plus(n), plus(text) ]);
const sum = l => { let t = 0; try { for (const x of l) t += x; } catch { t = -1; } return t; };
test('a loop over values', '6,-1', () => [ sum([ n, 2, 3 ]), sum(n > 5 ? [] : undefined) ]);
const counted = f => { let k = 0; try { k = f(n); } catch (e) { k = -e; } return k; };
test('a function given', '2,-3', () => [ counted(x => x + 1), counted(x => { throw x + 2; }) ]);
const big = x => { try { return BigInt(x) * 2n; } catch (e) { return e.name; } };
test('bigints', '2,RangeError', () => [ big(n), big(n / 2) ]);
if (failed) process.exit(1);
