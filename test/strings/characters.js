// single characters that are only looked at stay numbers in C, for everything else they are texts
const check = (what, got, want) => { if (got !== want) throw new Error(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };
const none = String(Date.now()).slice(99), text = s => s + none; // not known before the program runs

// one variable over several loops, undefined behind the end, and once a text
function numbers(s) {
  const out = [];
  let i = 0, c = s[0];
  while (c !== undefined) {
    if (c >= '0' && c <= '9' || c === '.') {
      let n = '';
      for (; c >= '0' && c <= '9' || c === '.'; c = s[++i]) n += c;
      out.push(n);
    } else c = s[++i];
  }
  return out.join();
}
check('numbers', numbers(text('a12 b.5,,7')), '12,.5,7');
check('no numbers', numbers(text('')), '');
check('wide numbers', numbers(text('€1→23')), '1,23');

function kinds(s) {
  let out = '';
  for (let i = 0; i < s.length + 1; i++) {
    const c = s[i];
    switch (c) {
      case ' ': case '\n': out += '_'; break;
      case '(': case ')': out += 'p'; break;
      case 'é': out += 'e'; break;
      case '€': out += 'E'; break;
      case '\ud83d': out += 'h'; break;
      case undefined: out += '.'; break;
      default: out += c > 'z' ? '>' : c < '0' ? '<' : '9' >= c ? 'd' : 'w';
    }
  }
  return out;
}
check('switch', kinds(text('a 1(é)~\n#')), 'w_dpep>_<.');
check('wide switch', kinds(text('€é😀日z')), 'Eeh>>w.');

// charAt gives the empty text outside, which is below all others
function edges(s) {
  const out = [];
  for (let i = -1; i <= s.length; i++) {
    const c = s.charAt(i);
    out.push((c ? 1 : 0) + (c === '' ? 2 : 0) + (c < 'b' ? 4 : 0) + (c > '' ? 8 : 0) + (c <= '' ? 16 : 0) + (c === undefined ? 32 : 0) + (c == null ? 64 : 0) + c.length * 128);
  }
  return out.join();
}
check('charAt outside', edges(text('ab€')), '22,141,137,137,22');

// undefined is neither below nor above any text
function outside(s, at) {
  const c = s[at], d = s[at + 1];
  return `${c < 'z'} ${c >= ''} ${!c} ${c == null} ${c != undefined} ${typeof c} ${c === d} ${c < d} ${c >= d}`;
}
check('inside', outside(text('xyy'), 0), 'true true false false true string false true false');
check('same', outside(text('xyy'), 1), 'true true false false true string true false true');
check('last', outside(text('xyy'), 2), 'true true false false true string false false false');
check('behind', outside(text('xyy'), 3), 'false false true true false undefined true false false');
check('before', outside(text('xyy'), -5), 'false false true true false undefined true false false');

// against texts of any length, and against anything
function against(s, t) {
  let n = 0;
  for (let i = 0; i <= s.length; i++) {
    const c = s[i];
    n += (c === t ? 1 : 0) + (c < t ? 10 : 0) + (c > t ? 100 : 0) + (c <= t ? 1000 : 0) + (t != c ? 10000 : 0);
  }
  return n;
}
check('against ,', against(text('a,b'), text(',')), 31201);
check('against ab', against(text('a,b'), text('ab')), 42120);
check('against nothing', against(text('a,b'), text('')), 40300);
check('against undefined', against(text('a,b'), [ '' ][1]), 30001);
check('against wide', against(text('é€'), text('€')), 22011);
const loose = JSON.parse('[ "1", 1, null, [ "1" ], { "a": 1 }, true, "10" ]');
function anything(s) {
  let out = '';
  for (let i = 0; i <= s.length; i++) {
    const c = s[i];
    for (const x of loose) out += (c === x ? 1 : 0) + (c == x ? 2 : 0) + (c < x ? 4 : 0);
    out += ' ';
  }
  return out;
}
check('against anything', anything(text('1€')), '3202424 0000000 0020000 ');

function codes(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charAt(i);
    if (c.charCodeAt(0) > 96 && c.charCodeAt() < 123) n += 1;
    if (isNaN(c.charCodeAt(1))) n += 100;
    if (isNaN(s.charAt(i + 1).charCodeAt(0))) n += 10000;
  }
  return n;
}
check('codes', codes(text('aZz€')), 10402);

