// parts of texts that are only looked at stay where they are, for everything else they are texts
const check = (what, got, want) => { if (got !== want) throw new Error(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); };
const none = String(Date.now()).slice(99), text = s => s + none; // not known before the program runs
const TEXTS = [ '', 'a', ' ab ', 'name=porffor; path=/', '  a longer text than sixteen units \n', 'é ÿ', '\u3000€uro 😀 ', '€'.slice(1) + 'ab' ].map(text);

// what is asked about them
function looks(s, a, b) {
  const v = s.slice(a, b);
  let r = v.length;
  if (v) r += 'y';
  if (v === 'a') r += 'a'; else if (v === ' ab ') r += 'b'; else if (v !== 'name=porffor') r += 'c';
  if (v === '') r += 'e';
  if (v == s) r += 's';
  if (typeof v === 'string') r += 't';
  return r + v.charCodeAt(0) + v.charAt(1) + (v[2] === undefined ? '-' : 'k') + v.codePointAt(v.length - 2);
}
const ask = (a, b) => TEXTS.map(s => looks(s, a, b)).join();
check('whole', ask(0), '0cestNaN-undefined,1yast97-undefined,4ybst32ak98,20ycst110ak61,36ycst32 k32,3ycst233 k32,9ycst12288€k56832,2ycst97b-97');
check('from the first', ask(1), '0cestNaN-undefined,0cetNaN-undefined,3yct97bk98,19yct97mk61,35yct32ak32,2yct32ÿ-32,8yct8364uk56832,1yct98-undefined');
check('to the last', ask(0, -1), '0cestNaN-undefined,0cetNaN-undefined,3yct32ak97,19yct110ak104,35yct32 k115,2yct233 -233,8yct12288€k128512,1yat97-undefined');
check('the last two', ask(-2), '0cestNaN-undefined,1yast97-undefined,2yct98 -98,2yct61/-61,2yct32\n-32,2yct32ÿ-32,2yct56832 -56832,2ycst97b-97');
check('twelve', ask(0, 12), '0cestNaN-undefined,1yast97-undefined,4ybst32ak98,12yt110ak111,12yct32 k32,3ycst233 k32,9ycst12288€k56832,2ycst97b-97');
check('odd places', [ ask(NaN, 3.7), ask(-1e9, 1e9), ask(2, 1), ask(undefined, 4), ask(1, undefined) ].join('/'), '0cestNaN-undefined,1yast97-undefined,3yct32ak97,3yct110ak97,3yct32 k32,3ycst233 k32,3yct12288€k8364,2ycst97b-97/0cestNaN-undefined,1yast97-undefined,4ybst32ak98,20ycst110ak61,36ycst32 k32,3ycst233 k32,9ycst12288€k56832,2ycst97b-97/0cestNaN-undefined,0cetNaN-undefined,0cetNaN-undefined,0cetNaN-undefined,0cetNaN-undefined,0cetNaN-undefined,0cetNaN-undefined,0cetNaN-undefined/0cestNaN-undefined,1yast97-undefined,4ybst32ak98,4yct110ak109,4yct32 k97,3ycst233 k32,4yct12288€k117,2ycst97b-97/0cestNaN-undefined,0cetNaN-undefined,3yct97bk98,19yct97mk61,35yct32ak32,2yct32ÿ-32,8yct8364uk56832,1yct98-undefined');

function others(s, a, b) {
  const v = s.substring(a, b), w = s.substr(a, b), t = v.trim(), l = w.trimStart(), e = w.trimEnd();
  return v.length + '' + w.length + t.length + l.length + e.length + (v === w ? 'y' : 'n') + (t === w ? 'y' : 'n') + (l === e) + (t !== v);
}
check('substring, substr and trim', [ [ 0, 3 ], [ 3, 0 ], [ -1, 2 ], [ 2, 99 ], [ NaN, 1.5 ], [ -3, 2 ], [ 1, -1 ], [ 1 ] ].map(([ a, b ]) => TEXTS.map(s => others(s, a, b)).join()).join('/'), '00000yytruefalse,11111yytruefalse,33223ynfalsetrue,33333yytruefalse,33113ynfalsetrue,33333yytruefalse,33223ynfalsetrue,22222yytruefalse/00000yytruefalse,10100nntruefalse,30200nntruetrue,30300nntruefalse,30100nntruetrue,30300nntruefalse,30200nntruetrue,20200nntruefalse/00000yytruefalse,11111yytruefalse,21100nntruetrue,21211nntruefalse,21000nntruetrue,21111nntruetrue,21100nntruetrue,21211nntruefalse/00000yytruefalse,00000yytruefalse,22121ynfalsetrue,1818181818yytruefalse,3434323432ynfalsetrue,11111yytruefalse,77676ynfalsetrue,00000yytruefalse/00000yytruefalse,11111yytruefalse,11000yntruetrue,11111yytruefalse,11000yntruetrue,11111yytruefalse,11000yntruetrue,11111yytruefalse/00000yytruefalse,11111yytruefalse,22122nntruetrue,22222nntruefalse,22021nnfalsetrue,22121ynfalsetrue,22122nntruetrue,22222yytruefalse/00000yytruefalse,10100nntruefalse,10000nytruetrue,10100nntruefalse,10000nytruetrue,10100nntruefalse,10000nytruetrue,10100nntruefalse/00000yytruefalse,00000yytruefalse,33232ynfalsetrue,1919191919yytruefalse,3535323433ynfalsetrue,22112ynfalsetrue,88787ynfalsetrue,11111yytruefalse');

