// arrays whose length is known when they are made, of each kind of element and around the sizes where their blocks change
const cut = String(Date.now()).slice(99);
const num = x => Number(cut + x);
const ok = (x, name) => { if (!x) throw new Error(name); };
const numbers = n => {
  const out = [];
  for (let i = 0; i < n; i++) out.push(num(i) | 0);
  return out;
};
const all = [];
for (let n = 0; n < 72; n++) all.push(numbers(n));

const ints = a => a.map(x => x * 3 | 0);
const halves = a => a.map(x => x / 2);
const objects = a => a.map(x => ({ x }));
const texts = a => a.map(x => cut + 'n' + x);
const mixed = a => a.map(x => x % 3 ? cut + 'n' + x : x % 2 ? x : undefined);
const other = x => x % 3 ? 'n' + x : x % 2 ? x : undefined;

// each is right when it's made, when more is added to it and when it is cut
function sizes() {
  for (let n = 0; n < 72; n++) {
    const from = all[n], a = ints(from), b = halves(from), c = objects(from), d = texts(from), e = mixed(from);
    ok([ a.length, b.length, c.length, d.length, e.length ].every(x => x === n), 'how long ' + n);
    for (let i = 0; i < n; i++) ok(a[i] === i * 3 && b[i] === i / 2 && c[i].x === i && d[i] === 'n' + i && e[i] === other(i), i + ' of ' + n);
    ok(a[n] === undefined && b[n] === undefined && c[n] === undefined && d[n] === undefined && e[n] === undefined, 'behind ' + n);
    const a2 = a.slice(1), b2 = b.slice(1), c2 = c.slice(1), d2 = d.slice(1), e2 = e.slice(1), b3 = b.concat(b2);
    ok(a2.length === (n && n - 1) && b2.length === a2.length && c2.length === a2.length && d2.length === a2.length && e2.length === a2.length && b3.length === n + a2.length, 'a part of ' + n);
    for (let i = 1; i < n; i++) ok(a2[i - 1] === i * 3 && b2[i - 1] === i / 2 && c2[i - 1].x === i && d2[i - 1] === 'n' + i && e2[i - 1] === other(i) && b3[i] === i / 2 && b3[n + i - 1] === i / 2, i + ' of a part of ' + n);
    for (let i = n; i < n + 20; i++) { a.push(i * 3); b.push(i / 2); c.push({ x: i }); d.push(cut + 'n' + i); e.push(other(i)); }
    for (let i = 0; i < n + 20; i++) ok(a[i] === i * 3 && b[i] === i / 2 && c[i].x === i && d[i] === 'n' + i && e[i] === other(i), i + ' of ' + n + ' and 20');
    a.length = b.length = c.length = d.length = e.length = n + 1;
    ok(a[n] === n * 3 && b[n] === n / 2 && c[n].x === n && d[n] === 'n' + n && e[n] === other(n) && e[n + 1] === undefined, 'cut to ' + n);
  }
}
// those that stay while many others come and go
function kept() {
  const stay = [];
  for (let r = 0; r < 60000; r++) {
    const k = r % 613, old = stay[k], from = all[r * 7 % 40];
    if (old !== undefined) {
      const n = old.n;
      ok(old.b.length === n && old.c.length === n && old.d.length === n && old.e.length === n, 'how long it stays');
      for (let i = 0; i < n; i += 3) ok(old.b[i] === i / 2 && old.c[i].x === i && old.d[i] === 'n' + i && old.e[i] === other(i), i + ' of ' + n + ' that stay');
    }
    stay[k] = { n: from.length, b: halves(from), c: objects(from), d: texts(from), e: mixed(from) };
  }
}// made with its first element, which doesn't fit into 32 bits like those that follow
function sum(a) {
  let sum = 0;
  for (let r = 0; r < 3; r++) for (let i = 0; i < a.length; i++) sum += a[i] * (i & 3);
  return sum;
}
function begun() {
  for (let r = 0; r < 200; r++) {
    const n = r % 40, large = Math.floor(num(r) * 2 ** 31), a = [ 1, large, ...ints(all[n]) ], b = [ large, ...ints(all[n]) ];
    let s = large, t = 0;
    for (let i = 0; i < n; i++) { s += i * 3 * (i + 2 & 3); t += i * 3 * (i + 1 & 3); }
    ok(a.length === n + 2 && a[1] === r * 2 ** 31 && sum(a) === s * 3, 'begun with 1 and ' + large);
    ok(b.length === n + 1 && b[0] === r * 2 ** 31 && sum(b) === t * 3, 'begun with ' + large);
  }
}

sizes();
kept();
begun();
console.log('ok');
