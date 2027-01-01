// loops over the characters of texts, which their fast copies read as codes
const lines = [];
const print = (...values) => {
  lines.push(values.map(x => Object.is(x, -0) ? '-0' : typeof x === 'object' && x !== null && !Array.isArray(x) ? JSON.stringify(x) : String(x)).join(' '));
};

// characters in number loops
const show = (name, x) => print(name + ': ' + JSON.stringify(x));
const texts = [ 'hello world', '', 'a', 'x1y22z333', '  12 + 34*(5-6)', 'éàü', '日本語 text', 'a😀b', 'aaaa', '"quoted\\" text" rest' ];

const count = (s, c) => { let n = 0; for (let i = 0; i < s.length; i++) if (s[i] === c) n++; return n; };
const vowels = s => { let n = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === 'a' || c === 'e' || c === 'i' || c === 'o' || c === 'u') n++; } return n; };
const digits = s => { let n = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c >= '0' && c <= '9') n = n * 10 + +c; } return n; };
const digits2 = s => { let n = 0; for (let i = 0; i < s.length; i++) { const c = s.charAt(i); if (c >= '0' && c <= '9') n = n * 10 + (c - '0'); } return n; };
const pal = s => { for (let i = 0, j = s.length - 1; i < j; i++, j--) if (s[i] !== s[j]) return false; return true; };
const runs = s => { let best = 0, n = 0, last = ''; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === last) n++; else { n = 1; last = c; } if (n > best) best = n; } return best; };
const codes = s => { let h = 7; for (let i = 0; i < s.length; i++) { const c = s[i]; h = (h * 31 + c.charCodeAt(0)) | 0; } return h; };
const points = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.codePointAt(i)) | 0; return h; };
const each = s => { let h = 7, n = 0; for (const c of s) { if (c === ' ') n++; h = (h * 31 + c.charCodeAt(0)) | 0; } return [ h, n ]; };
const each2 = s => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)) | 0; return h; };
const last = s => { let l = null, n = 0; for (let i = 0; i < s.length; i++) { if (s[i] !== ' ') { l = s[i]; n++; } } return [ l, n ]; };
const after = s => { let c, n = 0; for (let i = 0; i < s.length; i++) { c = s[i]; if (c < 'm') n++; } return [ c, n ]; };
const skip = (s, i) => { while (i < s.length && (s[i] === ' ' || s[i] === '\t')) i++; return i; };
const skip2 = (s, i) => { while (s[i] === ' ' || s[i] === 'a') i++; return i; };
const depth = s => { let d = 0, max = 0; for (let i = 0; i < s.length; i++) { const c = s.charAt(i); if (c === '(') { d++; if (d > max) max = d; } else if (c === ')') d--; } return [ d, max ]; };
const pick = s => { let n = 0; for (let i = 0; i + 1 < s.length; i++) { const c = i % 2 === 0 ? s[i] : s[i + 1]; if (c === 'l' || c === 'a') n += i; } return n; };
const loose = s => { let n = 0; for (let i = 0; i < s.length; i++) if (s[i] == '1' || s[i] == ' ') n++; return n; };
const out = s => { let n = 0; for (let i = -1; i <= s.length; i++) { if (s[i] === undefined) n += 100; if (s.charAt(i) === '') n += 1000; if (s[i] === 'a') n++; } return n; };
const strs = s => { let i = 1, n = 0; while (i < s.length && s[i] !== '"') { if (s[i] === '\\') i++; i++; n++; } return [ i, n ]; };
const lt = (a, b) => { let n = 0; for (let i = 0; i < a.length && i < b.length; i++) { if (a[i] < b[i]) n--; else if (a[i] > b[i]) n++; } return n; };
const truthy = s => { let i = 0; while (s[i]) i++; return i; };
const maths = s => { let n = 0; for (let i = 0; i < s.length; i++) if (s[i] >= '0' && s[i] <= '9') n += s[i] * 2 - 1; return n; };
const wide = s => { let n = 0; for (let i = 0; i < s.length; i++) if (s[i] === '本' || s[i] === '語') n += i; return n; };
const swap = s => { let a = 'x', b = 'y', n = 0; for (let i = 0; i < s.length; i++) { b = a; a = s[i]; if (a === b) n++; } return [ a, b, n ]; };
for (const s of texts) {
  show(s, [ count(s, 'l'), count(s, 'a'), count(s, 'zz'), vowels(s), digits(s), digits2(s), pal(s), runs(s), codes(s), points(s), each(s), each2(s), last(s), after(s) ]);
  show(s, [ skip(s, 0), skip2(s, 0), depth(s), pick(s), loose(s), out(s), strs(s), truthy(s), maths(s), wide(s), swap(s) ]);
  for (const t of texts) show('lt', lt(s, t));
}