// spaces at the ends, as a part and as a text at once
const SPACES = '\t\n\v\f\r \u00a0\u1680\u2000\u200a\u2028\u2029\u202f\u205f\u3000\ufeff', OTHERS = '\u0085\u180e\u200b\u2060\u001f\b!';
const ends = s => [ s.trim(), s.trimStart(), s.trimEnd() ].map(x => x.length).join('-');
const cut = s => s.trim().length + '-' + s.trimStart().length + '-' + s.trimEnd().length;
const spaced = [ ...SPACES + OTHERS ].map(c => text(c + 'k' + c + c));
check('spaces', spaced.map(ends).join(), '1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,4-4-4,4-4-4,4-4-4,4-4-4,4-4-4,4-4-4,4-4-4');
check('spaces of parts', spaced.map(cut).join(), '1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,1-3-2,4-4-4,4-4-4,4-4-4,4-4-4,4-4-4,4-4-4,4-4-4');
check('only spaces', [ '', ' ', SPACES, SPACES + SPACES ].map(s => ends(text(s)) + '/' + cut(text(s))).join(), '0-0-0/0-0-0,0-0-0/0-0-0,0-0-0/0-0-0,0-0-0/0-0-0');
check('trimmed', [ '  a b ', '\u00a0é ', ' €\u3000', '\ufeffx'.repeat(9) + '  ' ].map(s => { const t = text(s); return `${t.trim()}|${t.trimLeft()}|${t.trimRight()}`; }).join('|'), 'a b|a b |  a b|é|é |\u00a0é|€|€\u3000| €|x\ufeffx\ufeffx\ufeffx\ufeffx\ufeffx\ufeffx\ufeffx\ufeffx|x\ufeffx\ufeffx\ufeffx\ufeffx\ufeffx\ufeffx\ufeffx\ufeffx  |\ufeffx\ufeffx\ufeffx\ufeffx\ufeffx\ufeffx\ufeffx\ufeffx\ufeffx');

// a part of a part, a variable that is one or the other
function unquoted(s) {
  let v = s.slice(s.indexOf('=') + 1);
  if (v.charAt(0) === '"') v = v.slice(1, -1);
  v = v.trim();
  return v;
}
check('unquoted', [ 'a="b c"', 'a= b', 'a=', '="é€"', 'none' ].map(s => unquoted(text(s))).join('|'), 'b c|b||é€|none');
function words(s) {
  const out = [];
  for (let rest = s; rest.length > 0;) {
    rest = rest.trimStart();
    let n = 0;
    while (n < rest.length && rest.charCodeAt(n) > 32) n++;
    if (n === 0) break;
    const word = rest.slice(0, n);
    if (word !== 'and' && word.length > 1) out.push(word);
    rest = rest.slice(n);
  }
  return out.join('|');
}
check('words', TEXTS.map(words).join('/') + words(text('this and that, and all of it')), '//ab/name=porffor;|path=//longer|text|than|sixteen|units//€uro|😀/abthis|that,|all|of|it');
function either(s, first) {
  let v = first ? s.slice(0, 3) : 'none';
  for (let i = 0; i < 2; i++) if (v.length > 2) v = v.substring(1); else v = s;
  return v === 'one' ? 1 : v.length;
}
check('either', TEXTS.map(s => either(s, true) + '' + either(s, false)).join(), '02,12,42,202,362,32,92,22');

