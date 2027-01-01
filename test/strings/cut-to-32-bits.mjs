// a fuzzer's function that clang got wrong: after all its other work it took back a cut to 32 bits, and a whole boxed
// text was read as a place in memory. it happens when the register the text came from is still in use, so it takes a
// function with many values, and sums of short texts that are put together in place
const words = process.argv.length > 100 ? [ 'q' ] : [ 'one', 'two,three', 'a', '' ], keys = JSON.parse('["q","r"]');
class Two { constructor(p) { this.p = p; this.q = ''; } }

function mixed(n) {
  const out = [], i = n % 3, word = words[n % words.length], key = keys[n % 2];
  let a = '', b = word;
  const o = new Two(`${word}${n}`);
  const g = JSON.parse('{"p":"","r":"z","q":"y"}');
  a += o.q;
  b += b.charAt(i + 1) + '-';
  try {
    g[key] = `<${i % 2 === 1 ? g[key] : g[key]}${-i}>`;
    b += word;
    const before = o.q;
    o.q += i * 7;
    out.push(before, o.q);
    for (let i = 0; i < 5; i++) {
      if (g.p === '') o.p += o.q.split(',').join('');
      b += (o.p.length > 11 ? `<${a}${i}>` : i > 0 ? word : b) + i + o.q.slice(n, 2 + 4);
      if (a.length > 150) a = a.slice(0, 5);
      if (b.length > 150) b = b.slice(0, 5);
      if (o.p.length > 150) o.p = o.p.slice(0, 5);
      if (o.q.length > 150) o.q = o.q.slice(0, 5);
      if (g.p.length > 150) g.p = g.p.slice(0, 5);
      if (g[key].length > 150) g[key] = g[key].slice(0, 5);
    }
    if (g.p.endsWith('a')) throw o.q.length > 7 ? g[key].trim() : a;
    if (b.length > 5) {
      out.push(b);
      b += 'é' + `<${b.split(/[,x]/).join('')}${-i}>`;
    }
    a += a;
  } catch (x) {
    b += typeof x === 'string' ? x : 'error';
    if (n === 0) {
      for (let i = 0; i < 5; i++) {
        out.push(a);
        g.p += (b + a.length + `<${b}${i / 4}>`);
        a += o.q.trim() + n + (String(i) + o.p.length + a);
        if (a.length > 150) a = a.slice(0, 5);
        if (b.length > 150) b = b.slice(0, 5);
        if (o.p.length > 150) o.p = o.p.slice(0, 5);
        if (o.q.length > 150) o.q = o.q.slice(0, 5);
        if (g.p.length > 150) g.p = g.p.slice(0, 5);
        if (g[key].length > 150) g[key] = g[key].slice(0, 5);
      }
      b += a;
      a += a;
      a = word;
    }
    o.q += o.q.replace('a', 'A');
    b = b + (`<${'bc'}${i * 7}>` + a.slice(i, 2 + 4));
  }
  for (let i = n; i > 0; i--) {
    o.q += g.p;
    out.push(a);
    if (o.q !== o.p) continue;
    if (a.length > 150) a = a.slice(0, 5);
    if (b.length > 150) b = b.slice(0, 5);
    if (o.p.length > 150) o.p = o.p.slice(0, 5);
    if (o.q.length > 150) o.q = o.q.slice(0, 5);
    if (g.p.length > 150) g.p = g.p.slice(0, 5);
    if (g[key].length > 150) g[key] = g[key].slice(0, 5);
  }
  g.p += 1e21;
  g[key] += o.p.charAt(i + 1) + b;
  a += g[key];
  out.push(a, b, o.p, o.q, g.p, g[key]);
  return a + out.length;
}

for (let n = 0; n < 6; n++) console.log(JSON.stringify(mixed(n)));
