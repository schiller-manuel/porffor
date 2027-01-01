// what matchAll finds, looked for one by one in the loop that goes over it
const later = process.argv[9] ?? '', zero = process.argv.length > 90 ? 1 : 0;
const all = (got, want, what) => {
  got = JSON.stringify(got), want = JSON.stringify(want);
  if (got !== want) throw new Error(`${what}: ${got} instead of ${want}`);
};
const thrown = f => { try { f(); } catch (e) { return e.constructor.name; } return 'nothing'; };

// only looked at
function sum(s) {
  let n = 0;
  for (const m of s.matchAll(/(\w+)=(\d*)/g)) n += m[1].length * 100 + Number(m[2]) + m.index;
  return n;
}
all([ 'a=1&bc=22', 'x=', '', '= =', '\u20ac a=1 \u20ac b=2' ].map(s => sum(s + later)), [ 327, 100, 0, 0, 213 ], 'looked at');

function pairs(s) {
  let out = '';
  for (const [ , key, value = 'none' ] of s.matchAll(/(\w+)(?:=(\w+))?/g)) out += key + ':' + value + ';';
  return out;
}
all([ 'a=1&b&c=2', '', '&' ].map(s => pairs(s + later)), [ 'a:1;b:none;c:2;', '', '' ], 'array pattern');

function named(s) {
  let out = '';
  for (const { index, groups: { key, value } } of s.matchAll(/(?<key>\w)(?<value>\d)?/g)) out += index + key + value + ' ';
  return out;
}
all(named('a1b c2' + later), '0a1 2bundefined 4c2 ', 'groups with names');

function count(s) {
  let n = 0;
  for (const m of s.matchAll(/o/g)) n++;
  return n;
}
all([ count('foo boo' + later), count('' + later) ], [ 4, 0 ], 'counted');

// nothing but the empty text is found
function empty(s, re) {
  const at = [];
  for (const m of s.matchAll(re)) at.push(m.index);
  return at;
}
all(empty('a\u{1f4a9}b' + later, /(?:)/g), [ 0, 1, 2, 3, 4 ], 'empty');
function emptyPairs(s) {
  const at = [];
  for (const m of s.matchAll(/x*/gu)) at.push(m.index, m[0]);
  return at;
}
all(emptyPairs('a\u{1f4a9}xb' + later), [ 0, '', 1, '', 3, 'x', 4, '', 5, '' ], 'empty with u');
function behind(s) {
  const at = [];
  for (const m of s.matchAll(/(?<=(\w))-|$/g)) at.push(m.index, m[1] ?? null);
  return at;
}
all(behind('a-b--c' + later), [ 1, 'a', 3, 'b', 6, null ], 'what is before counts');

