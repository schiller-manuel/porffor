// groups that take part in every match are texts, the others are texts or undefined
import assert from 'node:assert';
const later = process.argv[9] ?? '';
const kinds = (...x) => x.map(y => y === undefined ? '-' : `${typeof y === 'string' ? '' : typeof y + ' '}${y}`).join(' ');

const DATE = /^(\d+)-(\d+)(?:-(\d+))?(x|y)?/;
const parse = s => {
  const m = DATE.exec(s + later);
  return m ? [ +m[1], m[2].length, m[3], m[4], m[4] === undefined, m[0], m[5] ].map(String).join(' ') : 'none';
};
assert.equal([ '2024-05-07x', '2024-5', '1-22-3y', 'no' ].map(parse).join('; '), '2024 2 07 x false 2024-05-07x undefined; 2024 1 undefined undefined true 2024-5 undefined; 1 2 3 y false 1-22-3y undefined; none');

// what takes part when
const of = (s, re) => kinds(...s.concat(later).match(re));
assert.equal([
  of('baaabac', /(?=(a+))a*b\1/), of('ab', /(?!(x))a(b)/), of('zaacbbbcac', /(z)((a+)?(b+)?(c))*/), of('ab', /(?:(a)|b)+/), of('bb', /(?:(a){0}|(b)){1,2}/),
  of('a1b', /(?:(\w)(\d)?)+/), of('a-', /(?<=(\w))-(?<!(\d))/), of('bc', /(?:(a)|(b))(c)/), of('xy', /((x)|y){2}/), of('', /()/), of('ab', /(a)(x)*?(b)/), of('ab', /(a)(?:x(y)|)/)
].join('; '), 'aba a; ab - b; zaacbbbcac z ac a - c; ab -; b - b; a1b b -; - a -; bc - b c; xy y -;  ; ab a - b; a a -');

const not = /(?!(x))a(b)/.exec('ab' + later), before = /(?<=(\w))-(?<!(\d))/.exec('a-' + later);
assert.equal([ not[1] === undefined, not[2] === undefined, before[1] === undefined, before[2] === undefined ].join(), 'true,false,false,true');

// one of several expressions
const some = [ /(a)(b)?/, /(a)/, /(b)|(c)/ ], first = /(a)b(x)?/, second = /(x)?a(b)/;
let found = '', other = '';
for (let k = 0; k < 3; k++) { const m = some[(k + later.length) % 3].exec('xac' + later); found += kinds(m[1], m[2], m[3], m.length) + '; '; }
for (let k = 0; k < 3; k++) { const m = `xac${later}`.match(some[(k + later.length) % 3]); if (m) other += kinds(m[1], m[2], m[3], m.length, new Uint8Array(m)[2]) + '; '; }
assert.equal(found, 'a - - number 3; a - - number 2; - c - number 3; ');
assert.equal(other, 'a - - number 3 number 0; a - - number 2 -; - c - number 3 number 0; ');
found = other = '';
for (let k = 0; k < 4; k++) {
  const s = (k < 2 ? 'xxab' : 'ab') + later, re = k % 2 ? second : first, m = re.exec(s), n = s.match(re);
  found += kinds(...m) + (m[1] === undefined ? ' one' : '') + (m[2] === undefined ? ' two' : '') + '; ';
  other += kinds(...n) + (n[1] === undefined ? ' one' : '') + (n[2] === undefined ? ' two' : '') + '; ';
}
assert.equal(found, 'ab a - two; xab x b; ab a - two; ab - b one; ');
assert.equal(other, found);