// lists of them, and grids
const grid = [ '#..#', '.##.', '#..#', '....' ];
const walls = g => { let n = 0; for (let y = 0; y < g.length; y++) for (let x = 0; x < g[y].length; x++) if (g[y][x] === '#') n += y * 10 + x; return n; };
const cells = g => { let n = 0; for (let y = 0; y < g.length; y++) { const row = g[y]; for (let x = 0; x < row.length; x++) { if (row[x] === '#') n++; else if (row[x] === '.') n += 100; } } return n; };
show('walls', [ walls(grid), cells(grid), walls(grid.map(x => x.split(''))), cells(grid.map(x => x.split(''))), walls([ '日#', '##' ]), cells([ '日#', '##' ]) ]);
const lev = (a, b) => {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [ i ]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] : 1 + Math.min(d[i - 1][j], d[i][j - 1], d[i - 1][j - 1]);
  return d[m][n];
};
for (const a of texts) show('lev', texts.map(b => lev(a, b)));
show('lev lists', [ lev([ 'a', 'b', 'c' ], [ 'a', 'c' ]), lev([ 1, 2, 3 ], [ 1, 3 ]), lev('abc', [ 'a', 'c' ]) ]);

// objects that read a text
class Reader {
  constructor(text) { this.text = text; this.at = 0; this.line = 1; }
  spaces() { while (this.at < this.text.length && (this.text[this.at] === ' ' || this.text[this.at] === '\n')) { if (this.text[this.at] === '\n') this.line++; this.at++; } return this.at; }
  number() { let n = 0; while (this.at < this.text.length && this.text[this.at] >= '0' && this.text[this.at] <= '9') { n = n * 10 + (this.text.charCodeAt(this.at) - 48); this.at++; } return n; }
  word() { const from = this.at; while (this.at < this.text.length) { const c = this.text[this.at]; if (!((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c === '_')) break; this.at++; } return this.text.slice(from, this.at); }
}
const r = new Reader('  \n 123 some_Text \n\n 45日x');
show('reader', [ r.spaces(), r.number(), r.spaces(), r.word(), r.spaces(), r.number(), r.word(), r.at, r.line ]);

// guessed wrong: lists and other things with characters
const list = [ 'a', 'b', 'bb', 3, null, undefined, { a: 1 }, 'a' ];
const countAny = (s, c) => { let n = 0; for (let i = 0; i < s.length; i++) { if (s[i] === 'a') n++; if (s[i] === c) n += 100; } return n; };
show('any', [ countAny(list, 'b'), countAny(list, 3), countAny(list, null), countAny('abab', 'b'), countAny({ length: 3, 0: 'a', 2: 'b' }, 'b'), countAny(new String('abc'), 'b'), countAny([ 'a', , 'b' ], undefined) ]);
const upTo = (s, c) => { let n = 0; for (let i = 0; i < s.length; i++) if (s[i] <= c && s[i] >= 'b') n++; return n; };
show('upTo', [ upTo('abcdef', 'd'), upTo('abcdef', 'dd'), upTo('abcdef', ''), upTo([ 'a', 'b', 'bb', 'c' ], 'bz'), upTo('abc', 5), upTo([ 1, 2, 3 ], 5) ]);

{
  // wide literals in number loops
  const count = (a, s) => { let n = 0, m = 0; for (let i = 0; i < a.length; i++) { if (a[i] === '\u2192') n++; if (a[i] === s) m++; } return n + ' ' + m; };
  const has = (a, s) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i].kind === '\u2192x' || a[i].kind === 'ab') n += a[i].v; return n; };
  print(count([ '\u2192', 'a', '\u2192', 'a\u2192'.slice(1), 'ab' ], 'a'), count([ 'a', 'b' ], '\u2192'), count([ 'a\u2192'[1], 'x' ], '\u2192'));
  print(has([ { kind: '\u2192x', v: 1 }, { kind: 'ab', v: 10 }, { kind: '\u2192' + 'x', v: 100 }, { kind: 'a' + String.fromCharCode(98), v: 1000 }, { kind: 'x', v: 5 } ]));
}