// kept as arrays
function kept(s) {
  const list = [];
  for (const m of s.matchAll(/(\w)(\d)?/g)) list.push(m);
  return list;
}
const list = kept('a1b' + later);
all(list, [ [ 'a1', 'a', '1' ], [ 'b', 'b', undefined ] ], 'kept');
all(list.map(m => [ m.index, m.input, m.length, String(m.groups) ]), [ [ 0, 'a1b', 3, 'undefined' ], [ 2, 'a1b', 3, 'undefined' ] ], 'what else they have');
all([ ...('a1b' + later).matchAll(/\w/g) ].map(m => m[0]), [ 'a', '1', 'b' ], 'spread');
all([ 'x', ...('a1b' + later).matchAll(/(?<n>\d)/g), 'y' ].length, 3, 'spread between others');
all(Array.from(('a1b' + later).matchAll(/[a-z]/g)).map(m => m.index), [ 0, 2 ], 'Array.from');
all(Array.from(('a1b' + later).matchAll(/[a-z]/g), m => m.index), [ 0, 2 ], 'Array.from with a function');
all(((...m) => m.length)(...('a1b' + later).matchAll(/./g)), 3, 'arguments');
{
  const order = [], say = x => { order.push(x); return x; };
  for (const m of say('abc' + later).matchAll(say(/./g), say(2), say('x'))) order.push(m.index);
  all(order, [ 'abc', {}, 2, 'x', 0, 1, 2 ], 'more arguments');
}
{
  const s = 'a1b2c3' + later, [ , second, ...others ] = s.matchAll(/(\w)(\d)/g);
  all([ second[1], second[2], others[0][2], [ ...s.matchAll(/(\w)(\d)/g) ].map(m => m[1]), Array.from(s.matchAll(/(\w)(\d)/g)).map(m => m[2]) ],
    [ 'b', '2', '3', [ 'a', 'b', 'c' ], [ '1', '2', '3' ] ], 'groups of those');
}
{
  const [ first, second = 'none', third = 'none' ] = ('ab' + later).matchAll(/./g);
  all([ first[0], second[0], third ], [ 'a', 'b', 'none' ], 'pattern');
  const [ one, ...rest ] = ('abc' + later).matchAll(/./g);
  all([ one.index, rest.length, rest[1].index ], [ 0, 2, 2 ], 'pattern with a rest');
  const [ , [ , letter ] ] = ('a1b2' + later).matchAll(/([a-z])\d/g);
  all(letter, 'b', 'pattern in a pattern');
}
for (const m of ('ab' + later).matchAll(/(.)/g)) {
  m[1] = m[1] + '!'; m.push(m.index); m.index = 9;
  all([ m.join(), m.length, m.index ], m[0] === 'a' ? [ 'a,a!,0', 3, 9 ] : [ 'b,b!,1', 3, 9 ], 'changed');
}

// where it starts, and that the expression stays as it is
const sticks = /o(.)/g;
function from(s, at) {
  sticks.lastIndex = at;
  let out = '';
  for (const m of s.matchAll(sticks)) { out += m[1] + sticks.lastIndex; sticks.lastIndex = 1; }
  return out + ' ' + sticks.lastIndex;
}
all([ from('fo1 bo2' + later, 0), from('fo1 bo2' + later, 3), from('fo1 bo2' + later, 99) ], [ '1021 1', '23 1', ' 99' ], 'started later');
function fromFixed(s) {
  const re = /./g;
  re.lastIndex = 2;
  let out = '';
  for (const m of s.matchAll(re)) out += m[0];
  return out + re.lastIndex;
}
all(fromFixed('abcd' + later), 'cd2', 'always from the same');
for (const [ at, want ] of [ [ -3, 'abc' ], [ 1.9, 'bc' ], [ NaN, 'abc' ], [ Infinity, '' ], [ '1', 'bc' ], [ null, 'abc' ], [ { valueOf: () => 2 }, 'c' ] ]) {
  const re = /./g;
  re.lastIndex = at;
  let out = '';
  for (const m of ('abc' + later).matchAll(re)) out += m[0];
  all(out, want, 'from ' + String(at));
}
{
  const two = /a/g, three = /b/g;
  two.lastIndex = 1;
  let out = '';
  for (const re of [ two, three, two ]) for (const m of ('abab' + later).matchAll(re)) out += m[0] + m.index;
  all(out, 'a2b1b3a2', 'expressions that start in other places');
}
function inPair(s, at) {
  const re = /./gu;
  re.lastIndex = at;
  const list = [];
  for (const m of s.matchAll(re)) list.push(m.index);
  return list;
}
all([ inPair('\u{1f4a9}a' + later, 1), inPair('\u{1f4a9}a' + later, 2) ], [ [ 0, 2 ], [ 2 ] ], 'in the middle of a pair');
function sticky(s, at) {
  const re = /a/gy;
  re.lastIndex = at;
  return [ ...s.matchAll(re) ].map(m => m.index);
}
all([ sticky('aaba' + later, 0), sticky('aaba' + later, 2), sticky('aaba' + later, 3) ], [ [ 0, 1 ], [], [ 3 ] ], 'with y');
function stickyPairs(s) {
  let out = '';
  for (const m of s.matchAll(/a*/gy)) out += m.index;
  for (const m of s.matchAll(/a*/guy)) out += '-' + m.index;
  return out;
}
all(stickyPairs('\u{1f4a9}ab' + later), '01234-0-2-3-4', 'empty with y');

