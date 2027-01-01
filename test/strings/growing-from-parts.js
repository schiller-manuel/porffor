// parts of texts added to texts that grow are copied from where they are. what was taken out before stays as it is
const count = Number(process.argv[30] ?? 9);
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const eq = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`); };
const upTo = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const abc = 'abcdefghijklmnopqrstuvwxyz0123456789'.repeat(count), wide = 'жabcшdefщ ghi'.repeat(count);

// places
{
  class Out { constructor() { this.s = ''; } take(t, a, b) { this.s += t.slice(a, b); } }
  const fields = n => { const o = new Out(); for (let i = 0; i < n; i++) o.take(abc, i, i + 3); return o.s; };
  eq(fields(count), upTo(count, i => abc[i] + abc[i + 1] + abc[i + 2]), 'a field');

  class Hidden { #s = ''; take(t, a, b) { this.#s += t.substring(b, a); } get s() { return this.#s; } }
  const hidden = n => { const o = new Hidden(); for (let i = 0; i < n; i++) o.take(abc, i, i + 2); return o.s; };
  eq(hidden(count), upTo(count, i => abc[i] + abc[i + 1]), 'a private field');

  const captured = n => { let s = ''; const take = (t, a, l) => { s += t.substr(a, l); }; for (let i = 0; i < n; i++) take(abc, -3, i % 4); return s; };
  eq(captured(count), upTo(count, i => '789'.slice(0, i % 4)), 'a captured variable');

  const given = n => { let s = ''; const add = x => { s += x; }; for (let i = 0; i < n; i++) { add(abc.slice(i, i + 2)); add(abc.slice(i, i + 1)); add(','); } return s; };
  eq(given(count), upTo(count, i => abc[i] + abc[i + 1] + abc[i] + ','), 'an argument');

  const literal = n => { const o = { a: '', b: '>' }; for (let i = 0; i < n; i++) { o.a += ` ${i} `.trim(); o.b += ` ${i} `.trimStart(); o.b += ` ${i} `.trimEnd(); } return o.a + o.b; };
  eq(literal(count), upTo(count, i => i) + '>' + upTo(count, i => `${i}  ${i}`), 'trimmed');

  const groups = n => { const o = { s: '' }; for (let i = 0; i < n; i++) { const m = /(\w+)=(\w*)/.exec(`-- key${i}=${i % 2 ? 'v' + i : ''} --`); o.s += m[1]; o.s += m[2]; } return o.s; };
  eq(groups(count), upTo(count, i => 'key' + i + (i % 2 ? 'v' + i : '')), 'groups of a match');

  const unknown = n => { const o = any({ s: '' }); for (let i = 0; i < n; i++) { o.s += abc.slice(i, i + 3); o.s += any(abc).slice(i, i + 1); } return o.s; };
  eq(unknown(count), upTo(count, i => abc[i] + abc[i + 1] + abc[i + 2] + abc[i]), 'unknown objects');

  const several = n => { const o = { s: '' }; for (let i = 0; i < n; i++) o.s += abc.slice(i, i + 2) + ',' + i + abc.slice(i, i + i % 3); return o.s; };
  eq(several(count), upTo(count, i => abc[i] + abc[i + 1] + ',' + i + abc.slice(i, i + i % 3)), 'several');

  const conditions = n => { const o = { s: '' }; for (let i = 0; i < n; i++) o.s += i % 2 ? abc.slice(i, i + 2) : i % 3 ? '-' : wide.slice(0, 1); return o.s; };
  eq(conditions(7), 'жbc-de-fgж', 'one of several');
}

// sizes: nothing, one character, all of it, and where the next block starts
{
  class Two { constructor() { this.s = ''; } first(t, n) { this.s += t.slice(0, n); } then(t, n) { this.s += t.slice(1, n + 1); } }
  const long = (abc + abc).slice(0, 600), broad = upTo(600, i => String.fromCharCode(1000 + i));
  const all = (a, b) => {
    let wrong = 0;
    for (const n of [ 0, 1, 2, 6, 7, 11, 12, 13, 15, 16, 17, 27, 28, 43, 44, 45, 59, 60, 61, 107, 108, 109, 117, 118, 119, 120, 235, 236, 237, 300 ]) {
      for (const m of [ 0, 1, 3, 12, 15, 16, 17, 33, 44, 100, 236, 300 ]) {
        const o = new Two();
        o.first(a, n); const before = o.s;
        o.then(b, m); const between = o.s;
        o.then(b, 1); o.first(a, 2);
        let t = ''; for (let i = 0; i < n; i++) t += a[i];
        if (before !== t) wrong++;
        for (let i = 0; i < m; i++) t += b[i + 1];
        if (between !== t || between.length !== n + m) wrong++;
        if (o.s !== t + b[1] + a[0] + a[1]) wrong++;
      }
    }
    return wrong;
  };
  eq(all(long, long), 0, 'narrow'); eq(all(broad, broad), 0, 'wide'); eq(all(long, broad), 0, 'wide behind narrow'); eq(all(broad, long), 0, 'narrow behind wide');

  const whole = n => { const o = { s: '' }; for (let i = 0; i < n; i++) { const x = 'x' + i; o.s += x.slice(0); const was = o.s; o.s += x.slice(0, 1); o.s += x.slice(5); eq(was + 'x', o.s, 'a whole text'); eq(x, 'x' + i, 'what was added'); } return o.s; };
  eq(whole(count), upTo(count, i => `x${i}x`), 'whole texts');

  const narrowed = n => { const o = { s: '' }; for (let i = 0; i < n; i++) o.s += wide.slice(1, 4); return o.s + (o.s === 'abc'.repeat(n)) + { ['abcabc']: 1 }[o.s.slice(0, 6)]; };
  eq(narrowed(2), 'abcabctrue1', 'narrow characters of wide texts');
}

// parts of the text that grows
{
  class Self { constructor() { this.s = 'ab'; } twice() { this.s += this.s.slice(1); } some(n) { this.s += this.s.slice(-n, -1); } start() { this.s += this.s.slice(0, 2) + this.s.charAt(1); } }
  const self = n => { const o = new Self(); for (let i = 0; i < n; i++) { o.twice(); o.some(3); o.start(); } return o.s; };
  const same = n => { let s = [ 'a', 'b' ]; for (let i = 0; i < n; i++) { s = [ ...s, ...s.slice(1) ]; s = [ ...s, ...s.slice(-3, -1) ]; s = [ ...s, s[0], s[1], s[1] ]; } return s.join(''); };
  eq(self(count), same(count), 'parts of itself');

  // a part taken before is still there when the text has moved on
  class Long { constructor() { this.s = abc.slice(0, 62); } add(x) { this.s += x; } }
  const parts = n => {
    const o = new Long(), made = []; let r = 0;
    for (let i = 0; i < n; i++) {
      const p = o.s.slice(i, i + 20);
      for (let j = 0; j < 40; j++) { o.add('....................' + j); made.push('#'.repeat(50 + j)); }
      r += (p.charCodeAt(0) === abc.charCodeAt(i)) + 10 * p.startsWith(abc[i]) + 100 * (p.length === 20);
      o.add(p);
    }
    return r + ',' + made.length;
  };
  eq(parts(count), count * 111 + ',' + count * 40, 'a part from before');

  let s = '';
  const grow = x => { s += x; };
  const looks = n => {
    let r = 0; const made = [];
    s = abc.slice(0, 62);
    for (let i = 0; i < n; i++) {
      const p = s.slice(i, i + 20), q = s;
      for (let j = 0; j < 40; j++) { grow('....................' + j); made.push('#'.repeat(50 + j)); }
      r += (p.charCodeAt(0) === abc.charCodeAt(i)) + 10 * p.startsWith(abc[i]) + 100 * (q.charCodeAt(2) === 99);
    }
    return r + ',' + made.length;
  };
  eq(looks(count), count * 111 + ',' + count * 40, 'a variable from before');
}

// what is added can add to it as well: the text is the one from before
{
  class Nested { constructor() { this.s = ''; } note(t) { this.s += '!'; return t; } add(t, i) { this.s += this.note(t).slice(i, i + 2); } other(t, i) { this.s += t.slice(i, i + 2) + this.note('.'); } }
  const nested = n => { const o = new Nested(); for (let i = 0; i < n; i++) { o.add(abc, i); o.other(abc, i); } return o.s; };
  eq(nested(3), 'abab.bcbc.cdcd.', 'called before');

  const converted = n => {
    const o = { s: '' }, x = { toString() { o.s += 'never seen'.slice(0, 5); return '/'; } };
    for (let i = 0; i < n; i++) { o.s += abc.slice(i, i + 2) + x; o.s += abc.slice(x.toString().length, 3); }
    return o.s;
  };
  eq(converted(3), 'ab/bcbc/bccd/bc', 'made into texts');

  const thrown = n => {
    const o = { s: '' }; let caught = 0;
    const at = i => { o.s += '#'; if (i % 2) throw i; return i; };
    for (let i = 0; i < n; i++) { try { o.s += abc.slice(at(i), i + 2); } catch { caught++; } o.s += abc.slice(i, i + 1); }
    return caught + o.s;
  };
  eq(thrown(4), '2aba#bcdc#d', 'exceptions');
}

// many short ones, and all of them kept
{
  class Word { constructor() { this.s = ''; } take(t, a, b) { this.s += t.slice(a, b); } }
  const words = n => {
    const all = [];
    for (let i = 0; i < n; i++) { const o = new Word(); o.take(abc, i % 30, i % 30 + 1 + i % 13); if (i % 3) o.take(abc, i % 7, i % 7 + i % 9); if (i % 3 > 1) all.at(-1).take(abc, 0, 1); all.push(o); }
    let wrong = 0;
    for (let i = 0; i < n; i++) {
      const a = abc.slice(i % 30, i % 30 + 1 + i % 13), b = i % 3 ? abc.slice(i % 7, i % 7 + i % 9) : '', c = i + 1 < n && (i + 1) % 3 > 1 ? 'a' : '';
      if (all[i].s !== a + b + c) wrong++;
    }
    return wrong;
  };
  eq(words(count * 5000), 0, 'many short ones');
}

console.log('ok');
