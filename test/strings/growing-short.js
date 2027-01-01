// short texts that grow get larger blocks step by step. what they were before, and what was added, stays as it is
const count = Number(process.argv[30] ?? 9);
const eq = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`); };
const upTo = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const same = (a, b, what) => { eq(a.length, b.length, what); for (let i = 0; i < a.length; i++) eq(a[i], b[i], what); };

// every length, and all of them kept
{
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  const steps = n => { const o = { s: '' }, all = []; for (let i = 0; i < n; i++) { o.s += letters[i % 26]; all.push(o.s); } return all; };
  const want = n => { const all = [], a = []; for (let i = 0; i < n; i++) { a.push(letters[i % 26]); all.push(a.join('')); } return all; };
  same(steps(count * 40), want(count * 40), 'letters');

  const unread = n => { const o = { s: '' }; for (let i = 0; i < n; i++) o.s += letters[i % 26]; return o.s; };
  for (let i = 0; i < count * 40; i++) eq(unread(i), want(i).at(-1) ?? '', 'letters nobody looked at');

  const wide = (n, at) => { const o = { s: '' }; for (let i = 0; i < n; i++) o.s += i === at ? 'ж' : letters[i % 26]; return o.s; };
  const widened = (n, at) => upTo(n, i => i === at ? 'ж' : letters[i % 26]);
  for (const n of [ 1, 2, 7, 13, 14, 30, 60, 125, 245, 300 ]) for (const at of [ 0, 1, 6, 12, 13, 29, 59, 124, 244 ]) eq(wide(n, at), widened(n, at), 'one that is wide');
}

// constants, numbers and several things at once
{
  const words = n => { const o = { s: '' }, all = []; for (let i = 0; i < n; i++) { o.s += 'word'; all.push(o.s); o.s += ', '; } return all; };
  same(words(count * 8), Array.from({ length: count * 8 }, (_, i) => 'word, '.repeat(i) + 'word'), 'constants');

  const first = n => { const a = { s: '' }, b = { s: '' }, c = { s: 'constant' }; for (let i = 0; i < n; i++) { a.s += 'constant'; b.s += 'constant'; b.s += '!'; c.s += i; } return [ a.s, b.s, c.s, 'constant' ].join(); };
  eq(first(2), 'constantconstant,constant!constant!,constant01,constant', 'the same constant');

  const numbers = n => { const o = { s: '' }, p = { s: '' }, q = { s: '' }; for (let i = 0; i < n; i++) { o.s += i; p.s += -i * 1.5; q.s += i + ';'; } return [ o.s, p.s, q.s ].join(' '); };
  eq(numbers(4), '0123 0-1.5-3-4.5 0;1;2;3;', 'numbers');
  eq(numbers(count * 30).length, 2 + upTo(count * 30, i => i + String(i * -1.5) + i + ';').length, 'many numbers');

  const long = n => { const o = { s: '' }; for (let i = 0; i < n; i++) o.s += 'a constant that is longer than the blocks a short text is put into, so that it takes another way: ' + i + '.'; return o.s; };
  eq(long(count), upTo(count, i => 'a constant that is longer than the blocks a short text is put into, so that it takes another way: ' + i + '.'), 'long constants');

  const several = (a, b, n) => { const o = { s: '' }, all = []; for (let i = 0; i < n; i++) { o.s += a + b; all.push(o.s); o.s += a + i + b; } return all; };
  const made = (a, b, n) => { const all = [], l = []; for (let i = 0; i < n; i++) { l.push(a, b); all.push(l.join('')); l.push(a, i, b); } return all; };
  for (const a of [ '', 'x', 'twelve chars', '0123456789'.repeat(12), 'ж', 'ш'.repeat(70) ]) for (const b of [ '', '-', 'sixteen letters.', '9876543210'.repeat(20), 'щ!' ]) same(several(a, b, count), made(a, b, count), 'several');

  const nothing = n => { const o = { s: '' }; let e = ''; for (let i = 0; i < n; i++) { o.s += e; o.s += e + e; e = e.trim(); } return o.s === '' && o.s.length === 0; };
  eq(nothing(count), true, 'nothing');
}

// a text that is added to while something for it is worked out
{
  const itself = n => { const o = { s: 'a' }; for (let i = 0; i < n; i++) o.s += (o.s += 'x'); return o.s; };
  eq(itself(3), 'aaxaaxxaaxaaxxx', 'adding itself');
  const before = n => { const o = { s: 'a' }; for (let i = 0; i < n; i++) o.s += (o.s += 'x', '-'); return o.s; };
  eq(before(count), 'a' + '-'.repeat(count), 'twice the same place');
  const length = n => { const o = { s: 'a' }; for (let i = 0; i < n; i++) o.s += (o.s += 'x').length; return o.s; };
  eq(length(count), 'a' + upTo(count, i => i + 2), 'its length');
  const deep = n => { const o = { s: 'a' }; for (let i = 0; i < n; i++) o.s += (o.s += i, o.s += '/', i); return o.s; };
  eq(deep(count), 'a' + upTo(count, i => i), 'three times');
  const other = n => { const o = { s: 'a' }; for (let i = 0; i < n; i++) o.s += (o.s = 'b', '-'); return o.s; };
  eq(other(count), 'a' + '-'.repeat(count), 'another text in its place');
  const captured = n => { let s = ''; const add = x => { s += (s += x, '-'); }; for (let i = 0; i < n; i++) add('y'); return s; };
  eq(captured(count), '-'.repeat(count), 'a captured variable');
  class Hidden { #s = 'h'; add(x) { this.#s += (this.#s += x, '-'); } get s() { return this.#s; } }
  const hidden = n => { const o = new Hidden(); for (let i = 0; i < n; i++) o.add('y'); return o.s; };
  eq(hidden(count), 'h' + '-'.repeat(count), 'a private field');
}

// so many of them that the free blocks run out again and again
{
  const many = n => { const all = []; for (let i = 0; i < n; i++) { const o = { s: '' }; for (let j = 0; j < i % 50; j++) o.s += j % 10; o.s += '|'; if (i % 3) o.s += i; all.push(o); } return all; };
  const all = many(count * 2000);
  for (let i = 0; i < all.length; i++) eq(all[i].s, '01234567890123456789012345678901234567890123456789'.slice(0, i % 50) + '|' + (i % 3 ? i : ''), 'many');
}

console.log('ok');