// left early
function firstLong(s) {
  for (const m of s.matchAll(/\w+/g)) if (m[0].length > 2) return m[0];
  return null;
}
all([ firstLong('a bc def ghi' + later), firstLong('a' + later) ], [ 'def', null ], 'returned');
function skipping(s) {
  let out = '';
  outer: for (const a of s.matchAll(/\[(.*?)\]/g)) {
    for (const b of a[1].matchAll(/\w/g)) {
      if (b[0] === 'x') continue outer;
      if (b[0] === 'z') break outer;
      out += b[0];
    }
    out += '|';
  }
  return out;
}
all(skipping('[ab][cxd][e][fzg][h]' + later), 'ab|ce|f', 'loops in each other');

// other things look for something in the same text and with the same expression
const word = /(\w)(\w*)/g;
function others(s) {
  let out = '';
  for (const m of s.matchAll(word)) {
    word.lastIndex = 0;
    const n = word.exec(s), k = /b(.)/.exec(m[0]);
    word.lastIndex = 1;
    out += m[1] + n[2] + (k ? k[1] : '') + [ ...m[0].matchAll(word) ].length;
    s = 'changed';
  }
  return out;
}
all(others('abc bd' + later), 'abcc1bhangedd1', 'more expressions');

// gone over later than right after the call, and more than once
function parts(s) {
  const found = s.matchAll(/\w+/g);
  let out = '';
  for (let i = 0; i < 5; i++) {
    for (const [ x ] of found) { out += x; if (x.length > 1) break; }
    out += '|';
  }
  return out;
}
all([ parts('a bc d ef gh' + later), parts('' + later) ], [ 'abc|def|gh|||', '|||||' ], 'goes on');
function byTwo(s) {
  const found = s.matchAll(/./g);
  let out = '';
  for (let i = 0; i < 3; i++) { const [ a, b ] = found; out += (a?.[0] ?? '-') + (b?.index ?? '-'); }
  return out;
}
all(byTwo('abc' + later), 'a1c---', 'patterns take them');
function before(s) {
  const re = /./g, start = /(.)/g;
  start.lastIndex = 1;
  const found = s.matchAll(start), unused = s.length > 100 ? null : s.matchAll(re);
  start.lastIndex = 0;
  s += 'more';
  let out = '';
  for (const m of found) out += m[1] + m.input.length;
  return out + s.length + typeof unused;
}
all(before('abc' + later), 'b3c37object', 'text and place are those of the call');
function maybe(s, k) {
  const found = s.matchAll(/\w/g);
  if (k) { const n = [ k, ...found ].length; return n * 10 + [ ...s ].length; }
  return Array.from(s).length;
}
all([ maybe('a-b' + later, 1), maybe('a-b' + later, 0) ], [ 33, 3 ], 'only on one way');
all((s => { const found = s.matchAll(/\w/g), n = s.indexOf('b'), l = Array.from(found); return l.length * 10 + n; })('a-b' + later), 22, 'Array.from later');
{
  // reads behind the end of the list, where the function goes on in its general version
  const four = [ 1, 2, 3, Number('4' + later) ];
  const once = (s, k) => {
    let n = 0;
    for (let i = 0; i < k; i++) {
      const found = s.matchAll(/\d+/g), x = four[i];
      for (const m of found) n += +m[0];
      n += x === undefined ? 0.5 : x;
    }
    return n;
  };
  const again = (s, k) => {
    const found = s.matchAll(/\d/g);
    let n = '';
    for (let i = 0; i < k; i++) {
      const x = four[i];
      for (const m of found) { n += m[0]; if (m.index % 2) break; }
      n += x === undefined ? '?' : '.';
    }
    return n;
  };
  all([ once('1,20' + later, 4), once('1,20' + later, 6), again('1234567890' + later, 3), again('1234567890' + later, 6) ], [ 94, 137, '12.34.56.', '12.34.56.78.90??' ], 'the function goes on in its general version');
  const only = (s, k) => { let out = ''; for (const m of s.matchAll(/(\w)(\d)/g)) { const x = four[k++]; out += x === undefined ? m[1] + m[2] : x; } return out; };
  const second = (s, k) => { const x = four[k], m = x === undefined ? s.match(/(.)(.)/) : null, [ , found ] = m; return found + k; };
  all([ only('a1b2c3' + later, 2), second('ab' + later, 9), thrown(() => second('ab' + later, 1)) ], [ '34c3', 'a9', 'TypeError' ], 'asked for only there');
  const between = (s, k) => { const [ , a = four[k], b, c = four[k + 1] ] = (k > 5 ? /(x)?(.)(y)?/ : /(x)?.(.)(y)?/).exec(s); return [ a, b, c, k ].join(); };
  const inLoop = (s, k) => { let out = ''; for (const [ , a = four[k++], b ] of s.matchAll(/(x)?(\w)/g)) out += a + b; return out + k; };
  all([ between('ab' + later, 1), between('ab' + later, 3), between('ab' + later, 7), between('xaby' + later, 7) ], [ '2,b,3,1', '4,b,,3', ',a,,7', 'x,a,,7' ], 'left in a pattern');
  all([ inLoop('abxc' + later, 1), inLoop('abxc' + later, 3) ], [ '2a3bxc3', '4aundefinedbxc5' ], 'left in the pattern of a loop');
}
function caught(s) {
  const found = s.matchAll(/\w+/g);
  let out = '';
  for (let i = 0; i < 5; i++) {
    try {
      for (const m of found) { out += m[0]; if (m[0].length < 2) throw m.index; }
      out += '.';
    } catch (e) { out += e; }
  }
  return out;
}
all(caught('ab c de f gh' + later), 'abc3def8gh...', 'goes on after a catch');
// the same in the general version, entered behind the call
function caughtLate(s, k) {
  const found = s.matchAll(/\w+/g), numbers = [ 1, 2, 3, Number('4' + later) ];
  let out = '', n = 0;
  for (let i = 0; i < 5; i++) {
    try {
      n += numbers[k];
      for (const m of found) { out += m[0]; if (m[0].length < 2) throw m.index; }
      out += '.';
    } catch (e) { out += e; }
  }
  return out + n;
}
all([ 1, 9 ].map(k => caughtLate('ab c de f gh' + later, k)), [ 'abc3def8gh...10', 'abc3def8gh...NaN' ], 'goes on after a catch, left before');
function takenLate(s, k) {
  const found = s.matchAll(/\w+/g), numbers = [ 1, 2, 3, Number('4' + later) ];
  let out = '', n = 0;
  for (let i = 0; i < 3; i++) {
    try {
      n += numbers[k + i];
      const [ m ] = found;
      out += m[0];
      if (i < 2) throw m.index;
    } catch (e) { out += e; }
  }
  return out + n;
}
all([ 1, 3, 9 ].map(k => takenLate('ab c de' + later, k)), [ 'ab0c3de9', 'ab0c3deNaN', 'ab0c3deNaN' ], 'a pattern goes on after a catch');
function* apart(s) {
  const found = s.matchAll(/\w+/g);
  yield 'start';
  for (let i = 0; i < 3; i++) { for (const m of found) { yield m[0]; if (m[0].length > 1) break; } yield i; }
}
all([ ...apart('a bc d' + later) ], [ 'start', 'a', 'bc', 0, 'd', 1, 2 ], 'after a yield');
async function awaited(s) {
  const found = s.matchAll(/\w+/g);
  let out = '';
  for (let i = 0; i < 3; i++) { await i; for (const [ x ] of found) { out += x; await null; if (x.length > 1) break; } out += i; }
  return out;
}
const inTime = awaited('a bc d' + later);
{
  let found, out = '';
  for (const m of found = ('abc' + later).matchAll(/./g)) { out += m[0]; if (m.index) break; }
  all(out + found.next().value[0], 'abc', 'asked for more');
}

