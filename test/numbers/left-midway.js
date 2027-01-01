// fast versions of functions that give up midway: what they did isn't done again, and nothing is left out
const check = (name, got, want) => {
  if (got !== want) throw new Error(name + ': got ' + got + ', want ' + want);
};

let log = '', a = [], b = [], c = [], out = [], spot = { n: 0, last: 0 }, seen = 0;
class Cell { constructor(v) { this.v = v; } }
const bytes = new Uint8Array(12).map((x, i) => i * 7);
const note = x => { log += x + ';'; return x; };
const counted = { get size() { spot.n++; return 2; }, set size(x) { log += 'size ' + x + ';'; } };

const elements = i => { const x = a[i], y = b[i]; out[i] = x + y; const z = a[i + 1], w = b[i + 1]; out[i]++; return (x + y + z + w) | 0; };
const stored = i => { out[i]++; const x = a[i]; out[i] += 2; const y = b[i]; spot.n++; const z = a[i + 1]; spot.last = z; return x + y + z; };
const called = i => { const x = note(a[i]), y = note(b[i]), z = note(a[i + 1] + b[i + 1]); return (x + y + z) | 0; };
const joined = i => { let s = a[i]; if (i & 1) s += b[i]; else { spot.n++; s -= b[i]; } const x = a[i + 1]; if (x > 9) s = (s ^ b[i + 1]) | 0; return s + x + a[i + 2]; };
const either = i => { const x = a[i] > 20 ? b[i] : a[i + 1], y = b[i + 1]; spot.last = x; return (i & 2 ? x + y : y - x) | 0; };
const read = i => { const x = a[i] + counted.size, y = b[i]; counted.size = y; const z = a[i + 1]; return x * y - z; };
const grown = n => { let s = ''; for (let i = 0; i < n; i++) { const x = a[i]; s += x; const y = b[i]; if (y & 1) s += y; } return s; };
const looped = n => { let s = 0; for (let i = 0; i < n; i++) { const x = a[i], y = b[i]; if (x > y) continue; s = (s + x) | 0; if (y > 40) break; s = (s ^ b[i + 1]) | 0; } return s + a[0] + b[n]; };
const nested = n => { let s = 0; for (let i = 0; i < n; i++) { const x = a[i]; for (let k = i; k < n; k++) { const y = b[k]; if (y > 50) break; s = (s + x * y) | 0; } s += a[i + 1]; spot.n++; } return s; };
const counts = n => { let i = 0, s = 0; while (i < n) { s = (s + a[i++]) | 0; s = (s + b[i++]) | 0; } return s + i; };
const watched = i => { seen++; const x = a[i]; seen += 2; const y = b[i], z = a[i + 1]; seen += z & 3; return (x + y + z) | 0; };
const held = i => { seen++; const p = c[i], x = a[p.v], y = a[c[i + 1].v]; seen += 2; const z = a[c[i + 2].v]; return x + y + z; };
const byte = i => { const x = bytes[i], y = a[i], z = bytes[i + 1]; seen++; return x + y + z + bytes[i + 2]; };
const given = (x, y) => { spot.n++; const s = x + y; out[0]++; return (s - a[1] + b[1]) | 0; };

const fill = () => {
  a = []; b = []; c = []; out = [];
  for (let i = 0; i < 12; i++) { a[i] = i * 3; b[i] = i * 5; c[i] = new Cell(i); out[i] = 0; }
  spot.n = 0; spot.last = 0; log = ''; seen = 0;
};
const caught = i => { try { return held(i); } catch (e) { return e.name; } };
const run = i => [ elements(i), stored(i), called(i), joined(i), either(i), read(i), grown(9), looped(9), nested(9), counts(8), watched(i), caught(i), byte(i), given(a[i], b[i]) ];
const all = () => {
  let s = '';
  for (let i = 0; i < 9; i++) s += run(i).map(String).join() + '|' + out.map(String).join() + '|' + spot.n + ',' + String(spot.last) + ',' + String(seen) + '|' + log + '\n';
  return s;
};
const digest = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h; };

fill();
const got = [ digest(all()) ];
const odd = [ 1.5, 2147483647, -2147483648, NaN, 'text', '7', undefined, null, true, { valueOf() { log += 'valueOf;'; return 4; } } ];
for (const x of odd) for (const list of [ 'a', 'b' ]) {
  let h = 0;
  for (let at = 0; at < 12; at++) { fill(); (list === 'a' ? a : b)[at] = x; h = (Math.imul(h, 31) + digest(all())) | 0; }
  got.push(h);
}
for (const x of [ null, undefined, 1.5, 'text' ]) {
  let h = 0;
  for (let at = 0; at < 12; at++) { fill(); c[at] = x ? new Cell(x) : x; h = (Math.imul(h, 31) + digest(all())) | 0; }
  got.push(h);
}
for (const list of [ 'a', 'b' ]) for (let n = 11; n > 6; n -= 2) { fill(); (list === 'a' ? a : b).length = n; got.push(digest(all())); }
const want = [ -180685236, -973516649, 240315940, 895415492, 909004547, -1867137115, -1607584508, -293977753, 815430815, 1496267268, 1097984831, 1661633174,
  -1610442878, -423783944, -1476388775, 1113793614, 1472008303, 1545021702, 398863341, 265044551, 2006524001, -143663788, -143663788, 732163832,
  732163832, -180685236, -351934542, -2127957782, -180685236, 1270823576, -197111008 ];
got.forEach((x, i) => check('run ' + i, x, want[i]));
