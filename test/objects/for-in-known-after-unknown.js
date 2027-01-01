// for...in over objects with a known layout and others in one list: what is known of one says nothing about the next
const check = (got, want, what) => { if (got !== want) throw new Error(`${what}: got ${String(got).slice(0, 80)}, want ${String(want).slice(0, 80)}`); };
class P { constructor(n, m) { this.n = n; this.m = m; } }
const parsed = JSON.parse('[{"a":1,"b":2},{"a":3,"b":4}]');
function pairs(list) {
  let s = '';
  for (const o of list) for (const k in o) s += k + o[k] + ' ';
  return s;
}
// numbers that have the bits of any layout's number where others have theirs
const list = [], want = [];
for (let i = 0; i < 64; i++) {
  list.push(parsed[i & 1]);
  want.push(i & 1 ? 'a3 b4 ' : 'a1 b2 ');
  for (let j = 0; j < 64; j++) {
    const n = (i * 64 + j) * 65536 + j;
    list.push(new P(n, i));
    want.push(`n${n} m${i} `);
  }
}
check(pairs(list), want.join(''), 'after another');