// one of several
function choice(s, k) {
  let out = '';
  for (const m of s.matchAll(k ? /a(.)/g : /b/g)) out += m[0] + m.length + (m[1] ?? '-');
  return out;
}
all([ choice('abab' + later, true), choice('abab' + later, false) ], [ 'ab2bab2b', 'b1-b1-' ], 'chosen');
function several(s) {
  let out = '';
  for (const re of [ /(?<a>x)/g, /(y)(?<b>z)/g, /w/g ]) for (const m of s.matchAll(re)) out += m[0] + (m.groups?.a ?? m.groups?.b ?? 0) + m.length;
  return out;
}
all(several('xyzw' + later), 'xx2yzz3w01', 'in a list');

// numbers that become too large on the way
function grows(s) {
  let n = 1, out = '';
  for (const m of s.matchAll(/(\w)(\d*)/g)) { n *= 100000 + m[2].length; out += m[1]; if (n > 1e30) out += m.index; }
  return out + n;
}
all(grows('a1b2c3d4e5f6g7h8' + later), 'abcdef10g12h141.000080002800056e+40', 'larger numbers');
function sums(s, k) {
  let n = k, last = '';
  for (const [ all, a, b ] of s.matchAll(/(\d+),(\d+)/g)) { n = (n + Number(a) * Number(b)) * 3; last = b + all.length; }
  return n + last;
}
all([ sums('1,2;3,4' + later, 1), sums('99999,99999;5,6' + later, 2 ** 30), sums('' + later, 0) ], [ '6343', '9966187651563', '0' ], 'sums');