// texts of them: in some cases only, twice, in an object, in a function, in another text
function kept(s) {
  const seen = {}, list = [];
  for (let at = 0, e; at < s.length; at = e + 1) {
    e = s.indexOf(';', at);
    if (e < 0) e = s.length;
    const part = s.slice(at, e).trim();
    if (part.length > 3 && part[0] !== '-') { list.push(part, part + '!'); seen[part] = () => part; }
  }
  return list.join() + Object.keys(seen).map(k => seen[k]()).join();
}
check('kept', kept(text('name=porffor; path=/; a; -none; €uro; secure')), 'name=porffor,name=porffor!,path=/,path=/!,€uro,€uro!,secure,secure!name=porffor,path=/,€uro,secure');
function sums(s) {
  let out = '', n = 0;
  for (let i = 0; i < s.length; i += 3) {
    const v = s.slice(i, i + 3), w = s.slice(i, i + 20);
    if (v !== '   ') out += '[' + v + ']' + w;
    n += (v + w + '€').length;
    if (v === 'abc') out = v + out;
  }
  return out + n;
}
check('sums', TEXTS.map(sums).join('/'), '0/[a]a3/[ ab] ab [ ] 11/[nam]name=porffor; path=/[e=p]e=porffor; path=/[orf]orffor; path=/[for]for; path=/[; p]; path=/[ath]ath=/[=/]=/104/[  a]  a longer text than[ lo] longer text than si[nge]nger text than sixte[r t]r text than sixteen [ext]ext than sixteen uni[ th] than sixteen units [an ]an sixteen units \n[six]sixteen units \n[tee]teen units \n[n u]n units \n[nit]nits \n[s \n]s \n231/[é ÿ]é ÿ7/[\u3000€u]\u3000€uro 😀 [ro ]ro 😀 [😀 ]😀 30/[ab]ab5');

// the text they are from goes on
function growing(n) {
  let s = '', hits = 0;
  for (let i = 0; i < n; i++) {
    s += i % 7 === 0 ? ', ' : 'ab';
    const end = s.slice(-3);
    if (end === ' ab') hits++;
    s += i % 11 ? 'c' : '\u00e9';
    if (end.length < 3 || end[1] === 'a') hits += 100;
  }
  return hits + s.slice(-4);
}
check('growing', growing(400), '34300c, c');

// numbers
function numbers(s) {
  const out = [];
  for (let i = 0; i < s.length; i += 4) {
    const v = s.slice(i, i + 4);
    out.push(+v, Number(v) + 1, -v, parseInt(v), parseInt(v, 16), parseFloat(v), v == 12);
  }
  return out.join();
}
check('numbers', numbers(text(' 12 1.5e  0xff-3e ab1.     - 1e3')), '12,13,-12,12,18,12,true,NaN,NaN,NaN,1,1,1.5,false,NaN,NaN,NaN,NaN,NaN,0,false,NaN,NaN,NaN,NaN,255,NaN,false,NaN,NaN,NaN,NaN,14,NaN,false,1,2,-1,1,1,1,false,NaN,NaN,NaN,NaN,NaN,NaN,false,1000,1001,-1000,1,483,1000,false');
check('wide numbers', numbers(text('\u30001  1.5€€2  12\ufeff\ufeff')), '1,2,-1,1,1,1,false,NaN,NaN,NaN,1,1,1.5,false,NaN,NaN,NaN,NaN,NaN,NaN,false,12,13,-12,12,18,12,true');

// seen again after an error, and with numbers that leave the fast way
function caught(s, f) {
  let v = s.slice(1, 4), n = 0;
  try { n = v.length; v = v.slice(1); f(v === 'cd'); v = s; } catch (e) { return v + v.length + n + e.message; }
  return v;
}
check('caught', caught(text('abcdef'), ok => { if (ok) throw new Error('x'); }) + caught(text('abc'), ok => { if (ok) throw new Error('x'); }), 'cd23xabc');
function leaves(s, n) {
  let t = n;
  for (let i = 0; i < s.length; i++) { const v = s.slice(i, i + 2); t += v === 'cd' ? 2 ** 31 : v.length; if (v === 'cd') t += v.charCodeAt(0) / 7; }
  return t;
}
check('leaves', leaves(text('abcdef'), 1) + ' ' + leaves(text('abcdef'), 2 ** 53 - 3), '2147483672.142857 9007201402224660');