// kept, thrown, given and caught as the texts they are
function last(s) {
  let c = '', kept = '-';
  for (let i = 0; i < s.length; i++) {
    c = s[i];
    if (c === '€' || c > 'x') kept = c;
  }
  return kept + c;
}
check('kept', last(text('ayb€c')), '€c');
check('not kept', last(text('')), '-');
function thrown(s) {
  let at = 0, c;
  try {
    for (;; at++) {
      c = s[at];
      if (c === '!' || !c) throw [ c ];
    }
  } catch (e) { return `${at}${e[0]}${c}`; }
}
check('thrown', thrown(text('ab!c')) + thrown(text('ab')), '2!!2undefinedundefined');
function* letters(s) {
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c !== ' ' && c !== '€') yield c;
    if (c === '€') yield c + c;
  }
}
check('given', [ ...letters(text('a €b')) ].join('|'), 'a|€€|b');
function counted(s) {
  const seen = {}, more = new Map();
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c !== '-') seen[c] = (seen[c] ?? 0) + 1;
    if (c !== 'a') more.set(c, i);
  }
  return JSON.stringify(seen) + [ ...more ].join(';');
}
check('keys', counted(text('a-b€a')), '{"a":2,"b":1,"€":1}-,1;b,2;€,3');

// loops over texts give pairs of units as one character
function* parts(s) { for (const c of s) if (c !== ' ') yield c; }
function sorted(s) {
  let out = '', n = 0, last = '';
  for (const c of s) {
    if (c === 'o' || c === '😀') n++;
    if (c < '\ud83d') out += '<';
    if (c > '😀') out += '>';
    if (c >= '\ud83d' && c <= '\ue000') out += '=';
    if (last > c) out += '!';
    if (c == 'é' || '€' == c) out += '-';
    last = c;
  }
  return out + n;
}
check('for of', sorted(text('foo é')), '<<<<!<-2');
check('for of wide', sorted(text('o€😀\ue000\ud83do')), '<<-=>==!<!3');
check('for of pairs', sorted(text('😁😀\ude00\ud83d')), '>==!>==!1');
check('for of nothing', sorted(text('')), '0');
function lengths(s) {
  let r = '';
  for (const c of s) r += (c === 'x' ? '!' : '') + c.length + c.charCodeAt(0) + (c ? '' : '?') + (c === undefined ? '?' : '') + ',';
  return r;
}
check('for of units', lengths(text('ax😀\ud83d')), '197,!1120,255357,155357,');
check('for of cut', lengths(text('a\ud83d').slice(1)), '155357,');
function marks(s) {
  let out = '';
  for (let c of s) {
    switch (c) {
      case 'a': out += 'A'; break;
      case '😀': out += 'S'; continue;
      case '\ud83d': c = '😁';
      case '\ude00': out += c; break;
      default: if (c > '~') return out + c;
    }
    out += '.';
  }
  return out;
}
check('for of kinds', marks(text('ab😀\ud83d\ud83d😀')), 'A..S😁.😁.S');
check('for of left', marks(text('a\ude00é')), 'A.\ude00.é');
check('for of given', [ ...parts(text('a 😀\ude00 é')) ].join('|'), 'a|😀|\ude00|é');
function found(s, t) {
  let c = '-', n = 0;
  for (c of s) { if (c === t || c === ';') break; n++; }
  for (const d of t) if (d === c) n += 100;
  return c + n;
}
check('for of last', found(text('ab😀c'), text('😀')) + found(text('ab;c'), text('')) + found(text(''), text('-')) + found(text('é'), text('é')), '😀102;2-100é100');
function grown(s) {
  let out = '', wide = '€';
  for (const c of s) {
    if (c !== '-') out += c;
    if (c !== '-' && c !== 'a') wide += c;
  }
  return out + wide + out.length + wide.length;
}
check('for of grown', grown(text('a-é😀b')), 'aé😀b€é😀b55');
function points(s) {
  const out = [];
  for (let i = 0; i < s.length;) {
    const c = s.codePointAt(i);
    out.push(c.toString(16));
    i += c > 0xffff ? 2 : 1;
  }
  return out.join();
}
check('points', points(text('aé€😀b')) + points(text('\ude00\ud83d')) + points(text('')), '61,e9,20ac,1f600,62de00,d83d');
function total(s) {
  let n = 0;
  for (let i = 0; i <= s.length; i++) {
    const c = s.codePointAt(i);
    n += c === undefined ? 1000 : c;
  }
  return n;
}
check('points and behind', [ total(text('abc')), total(text('a😀b')), total(text('')) ].join(), '1294,186539,1000');
function pointed(s) {
  let r = '';
  for (const c of s) r += c.codePointAt(0) + (c.codePointAt(1) === undefined ? '' : '+' + c.codePointAt(1)) + ' ';
  return r;
}
check('points of characters', pointed(text('a😀\ud83d')), '97 128512+56832 55357 ');
function places(s) {
  let r = '';
  for (const i of [ undefined, null, -1, 1.9, NaN, 'x', '2', 1e10, true ]) r += s.codePointAt(i) + ' ';
  return r + s.codePointAt() + ' ' + (s.codePointAt(9) | 0) + ' ' + s.codePointAt(9) * 2 + ' ' + typeof s.codePointAt(9);
}
check('points at places', places(text('a😀')) + ' ' + places(text('')), '97 97 undefined 128512 97 97 56832 undefined 128512 97 0 NaN undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined undefined 0 NaN undefined');
console.log('ok');
