// what exec and match find where only parts of it are looked at, and where it is kept
const later = String(Date.now()).slice(99); // empty, not known before
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${JSON.stringify(got)} instead of ${JSON.stringify(want)}`); };

const version = s => {
  const m = s.match(/^(\d+)\.(\d+)(?:-(\w+))?$/);
  if (!m) return 'none';
  return `${m[0]}|${m[1]}|${m[2]}|${m[3]}|${m.index}|${m.input}`;
};
check('found', version('10.20-x' + later), '10.20-x|10|20|x|0|10.20-x');
check('no part', version('1.2' + later), '1.2|1|2|undefined|0|1.2');
check('nothing', version('one' + later), 'none');

// from one round of a loop to the next
const last = s => {
  let m = null, found;
  for (const word of s.split(' ')) if (m = /(a)|(b)(c)?/.exec(word)) found = m;
  return found === undefined ? 'no' : `${found[1]} ${found[2]} ${found[3]} ${found.index}`;
};
check('last', last('xa b xxbc' + later), 'undefined b c 2');
check('none of them', last('x y' + later), 'no');

const turns = s => {
  let a = null, b = null, out = '';
  for (let i = 0; i < 5; i++) {
    if (i < 2) { a = b; b = /(\w)(\d)/.exec(s.slice(i)); } else [ a, b ] = [ b, a ];
    out += (a ? a[1] + a.index : '-') + (b ? b[2] + b.index : '-') + ' ';
  }
  return out;
};
check('turns', turns('a1b2c3' + later), '-10 a021 b110 a021 b110 ');

const words = (s, re) => {
  let n = 0, out = '';
  for (let m; (m = re.exec(s)) !== null && n < 9; n++) out += m[1].length + '@' + m.index + ' ';
  return out + re.lastIndex;
};
check('all', words('one two  three' + later, /(\w+)/g), '3@0 3@4 5@9 0');
check('sticky', words('aab' + later, /(a)/y), '1@0 1@1 0');

// expressions with more and with fewer parts
const some = [ /(a)(b)(c)/, /(a)/, /b(x)?/ ];
const one = (s, k) => { const m = some[(k + s.length) % 3].exec(s); return m === null ? 'null' : `${m[0]},${m[1]},${m[2]},${m[3]},${m[9]}`; };
check('more', one('abc' + later, 0) + ' ' + one('abc' + later, 1) + ' ' + one('abc' + later, 2), 'abc,a,b,c,undefined a,a,undefined,undefined,undefined b,undefined,undefined,undefined,undefined');

const kind = (s, on) => {
  let m;
  if (on) m = s.match(/(.)$/);
  return m === undefined ? 'undefined' : m == null ? 'null' : typeof m + m[1];
};
check('kinds', kind('xyz' + later, true) + kind(later, true) + kind('xyz' + later, false), 'objectznullundefined');

// where only the type of a part is asked for
const typed = s => { const m = /(x)?(a)/.exec(s); return m && [ typeof m[1] === 'string', typeof m[1] === 'undefined', typeof m[2] !== 'string', typeof m[3] == 'string', typeof m.index === 'number' ].join(); };
check('types', `${typed('xa' + later)} ${typed('a' + later)} ${typed('b' + later)}`, 'true,false,false,false,true false,true,false,false,true null');

// where only the general form of a function needs the parts
const early = (list, s) => {
  const m = /(a)(b)?/.exec(s);
  if (!m) return 'none';
  const a = m[1], b = m[2], at = m.index, text = m.input, { length } = m[0];
  let n = 0;
  for (let k = 0; k < list.length; k++) {
    const { x } = list[k];
    n = (n + (x - 1)) | 0;
    if (typeof x === 'string') return a + b + at + text + length;
  }
  return n;
};
const of = (...list) => list.map(x => ({ x }));
check('ends early', [ early(of(1, 2, 3), 'ab' + later), early(of(1, 2, '3' + later), 'xab' + later), early(of('5', 1), 'a' + later), early(of(1), 'b' + later) ].join(), '3,ab1xab2,aundefined0a1,none');

const thrown = f => { try { f(); } catch (e) { return e instanceof TypeError; } };
check('no match to read', thrown(() => ('x' + later).match(/(y)/)[1]) && thrown(() => /y/.exec('x' + later).index) && thrown(() => /y/.exec('x' + later).input), true);

// numbers that grow out of integers, so the function goes on in its general form
const grown = s => {
  const m = /(\d+)x(\d+)/.exec(s);
  let n = m.index + 7;
  for (let i = 0; i < 12; i++) n = n * 1000 + m.index;
  return n + ' ' + m[1] + m[2] + m.index;
};
check('grown', grown('-3x4' + later), '8.001001001001001e+36 341');

const caught = s => {
  let m = null;
  try {
    m = /(\d+)/.exec(s);
    if (m[1] === '5') throw new RangeError();
    return m[1];
  } catch (e) { return `${e.name} ${m && m[1]}`; }
};
check('caught', caught('a5' + later) + caught('a6' + later) + caught('a' + later), 'RangeError 56TypeError null');

// the text goes on growing
const growing = n => {
  let s = 'k' + later, m = null;
  for (let i = 0; i < n; i++) { s += i % 10; if (i === 3) m = s.match(/(\d+)$/); }
  return `${m[1]} ${m.input} ${s.length}`;
};
check('growing', growing(50), '0123 k0123 51');

const kept = [], keeps = s => { const m = /(.)(.)/.exec(s); if (m[1] === 'k') kept.push(m); return m.length + m[2]; };
check('kept', keeps('kl' + later) + keeps('ab' + later) + kept.length + kept[0].join() + kept[0].index, '3l3b1kl,k,l0');

const long = s => { const m = /(\u0161+)(.)/u.exec(s); return m ? `${m[1].length}${m[2]}${m.index}` : 'none'; };
check('two bytes', long('x\u0161\u0161\ud83d\ude00' + later) + long('xyz' + later), '2\ud83d\ude001none');
console.log('ok');