function* later(s) { const v = s.slice(1, 3); yield v.length; yield v === 'bc'; yield v; }
check('later', [ ...later(text('abcd')) ].join(), '2,true,bc');
function kinds(s) {
  switch (s.slice(0, 2)) { case '//': return 'c'; case '/*': return 'b'; case '€€': return 'e'; case '': return '-'; default: return 'x'; }
}
check('kinds', [ '//a', '/*', '€€€', '', '/', '/a' ].map(s => kinds(text(s))).join(''), 'cbe-xx');
// characters of a long part are read where they are, a copy for each of them would take minutes
function long(s) {
  const v = s.slice(1), w = s.trim();
  let n = 0;
  for (let i = 0; i < w.length; i++) {
    n += v.charCodeAt(i) + w.codePointAt(i) + (v.charAt(i) === 'b' ? 1 : 0) + (w.at(-1 - i) === 'a' ? 2 : 0) + (v.at(i) === 'c' ? 4 : 0);
    if (v.startsWith('cab', i)) n += 8;
    if (w.endsWith('b', i)) n += 16;
  }
  return n;
}
check('a long part', long(text(' ' + 'ab c'.repeat(1 << 18) + ' ')), 675 * 2 ** 18 + 8 * (2 ** 18 - 1));
function eaten(s) {
  let n = 0;
  for (let rest = s.slice(1); rest.length; rest = rest.slice(1)) if (rest.charCodeAt(0) === 98 && rest.codePointAt(1) === 32) n++;
  return n;
}
check('eaten', eaten(text('ab c'.repeat(1 << 18))), 1 << 18);
// where another text starts in a part, never what begins before it or goes on behind it
const starts = (s, a, b, x) => {
  const v = s.slice(a, b);
  return [ v.indexOf('b'), v.indexOf(x), v.indexOf(x, 1), v.indexOf('b', -3), v.indexOf('ab', 1.5), v.indexOf('\u20ac'), v.indexOf('', 2), v.indexOf(x, 99), v.indexOf('ba', undefined) ].join(' ') + (v.includes('a') ? 'y' : 'n') + (v.includes(x) ? 'y' : 'n') + (v.includes('b', 2) ? 'y' : 'n');
};
check('starts', starts(text('babcab'), 1, 6, 'ab') + ', ' + starts(text('babcab'), 0, 5, 'bab') + ', ' + starts(text('abab'), 2, 2, 'a') + ', ' + starts(text('abab'), 0, 1, 'ab'), '1 0 3 1 3 -1 2 -1 -1yyy, 0 0 -1 0 1 -1 2 -1 0yyy, -1 -1 -1 -1 -1 -1 0 -1 -1nnn, -1 -1 -1 -1 -1 -1 1 -1 -1ynn');
check('starts in wide', starts(text('\u20acbabcab'), 2, 7, 'ab') + ', ' + starts(text('\u20acab\u20acb\u20ac'), 1, 5, 'b\u20ac') + ', ' + starts(text('\u20acab\u20ac'), 1, 3, '\u20ac'), '1 0 3 1 3 -1 2 -1 -1yyy, 1 1 1 1 -1 2 2 -1 -1yyy, 1 -1 -1 1 -1 -1 2 -1 -1ynn');
check('starts of wide', starts(text('abab'), 1, 4, '\u0162a') + ', ' + starts(text('abab'), 1, 4, '\u0161'), '0 -1 -1 0 1 -1 2 -1 0yny, 0 -1 -1 0 1 -1 2 -1 0yny');
check('starts outside', starts(text('xabcaby'), 2, 5, 'ab') + ', ' + starts(text('xabcaby'), 2, 5, 'by'), '0 -1 -1 0 -1 -1 2 -1 -1ynn, 0 -1 -1 0 -1 -1 2 -1 -1ynn');
check('starts nowhere', starts(text('ccccc'), 1, 4, 'ab') + ', ' + starts(text('ccccc'), 1, 4, ''), '-1 -1 -1 -1 -1 -1 2 -1 -1nnn, -1 0 1 -1 -1 -1 2 3 -1nyn');
// far away, one after the other
const far = (s, x) => {
  let h = 0;
  for (let i = 0; i < 90; i += 7) for (let j = s.length; j > 60; j -= 13) {
    const v = s.slice(i, j);
    h = h * 31 + v.indexOf('x') * 7 + v.indexOf(x) * 5 + v.indexOf('\n', i) * 3 + v.indexOf('xy', 3) + (v.includes(x, 50) ? 1 : 0) | 0;
  }
  return h;
};
check('far', far(text('-'.repeat(75) + '\nxz' + '-'.repeat(90) + 'xy' + '-'.repeat(70)), 'xy') + far(text('-'.repeat(200)), 'y'), -728502063);
check('far in wide', far(text('\u20ac'.repeat(75) + '\nxz' + '-'.repeat(90) + 'xy' + '-'.repeat(70)), 'xy') + far(text('-'.repeat(120) + '\u20ac'.repeat(80)), '-\u20ac'), 1717491575);
const lines = s => {
  let n = 0;
  for (let k; (k = s.indexOf('\n')) >= 0; s = s.slice(k + 1)) n += k + (s.includes('b ') ? 2 : 1);
  return n + s.length;
};
check('lines', lines(text('ab c\n'.repeat(1 << 17))) + lines(text('ab \u20ac\n'.repeat(1 << 17))), 1572864);
console.log('ok');
