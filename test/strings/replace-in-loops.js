// replace on values that only the fast version of a function takes for texts, with arguments left to the runtime
const values = JSON.parse(process.argv[9] ?? '["abcab", "x-b-y", "", 5]'), made = [];
const tell = t => ({ toString() { made.push(t); return t; } });
const cases = [
  (s, t) => { let n = 0; for (let i = 0; i < 3; i++) n += s.charCodeAt(i); return n + s.replace(tell(t), '<$&>'); },
  (s, t) => { let n = 0; for (let i = 0; i < 3; i++) n += s.charCodeAt(i); return n + s.replaceAll(tell(t), '<$&>'); },
  (s, t) => { let n = 0; for (let i = 0; i < 3; i++) n += s.charCodeAt(i); return n + s.replace({ toString() { return t; } }, '$&$&'); },
  (s, t) => { let n = 0; for (let i = 0; i < 3; i++) n += s.charCodeAt(i); return n + s.replace({ toString() { return t; } }, x => x + '!'); },
  (s, t) => { let n = 0; for (let i = 0; i < 3; i++) n += s.charCodeAt(i); return n + s.replace(n % 2 ? /b/g : { toString() { return t; } }, '[$&]'); },
  (s, t) => { let n = 0; for (let i = 0; i < 3; i++) n += s.charCodeAt(i); return n + s.replace(/[ab]/y, '<$&>') + s.replaceAll(/[ab]/gy, '.'); }
];
const got = [];
for (const f of cases) for (const x of values) {
  let r;
  try { r = f(x, 'b'); } catch (e) { r = e.name; }
  got.push(r);
}
const expected = [
  '294a<b>cab', '263x-<b>-y', 'NaN', 'TypeError', '294a<b>ca<b>', '263x-<b>-y', 'NaN', 'TypeError', '294abbcab', '263x-bb-y', 'NaN', 'TypeError',
  '294ab!cab', '263x-b!-y', 'NaN', 'TypeError', '294a[b]cab', '263x-[b]-y', 'NaN', 'TypeError', '294<a>bcab..cab', '263x-b-yx-b-y', 'NaN', 'TypeError'
];
for (let i = 0; i < expected.length; i++) if (got[i] !== expected[i]) throw new Error(`case ${i >> 2}, ${JSON.stringify(values[i & 3])}: ${got[i]}, not ${expected[i]}`);
if (made.join('') !== 'bbbbbb') throw new Error(made.join());
console.log('ok');