// taken apart, handed on, kept and changed
const parts = s => { const m = DATE.exec(s + later); if (!m) return 'none'; const [ all, a, b, c = 'no', d, e ] = m; return kinds(all, a, b, c, d, e); };
assert.equal([ '2024-05-07x', '2024-5', 'no' ].map(parts).join('; '), '2024-05-07x 2024 05 07 x -; 2024-5 2024 5 no - -; none');
// what is only taken to be a text
const taken = [ /(\d+)/, /(.)([^a])/, /$/ ];
const read = (s, k) => { const m = taken[k].exec(s + later); return m === null ? 'none' : [ parseFloat(m[1]), m[1] | 0, m[1]?.codePointAt(0), +m[2], m[1]?.length ].join(); };
assert.equal([ '12', 'x', 'xyz', '' ].map(s => [ 0, 1, 2 ].map(k => read(s, k)).join(' ')).join('; '), '12,12,49,NaN,2 1,1,49,2,1 NaN,0,,NaN,; none none NaN,0,,NaN,; none NaN,0,120,NaN,1 NaN,0,,NaN,; none none NaN,0,,NaN,');
const unread = (list, k) => { let n = 0; for (let j = 0; j < list.length; j++) { const m = taken[k].exec(list[j] + later); if (m === null) continue; m[2].trim(); n++; } return n; };
assert.equal(unread([ 'xy', '12' ], 1), 2);
assert.throws(() => unread([ '12' ], 0), TypeError);

const kept = [];
for (const s of [ 'ab', 'cd' ]) {
  const m = /(.)(.)/.exec(s + later);
  if (m) { kept.push(m); assert.equal(((all, a, b) => a + b + all)(...m), s + s); }
}
kept[0][1] = 'zz';
assert.equal(kept.map(m => m[1] + m[2]).join(), 'zzb,cd');
const changed = (s, f) => { const m = /(a)(b)/.exec(s + later); if (s.length > 2) f(m); return kinds(m[0], m[1], m[2], m[3]); };
for (const [ f, expected ] of [
  [ m => { m[2] = 5; }, 'ab a number 5 -' ], [ m => { m[1] = undefined; }, 'ab - b -' ], [ m => { m.length = 2; }, 'ab a - -' ], [ m => { delete m[1]; }, 'ab - b -' ],
  [ m => { m.shift(); m.push(null); }, 'a b object null -' ], [ m => { m.reverse(); }, 'b a ab -' ], [ m => { m[3] = m; m[3] = 'c'; }, 'ab a b c' ]
]) {
  assert.equal(changed('ab', f), 'ab a b -');
  assert.equal(changed('abc', f), expected);
}
let all = '';
const each = /(\d)([a-z]|(-))?/g, text = 'ab12-cd' + later;
for (let m; m = each.exec(text);) for (let k = 0; k < 5; k++) all += kinds(m[k]) + (k < 4 ? ' ' : `, ${m.index}; `);
assert.equal(all, '1 1 - - -, 2; 2- 2 - - -, 3; ');

// what functions that replace get
assert.equal(text.replace(/([a-z])(\d)?/g, (...x) => `<${kinds(...x.slice(0, 3))}>`), '<a a -><b1 b 1>2-<c c -><d d ->');
assert.equal(text.replace(/([a-z])(\d)?/g, (all, a, b) => a.length + (b === undefined ? 'none' : b)), '1none112-1none1none');
assert.equal(text.replace(/(\d)(\d)/, (all, a, b) => +a + +b), 'ab3-cd');
assert.equal(text.replace(/(?<first>x)|(?<second>\d)/, (all, a, b, at, s, { first, second }) => kinds(a, b, first, second)), 'ab- 1 - 12-cd');
for (let k = 0; k < 4; k++) assert.equal(((k < 2 ? 'x' : '') + text).replace(k % 2 ? second : first, (all, a, b) => `(${kinds(all, a, b)})`), [ 'x(ab a -)12-cd', '(xab x b)12-cd', '(ab a -)12-cd', '(ab - b)12-cd' ][k]);

// and what stands between the parts of a text
assert.equal([ /(\d)/, /(x)|-/, /\W/, /(?:(\d)|-)+/ ].map((_, k) => kinds(...(k === 0 ? text.split(/(\d)/) : k === 1 ? text.split(/(x)|-/) : k === 2 ? text.split(/\W/) : text.split(/(?:(\d)|-)+/)))).join('; '), 'ab 1  2 -cd; ab12 - cd; ab12 cd; ab - cd');
assert.equal(text.split(/(x)|-/).map(x => x === undefined).join(), 'false,true,false');
assert.equal(text.split(/(\d)/).map(x => x === undefined).join(), 'false,false,false,false,false');
console.log('ok');