// in functions that stop on the way: what they still need isn't on the stack, where deep() writes meanwhile
const deep = n => n > 0 ? deep(n - 1) + n % 7 : later.length;
function* words(s) { for (const m of s.matchAll(/(\w)\w*/g)) yield m[0]; }
function* afterwards(s) { const found = s.matchAll(/\w+/g); yield s.length; for (const m of found) yield m.index; }
function* counted(s) { const found = s.matchAll(/\w/g); yield s.length; let n = 0; for (const m of found) n += m.index; yield n; }
function* places(s) { for (const m of s.matchAll(/\w+/g)) yield m.index; }
let seen = '';
for (const w of words('ab c def' + later)) seen += w + deep(50) + ',';
for (const n of afterwards('ab c def' + later)) seen += n + deep(50) + ';';
for (const n of counted('ab c' + later)) seen += n + deep(50) + ':';
for (const n of places('ab c' + later)) seen += n + deep(50) + '!';
all([ seen, [ ...words('x y' + later) ], words('q r' + later).next().value ], [ 'ab148,c148,def148,156;148;151;153;152:152:148!151!', [ 'x', 'y' ], 'q' ], 'generator');
function* letters(s) { for (const m of s.matchAll(/\w+/g)) { yield m.index; for (const c of m[0].matchAll(/[aeiou]/g)) yield c[0]; yield* words(m[0]); } }
all([ ...letters('one two' + later) ], [ 0, 'o', 'e', 'one', 4, 'o', 'two' ], 'generators in each other');
const by = letters('ab' + later);
all([ by.next().value, by.next().value, by.return(7), by.next() ], [ 0, 'a', { value: 7, done: true }, { done: true } ], 'ended early');
async function waits(s) {
  let out = '';
  for (const m of s.matchAll(/(?<c>\w)\w*/g)) { out += await m.groups.c; await null; out += m[0].length; }
  for await (const m of s.matchAll(/\w+/g)) out += m[0];
  return out;
}
waits('ab c def' + later).then(async x => {
  all([ x, await inTime ], [ 'a2c1d3abcdef', 'abc0d12' ], 'async');
  console.log('ok');
});
const wrapped = s => [ ...(function* () { yield* s.matchAll(/./g); })() ].map(m => m[0]).join('-');
all(wrapped('abc' + later), 'a-b-c', 'yield*');

