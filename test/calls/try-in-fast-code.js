// functions with a try in which a value isn't what was expected: inside the try, in its handler and behind it
const n = process.argv.length > 5 ? 2 : 1, many = n * 1500;
let failed = 0;
const test = (name, want, got) => { if (String(got) !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); } };
const ints = Array.from({ length: many }, (_, i) => i % 9), odd = ints.map((x, i) => i === many - 5 ? 2 ** 31 : x);
const each = (name, want, fn) => test(name, want, [ ints, odd ].map(l => fn(l, many) + ' ' + fn(l, 4)).join(' | '));
const thrower = x => { if (x > 2e9) throw new RangeError('large ' + x); return x; };

const only = (l, n) => { let s = 0; try { for (let i = 0; i < n; i++) s = s + l[i]; } catch { s = -1; } return s; };
const last = (l, n) => { let s = 0, t = 0; try { for (let i = 0; i < n; i++) { s = s + l[i]; t = i; } } finally { t = t * 2; } return s + ',' + t; };
const after = (l, n) => { let s = 0, t = 0; try { try { for (let i = 0; i < n; i++) s = s + l[i]; } catch { s = -1; } t = thrower(s); } catch (e) { t = e.message; } return s + ',' + t; };
const rounds = (l, n) => { let s = 0, t = 0; try { for (let i = 0; i < n; i++) { try { s = s + l[i]; if (i % 500 === 9) throw i; } catch (e) { t = t + e; } finally { t = t + 1; } } } catch { t = 'never'; } return s + ',' + t; };
const handler = (l, n) => { let s = 0, t = 0; try { t = thrower(n > 5 ? 3e9 : n); } catch (e) { for (let i = 0; i < n; i++) s = s + l[i]; t = e.message; } return s + ',' + t; };
const behind = (l, n) => { let s = 0, t = 0; try { t = thrower(n) + 1; } catch { t = 'never'; } for (let i = 0; i < n; i++) s = s + l[i]; return s + ',' + t; };
const deep = (l, n) => { let s = 0, t = ''; try { try { try { for (let i = 0; i < n; i++) s = s + l[i]; } finally { t += 'a'; } } catch { t += 'never'; } finally { t += 'b'; } thrower(s); t += 'c'; } catch (e) { t += e.name; } finally { t += 'd'; } return s + t; };
const early = (l, n) => { let s = 0; for (let k = 0; k < 3; k++) { try { for (let i = 0; i < n; i++) { s = s + l[i]; if (s > 3e9) return 'left ' + s; } if (k > 1) break; } finally { s = s + k; } } return s; };
const own = (l, n) => { let s = 0, seen = ''; try { for (let i = 0; i < n; i++) { try { s = s + l[i]; if (i === n - 2) s = s + thrower(l[i - 3 < 0 ? 0 : i - 3]); } catch (e) { seen += e.message; for (let j = 0; j < n; j++) s = s + l[j]; } finally { s = s + 1; } } } catch { seen = 'never'; } return s + ',' + seen; };
const inner = (l, n) => { let s = 0, k = 0; try { for (; k < n; k++) s = s + l[k]; } finally { s = s * 2; } for (let i = 0; i < n; i++) s = s + thrower(l[i]); return s; };
let depth = 0;
const again = (l, n) => { let s = 0; try { for (let i = 0; i < n; i++) s = s + l[i]; if (depth++ % 4 < 3) s += again(l, n); } catch { s = -1; } return s; };
each('nothing throws', '5991 6 | 2147489638 6', (l, n) => only(l, n));
each('only finally', '5991,2998 6,6 | 2147489638,2998 6,6', (l, n) => last(l, n));
each('thrown after it', '5991,5991 6,6 | 2147489638,large 2147489638 6,6', (l, n) => after(l, n));
each('thrown in some rounds', '5991,3027 6,4 | 2147489638,3027 6,4', (l, n) => rounds(l, n));
each('in a handler', '5991,large 3000000000 0,4 | 2147489638,large 3000000000 0,4', (l, n) => handler(l, n));
each('behind it', '5991,1501 6,5 | 2147489638,1501 6,5', (l, n) => behind(l, n));
each('three in each other', '5991abcd 6abcd | 2147489638abRangeErrord 6abcd', (l, n) => deep(l, n));
each('left early', '17976 21 | left 4294979262 21', (l, n) => early(l, n));
each('goes on after its own throw', '7492, 10, | 4294980776,large 2147483648 10,', (l, n) => own(l, n));
each('thrown behind it', '17973 18 | large 2147483648 18', (l, n) => { try { return inner(l, n); } catch (e) { return e.message; } });
each('calls itself', '23964 24 | 8589958552 24', (l, n) => again(l, n));

const declared = x => { try { { function inner() {} } if (x) throw 1; } catch { return typeof inner; } };
test('a function from a block in the try', 'function', declared(n));
const grown = x => { let s = '', t; for (let i = 0; i < x; i++) s += i % 10; try { t = s + 'y'; if (x) throw 1; } catch { return s + ' ' + t; } };
test('a text before more was added to it', '0123456789 0123456789y', grown(n * 10));
const mixed = (any, x) => { let s = any; try { if (x > 99) throw s; s = any?.x; if (x > 98) throw s; } catch { return typeof s; } s = ''; for (let i = 0; i < x; i++) { try { s += i; if (i % 3 === 0) throw 1; } catch { s += '-'; } } return s; };
test('a text where something unknown was', '0-123-456-,0-123-456-', JSON.parse('[{"x":1},null]').map(any => mixed(any, n * 7)));
if (failed) process.exit(1);
