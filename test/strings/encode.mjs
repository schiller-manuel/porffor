// two bytes per character from U+0080 on, so up to six characters of output for each
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const n = process.argv.length + 1, u = 'ü'.repeat(n), texts = [ u, 'a' + u, u + '/ß?', '\u0080\u00ff'.repeat(n), 'ü€'.repeat(n), '😀ü'.repeat(n), 'plain', '' ];
const kept = [];
for (const text of texts) for (const f of [ encodeURIComponent, encodeURI, escape ]) {
  const out = f(text);
  // what comes after it in memory
  const next = { a: text.length, b: 'x' + text.length, c: [ n, n + 1 ] };
  kept.push(out, next.b + next.c.join());
}
say(kept.join(' '));
let bad = 0;
for (let i = 0; i < 40; i++) {
  const text = 'ü'.repeat(1000 + i), out = encodeURIComponent(text), after = [ i, 'y' + i ];
  if (out.length !== text.length * 6 || out !== '%C3%BC'.repeat(1000 + i) || after.join() !== i + ',y' + i || decodeURIComponent(out) !== text) bad++;
}
say(bad);

const want = [
  '%C3%BC%C3%BC%C3%BC x33,4 %C3%BC%C3%BC%C3%BC x33,4 %FC%FC%FC x33,4 a%C3%BC%C3%BC%C3%BC x43,4 a%C3%BC%C3%BC%C3%BC x43,4 a%FC%FC%FC x43,4 %C3%BC%C3%BC%C3%BC%2F%C3%9F%3F x63,4 %C3%BC%C3%BC%C3%BC/%C3%9F? x63,4 %FC%FC%FC/%DF%3F x63,4 %C2%80%C3%BF%C2%80%C3%BF%C2%80%C3%BF x63,4 %C2%80%C3%BF%C2%80%C3%BF%C2%80%C3%BF x63,4 %80%FF%80%FF%80%FF x63,4 %C3%BC%E2%82%AC%C3%BC%E2%82%AC%C3%BC%E2%82%AC x63,4 %C3%BC%E2%82%AC%C3%BC%E2%82%AC%C3%BC%E2%82%AC x63,4 %FC%u20AC%FC%u20AC%FC%u20AC x63,4 %F0%9F%98%80%C3%BC%F0%9F%98%80%C3%BC%F0%9F%98%80%C3%BC x93,4 %F0%9F%98%80%C3%BC%F0%9F%98%80%C3%BC%F0%9F%98%80%C3%BC x93,4 %uD83D%uDE00%FC%uD83D%uDE00%FC%uD83D%uDE00%FC x93,4 plain x53,4 plain x53,4 plain x53,4  x03,4  x03,4  x03,4',
  '0'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