// thrown on the way
function throwing(s) {
  let out = '';
  for (const m of s.matchAll(/(\w)(\d)/g)) {
    try {
      if (m[2] === '2') throw m[1];
      out += m[1];
    } catch (e) { out += '<' + e + m.index + m[2] + '>'; }
  }
  return out;
}
all(throwing('a1b2c3d2' + later), 'a<b22>c<d62>', 'caught in the loop');

// taken apart in another way than by number
{
  const m = /(.)(.)/.exec('ab' + later);
  const [ all_, ...rest ] = m;
  m[Symbol.iterator] = function* () { yield 'own'; };
  const [ first, second = 'none' ] = m;
  all([ all_, rest, first, second ], [ 'ab', [ 'a', 'b' ], 'own', 'none' ], 'an iterator of its own');
}
all(thrown(() => { const [ x ] = /b/.exec('a' + later); return x; }), 'TypeError', 'pattern without a match');
{
  const [ whole, one, two, three = 'three' ] = /(.)(b)?/.exec('a' + later) ?? [];
  const [ none = 'none' ] = /(.)(b)?/.exec(later) ?? [];
  all([ whole, one, String(two), three, none ], [ 'a', 'a', 'undefined', 'three', 'none' ], 'pattern with defaults');
}

{
  const rest = s => { const [ first, ...others ] = /(.)(.)/.exec(s); return first + others; };
  const each = s => { let out = ''; for (const x of /(.)(.)/.exec(s)) out += x + ';'; return out; };
  const spread = s => [ ...s.match(/(.)(.)/) ].length + Math.max(.../(.)(.)/.exec(s)), copied = s => Object.keys({ ...s.match(/(.)(.)/) }).join();
  const inLoop = s => { let out = ''; for (const m of s.matchAll(/(.)(.)/g)) { const [ x, ...y ] = m; out += x + y; } return out; };
  const inList = s => { let out = ''; for (const m of [ /(.)(.)/.exec(s), s.match(/.$/) ]) out += m[0] + m.index; return out; };
  all([ rest('12' + later), each('12' + later), spread('12' + later), copied('12' + later), inLoop('1234' + later), inList('12' + later) ],
    [ '121,2', '12;1;2;', 15, '0,1,2,index,input,groups', '121,2343,4', '12021' ], 'all of them');
  all(thrown(() => { const [ x ] = /(?<n>.)/.exec('a' + later).groups; return x; }), 'TypeError', 'groups have no iterator');
}

// by hand
{
  const it = ('ab' + later).matchAll(/./g);
  const got = [];
  for (let r = it.next(); !r.done; r = it.next()) got.push(r.value[0]);
  all([ got, it.next().done, typeof it[Symbol.iterator], Object.prototype.toString.call(it) ], [ [ 'a', 'b' ], true, 'function', '[object RegExp String Iterator]' ], 'the iterator');
  const twice = ('ab' + later).matchAll(/./g);
  all([ [ ...twice ].length, [ ...twice ].length ], [ 2, 0 ], 'gone over twice');
}