const expected = [
  'hello world: [3,0,0,3,0,0,false,2,-1597282211,-1597282211,[-1597282211,1],-1597282211,["d",10],["d",7]]',
  'hello world: [0,0,[0,0],3,1,2200,[11,10],11,0,0,["d","l",1]]',
  'lt: 0',
  'lt: 0',
  'lt: 1',
  'lt: 3',
  'lt: 9',
  'lt: -3',
  'lt: -6',
  'lt: 0',
  'lt: 4',
  'lt: -1',
  ': [0,0,0,0,0,0,true,0,7,7,[7,0],7,[null,0],[null,0]]',
  ': [0,0,[0,0],0,0,2200,[1,0],0,0,0,["x","y",0]]',
  'lt: 0',
  'lt: 0',
  'lt: 0',
  'lt: 0',
  'lt: 0',
  'lt: 0',
  'lt: 0',
  'lt: 0',
  'lt: 0',
  'lt: 0',
  'a: [0,1,0,1,0,0,true,1,314,314,[314,0],314,["a",1],["a",1]]',
  'a: [0,1,[0,0],0,0,2201,[1,0],1,0,0,["a","x",0]]',
  'lt: -1',
  'lt: 0',
  'lt: 0',
  'lt: -1',
  'lt: 1',
  'lt: -1',
  'lt: -1',
  'lt: 0',
  'lt: 0',
  'lt: 1',
  'x1y22z333: [0,0,0,0,122333,122333,false,3,1766644242,1766644242,[1766644242,0],1766644242,["3",9],["3",6]]',
  'x1y22z333: [0,0,[0,0],0,1,2200,[9,8],9,22,0,["3","3",4]]',
  'lt: -3',
  'lt: 0',
  'lt: 1',
  'lt: 0',
  'lt: 5',
  'lt: -3',
  'lt: -4',
  'lt: -2',
  'lt: 0',
  'lt: -1',
  '  12 + 34*(5-6): [0,0,0,0,123456,123456,false,2,-1308866569,-1308866569,[-1308866569,4],-1308866569,[")",11],[")",15]]',
  '  12 + 34*(5-6): [2,2,[0,1],0,5,2200,[15,14],15,36,0,[")","6",1]]',
  'lt: -9',
  'lt: 0',
  'lt: -1',
  'lt: -5',
  'lt: 0',
  'lt: -3',
  'lt: -6',
  'lt: -4',
  'lt: -4',
  'lt: -9',
  'éàü: [0,0,0,0,0,0,false,1,439646,439646,[439646,0],439646,["ü",3],["ü",0]]',
  'éàü: [0,0,[0,0],0,0,2200,[3,2],3,0,0,["ü","à",0]]',
  'lt: 3',
  'lt: 0',
  'lt: 1',
  'lt: 3',
  'lt: 3',
  'lt: 0',
  'lt: -3',
  'lt: -1',
  'lt: 3',
  'lt: 3',
  '日本語 text: [0,0,0,1,0,0,false,1,382081821,382081821,[382081821,1],382081821,["t",7],["t",2]]',
  '日本語 text: [0,0,[0,0],0,1,2200,[8,7],8,0,3,["t","x",0]]',
  'lt: 6',
  'lt: 0',
  'lt: 1',
  'lt: 4',
  'lt: 6',
  'lt: 3',
  'lt: 0',
  'lt: -2',
  'lt: 2',
  'lt: 4',
  'a😀b: [0,1,0,1,0,0,false,1,64314341,134616296,[2017919,0],4285724,["b",4],["b",2]]',
  'a😀b: [0,1,[0,0],0,0,2201,[4,3],4,0,0,["b","\\ude00",0]]',
  'lt: 0',
  'lt: 0',
  'lt: 0',
  'lt: 2',
  'lt: 4',
  'lt: 1',
  'lt: 2',
  'lt: 0',
  'lt: 3',
  'lt: 2',
  'aaaa: [0,4,0,4,0,0,true,4,9450695,9450695,[9450695,0],9450695,["a",4],["a",4]]',
  'aaaa: [0,4,[0,0],3,0,2204,[4,3],4,0,0,["a","a",3]]',
  'lt: -4',
  'lt: 0',
  'lt: 0',
  'lt: 0',
  'lt: 4',
  'lt: -3',
  'lt: -2',
  'lt: -3',
  'lt: 0',
  'lt: -2',
  '"quoted\\" text" rest: [0,0,0,5,0,0,false,1,132828246,132828246,[132828246,2],132828246,["t",18],["t",10]]',
  '"quoted\\" text" rest: [0,0,[0,0],0,2,2200,[14,12],20,0,0,["t","s",0]]',
  'lt: 1',
  'lt: 0',
  'lt: -1',
  'lt: 1',
  'lt: 9',
  'lt: -3',
  'lt: -4',
  'lt: -2',
  'lt: 2',
  'lt: 0',
  'walls: [69,1006,69,1006,22,3]',
  'lev: [0,11,11,11,14,11,10,11,11,17]',
  'lev: [11,0,1,9,15,3,8,4,4,20]',
  'lev: [11,1,0,9,15,3,8,3,3,20]',
  'lev: [11,9,9,0,13,9,9,9,9,20]',
  'lev: [14,15,15,13,0,15,14,15,15,19]',
  'lev: [11,3,3,9,15,0,8,4,4,20]',
  'lev: [10,8,8,9,14,8,0,8,8,15]',
  'lev: [11,4,3,9,15,4,8,0,3,20]',
  'lev: [11,4,3,9,15,4,8,3,0,20]',
  'lev: [17,20,20,20,19,20,15,20,20,0]',
  'lev lists: [1,1,1]',
  'reader: [4,123,8,"some_Text",21,45,"",23,4]',
  'any: [102,102,102,202,101,101,101]',
  'upTo: [3,3,0,2,0,0]',
  '3 1 0 0 1 1',
  '1111'
];
const failed = expected.flatMap((x, i) => lines[i] === x ? [] : [ `${lines[i]}, expected ${x}` ]);
if (failed.length > 0 || lines.length !== expected.length) throw new Error(`${lines.length} of ${expected.length} lines\n${failed.join('\n')}`);
console.log('ok');
