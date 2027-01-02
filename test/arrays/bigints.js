// BigInts that need a block of their own survive collections in arrays filled by push, fill, stores and copies
const garbage = n => { let k = []; for (let i = 0; i < n; i++) k = [ k.length, {}, 'x' + i ]; return k; };
const push = (a, v) => a.push(v);
const kept = [];
for (let round = 0; round < 12; round++) {
  const pushed = [], stored = [], filled = new Array(5).fill(-1n - BigInt(round));
  for (let i = 0; i < 120; i++) {
    push(pushed, -BigInt(i) - 1n);
    stored[i] = 2n ** 70n + BigInt(i);
    if (i % 40 === 0) garbage(200);
  }
  kept.push([ pushed, stored, filled, pushed.slice(10, 20), [ ...stored, -5n ], pushed.concat(stored), Array.from(pushed) ]);
  if (kept.length > 4) kept.shift();
  garbage(1500);
  for (const [ p, s, f, sl, sp, c, fr ] of kept) {
    for (let i = 0; i < 120; i++) if (p[i] !== -BigInt(i) - 1n || s[i] !== 2n ** 70n + BigInt(i) || sp[i] !== s[i] || c[i] !== p[i] || c[120 + i] !== s[i] || fr[i] !== p[i]) throw new Error('lost ' + i);
    for (let i = 0; i < 10; i++) if (sl[i] !== -BigInt(i) - 11n) throw new Error('lost in slice');
    if (sp[120] !== -5n || f[0] !== f[4] || f[0] >= 0n) throw new Error('lost in fill');
  }
}