// what isn't allowed, or something else
all(thrown(() => { for (const m of ('a' + later).matchAll(/a/)) all(m, 0, 'without g'); }), 'TypeError', 'without g');
all(thrown(() => { for (const m of ('a' + later).matchAll(zero ? /a/g : /b/)) all(m, 0, 'without g'); }), 'TypeError', 'perhaps without g');
all(thrown(() => { for (const m of (zero ? 'a' : null).matchAll(/a/g)) all(m, 0, 'null'); }), 'TypeError', 'nothing to look in');
{
  let out = '';
  for (const m of ('a.b.c' + later).matchAll('.')) out += m[0];
  for (const m of ('xax' + later).matchAll(zero ? /a/g : 'x')) out += m.index;
  for (const m of ('ab' + later).matchAll()) out += m.index;
  for (const m of [ 'a1', 'b2' ].matchAll?.(/a/g) ?? []) out += m;
  for (const m of ('xax' + later).matchAll(zero ? /a/g : undefined)) out += m.index;
  for (const way of [ { re: /a/g }, { re: undefined } ]) for (const m of ('xa' + later).matchAll(way.re)) out += m[0] + m.index;
  for (const m of ('xax' + later).matchAll(...[ /a/g ])) out += m.index;
  for (const m of Reflect.apply(''.matchAll, 'xax' + later, [ /a/g ])) out += m.index;
  for (const m of String.prototype.matchAll.call(12.5 + zero, /\d/g)) out += m[0];
  all(out, 'a.b.c020120123a101211125', 'called in another way');
}
{
  const own = { matchAll: re => [ [ 'mine' ] ] }, from = { from: x => typeof x.next }, wrapped = new String('ab' + later);
  let out = '';
  for (const m of own.matchAll(/a/g)) out += m[0];
  for (const m of (zero ? 'a' + later : own).matchAll(/a/g)) out += m[0];
  for (const m of wrapped.matchAll(/b/g)) out += m.index;
  for (const m of (zero ? 'ab' : wrapped).matchAll(/b/g)) out += m.index;
  out += from.from(('ab' + later).matchAll(/b/g)) + Uint8Array.from(('1a2' + later).matchAll(/\d/g)).join() + ('next' in ('a' + later).matchAll(/a/g));
  all(out, 'minemine11function1,2true', 'other things with that name');
}
all(thrown(() => { for (const m of (zero ? 'a' : 12).matchAll(/a/g)) all(m, 0, 'number'); }), 'TypeError', 'numbers have no such method');
{
  // the iterator itself is looked at
  const twice = s => { const it = s.matchAll(/./g); let out = ''; for (const m of it) { out += m[0]; if (out[1]) break; } for (const m of it) out += m.index; return out; };
  const both = s => { const it = s.matchAll(/./g), [ x ] = it, [ y ] = it; return x[0] + y[0]; }, pair = s => { const it = s.matchAll(/./g); return [ ...it, ...it ].length; };
  const again = s => { const it = s.matchAll(/./g); let out = ''; for (let k = 0; k < 2; k++) for (const m of it) out += m[0] + k; return out; };
  const copied = s => Object.keys({ ...s.matchAll(/./g) }).length, rest = s => { const { ...x } = s.matchAll(/./g); return Object.keys(x).length; };
  const inside = s => { let n = 0; for (const k in s.matchAll(/./g)) n++; return n; }, same = s => { const it = s.matchAll(/./g); return it[Symbol.iterator]() === it; };
  const named = s => Object.keys({ [s.matchAll(/./g)]: 1 })[0] + typeof s.matchAll(/./g);
  all([ twice, both, pair, again, copied, rest, inside, same, named ].map(f => String(f('abcd' + later))),
    [ 'ab23', 'ab', '4', 'a0b0c0d0', '0', '0', '0', 'true', '[object RegExp String Iterator]object' ], 'used in another way');
}
String.prototype.every = Number.prototype.matchAll = String.prototype.matchAll;
{
  let out = '';
  for (const m of ('ab' + later).every(/./g)) out += m[0] + m.index;
  for (const x of [ 'x1' + later, 1121 + zero ]) for (const m of x.matchAll(/1/g)) out += m.index;
  all(out, 'a0b11013', 'under other names');
}
