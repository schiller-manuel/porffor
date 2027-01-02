// what arithmetic asks objects nothing is known about, in which order, and where it ends when one of them can't be a number
const said = [];
const later = x => process.argv.length > 99 ? null : x;
let asked = '';
const make = [
  n => ({ valueOf() { asked += n + 'v '; return 3; } }),
  n => ({ valueOf() { asked += n + 'v '; return {}; }, toString() { asked += n + 't '; return '4'; } }),
  n => ({ valueOf() { asked += n + 'v '; return null; } }),
  n => ({ valueOf() { asked += n + 'v '; return Symbol('t'); } }),
  n => ({ [Symbol.toPrimitive](hint) { asked += n + hint[0] + ' '; return hint === 'default' ? 'dd' : 9; } }),
  n => ({ [Symbol.toPrimitive]() { asked += n + 'p '; throw new RangeError('r'); } }),
  n => ({ valueOf: 1, toString() { asked += n + 't '; return {}; } }),
  n => 5, n => 'text', n => undefined, n => Symbol('s')
];
const ops = {
  '-': (a, b) => a - b, '*': (a, b) => a * b, '**': (a, b) => a ** b, '%': (a, b) => a % b, '+': (a, b) => a + b, '|': (a, b) => a | b, '>>>': (a, b) => a >>> b,
  '<': (a, b) => a < b, '>=': (a, b) => a >= b, '==': (a, b) => a == b, '- *': (a, b) => (a - 1) * (b - a)
};
const result = f => { asked = ''; let r; try { r = f(); r = typeof r + ' ' + String(r); } catch (e) { r = e.name; } return asked + r; };
// for every operator and left side a number that stands for what all right sides give
const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; return (h >>> 8).toString(36); };
for (const op of Object.keys(ops)) said.push(op + ' ' + make.map(x => hash(make.map(y => result(() => ops[op](later(x('a')), later(y('b'))))).join())).join(' '));
make.forEach((x, i) => {
  const o = later(x('a'));
  said.push(`${i} ` + [ () => -o, () => +o, () => ~o, () => { let y = o; y++; return y; }, () => { let y = o; return y--; }, () => { let y = o; y += 1; y -= 1; return y; }, () => { const l = later([ o ]); l[0]++; return l[0]; }, () => { const l = later({ o }); return l.o--; }].map(result).join(', '));
});

const want = [
  '- 69syg 791da 4mkbb 57w59 5rmjk 3jfd3 2o3a8 8lz3z 8ckvr 8ckvr 30v0f',
  '* 3azos 5ox2t 5ntl4 57w59 3k4zt 3jfd3 2o3a8 8y1qk 8ckvr 8ckvr 30v0f',
  '** 78fg0 8x5zu 8ihlb 57w59 3t7j2 3jfd3 2o3a8 7hbvc 6xjme 6xjme 30v0f',
  '% 29gu4 9c993 8ju3r 57w59 9nk4w 3jfd3 2o3a8 5j6zm 8ckvr 8ckvr 30v0f',
  '+ 3r661 9efcb 1lkj7 1t9x6 9lt3j 3jfd3 2o3a8 9tmbs 78ge5 8ou5f 9pyk3',
  '| 9623x 3cq26 6agiv 57w59 682hl 3jfd3 2o3a8 1u31l 6q3yv 6q3yv 30v0f',
  '>>> 4r064 9ee1 62kzf 57w59 7paek 3jfd3 2o3a8 69zv2 11azd 11azd 30v0f',
  '< 7wdpv 4khjk 8c1cd 9i3bd 2ezop 3jfd3 2o3a8 5u8kb 5drnt 5drnt 9hlr7',
  '>= 5js31 1q2qq 752do 9i3bd 7lnq3 3jfd3 2o3a8 30xa6 hsbb 5drnt 9hlr7',
  '== 2i1ta 6k10a 2i1ta 2i1ta 7nkl0 34he4 34mp9 1bvbv jmnp 9o0h6 8z6fu',
  '- * 63r2j 3481b buah 57w59 70iam 3jfd3 2o3a8 8f3ui 8ckvr 8ckvr 30v0f',
  '0 av number -3, av number 3, av number -4, av number 4, av number 3, av number 3, av number 4, av number 3',
  '1 av at number -4, av at number 4, av at number -5, av at number 5, av at number 4, av at number 40, av at number 5, av at number 4',
  '2 av number 0, av number 0, av number -1, av number 1, av number 0, av number 0, av number 1, av number 0',
  '3 av TypeError, av TypeError, av TypeError, av TypeError, av TypeError, av TypeError, av TypeError, av TypeError',
  '4 an number -9, an number 9, an number -10, an number 10, an number 9, ad number NaN, an number 10, an number 9',
  '5 ap RangeError, ap RangeError, ap RangeError, ap RangeError, ap RangeError, ap RangeError, ap RangeError, ap RangeError',
  '6 at TypeError, at TypeError, at TypeError, at TypeError, at TypeError, at TypeError, at TypeError, at TypeError',
  '7 number -5, number 5, number -6, number 6, number 5, number 5, number 6, number 5',
  '8 number NaN, number NaN, number -1, number NaN, number NaN, number NaN, number NaN, number NaN',
  '9 number NaN, number NaN, number -1, number NaN, number NaN, number NaN, number NaN, number NaN',
  '10 TypeError, TypeError, TypeError, TypeError, TypeError, TypeError, TypeError, TypeError'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
