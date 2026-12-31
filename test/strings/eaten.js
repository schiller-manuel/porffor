// shared variables and fields whose text is eaten from the front, src = src.slice(n), only hold where the rest of it is
const zero = process.argv.length > 90 ? 1 : 0;
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };
const show = (...l) => JSON.stringify(l);
const css = 'a { color: red; } /* \u4e2d */ b > c { top: 0 }'.repeat(2 + zero).slice(zero), narrow = 'let x1 = 12 + yy; f(x1, "s");'.repeat(2 + zero).slice(zero);
const long = 'word and more words, '.repeat(200 + zero).slice(zero);
// so that what only the variable or field holds has to live through collections
const fill = '#'.repeat(150);
const churn = n => { let junk = null; for (let k = 0; k < n; k++) junk = { junk: k % 9 ? junk : null, text: fill.slice(k % 150) + k }; return junk.text; };

// a variable that functions share
const tokens = (all, limit) => {
  let src = all + '', at = 0;
  const out = [];
  const eat = n => { at += n; src = src.slice(n); };
  const take = re => { const m = re.exec(src); if (!m) return null; eat(m[0].length); return m[0]; };
  while (src && out.length < limit) {
    if (take(/^\s+/)) continue;
    const word = take(/^\w+/);
    if (word) { out.push(word); continue; }
    if (src.startsWith('/*')) { eat(src.indexOf('*/') + 2); continue; }
    out.push(src[0]);
    eat(1);
  }
  return out.join(' ') + '|' + src + '|' + at;
};
check('variable', show(tokens(css, 99), tokens(narrow, 9), tokens('', 3), tokens(' \u4e2d', 3)), '["a { color : red ; } b > c { top : 0 } a { color : red ; } b > c { top : 0 }||84","let x1 = 12 + yy ; f (|x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");|20","||0","\u4e2d||2"]');

// parameters are variables too, and it can be put back to what it was
const nested = (src, depth) => {
  const back = [];
  const next = () => { const c = src[0]; src = src.substring(1); return c; };
  while (src.length > depth) {
    const before = src, c = next();
    if (c === '{') back.push(before);
    if (c === '}' && back.length) { const old = back.pop(); if (old.length - src.length < depth) { src = old.slice(1); next(); } }
  }
  return src + back.length + back.map(x => x.length);
};
check('parameter', show(nested(css + '', 3), nested('{ab}{cdefgh}{}' + zero, 5), nested(narrow + '', 1)), '["0 }110","h}{}0111",";0"]');

// fields, of several instances and of classes with the same name for it
class Scanner {
  constructor(text) { this.tail = text; this.pos = 0; }
  eos() { return this.tail === ''; }
  scan(re) {
    const m = this.tail.match(re);
    if (!m || m.index !== 0) return '';
    this.tail = this.tail.substring(m[0].length);
    this.pos += m[0].length;
    return m[0];
  }
  until(re) {
    const k = this.tail.search(re);
    let found = '';
    if (k < 0) { found = this.tail; this.tail = ''; } else if (k > 0) { found = this.tail.substring(0, k); this.tail = this.tail.substring(k); }
    this.pos += found.length;
    return found;
  }
}
class Lines { constructor(text) { this.tail = text + '\n'; this.count = 0; } next() { const k = this.tail.indexOf('\n'), line = this.tail.slice(0, k); this.tail = this.tail.slice(k + 1); this.count++; return line; } }
const template = text => {
  const s = new Scanner(text + ''), out = [];
  while (!s.eos()) {
    const text = s.until(/\{\{/);
    if (text) out.push(text);
    if (!s.scan(/\{\{\s*/)) break;
    out.push('<' + s.until(/\s*\}\}/) + '>');
    s.scan(/\s*\}\}/);
  }
  return out.join('') + s.pos + s.tail;
};
check('fields', show(template('Hi {{ name }}, {{x}} and {{ y\u4e2d }}.'), template('{{a'), template('none'), template('')), '["Hi <name>, <x> and <y\u4e2d>.34","<a>3","none4","0"]');
const lines = text => {
  const l = new Lines(text + ''), s = new Scanner(text + ''), out = [];
  while (l.tail) { const line = l.next(); out.push(line.length); if (l.count === 2) l.tail = s.until(/$/).slice(3) + '\n'; if (l.count > 6) break; }
  return out + ':' + l.tail.length + s.tail;
};
check('two classes', show(lines('ab\ncd\nef\ngh'), lines('one'), lines('\n\n')), '["2,2,2,2,2:0","3:0one","0,0,0:0"]');

// private, inherited, made by others
class Reader { #src = ''; constructor(src) { this.#src = src; } more() { return this.#src.length > 0; } read(n) { const r = this.#src.slice(0, n); this.#src = this.#src.slice(n); return r; } get rest() { return this.#src; } }
class Upper extends Reader { read(n) { return super.read(n).toUpperCase(); } }
const reads = (text, n) => { const a = new Reader(text + ''), b = new Upper(text + ''); let s = ''; while (a.more() && s.length < 40) s += a.read(n) + '.' + b.read(n + 1) + (b.more() ? '' : '!'); return s + a.rest + '|' + b.rest; };
check('private', show(reads(narrow, 3), reads('abcdefg\u4e2d', 2)), '["let.LET  x1.X1 = = . 12 12 .+ YY+ y.; F(y; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");|x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");","ab.ABCcd.DEFef.G\u4e2d!g\u4e2d.!|"]');

// texts are made of it where one is needed, once
const uses = (text, k) => {
  let src = text + '', out = '';
  const seen = new Map(), list = [];
  const skip = n => { src = src.slice(n); };
  for (let round = 0; src.length > 2; round++) {
    skip(1 + round % 3);
    switch ((round + k) % 8) {
      case 0: out += src + ';'; break;
      case 1: seen.set(src, round); break;
      case 2: list.push(src); break;
      case 3: if (src === text.slice(-src.length)) out += '='; break;
      case 4: out += JSON.stringify({ src }) + `${src}`; break;
      case 5: out += src.toUpperCase() + src.trim().length; break;
      case 6: out += src.split(' ').length + [ ...src ].length; break;
      case 7: if (seen.has(src) || list.includes(src)) out += '?'; else seen.set(src + '', src); break;
    }
  }
  return [ out, [ ...seen.keys() ], list, src ];
};
check('as texts', show(uses(narrow.slice(0, 20), 0), uses('ab cd \u4e2d ef', 3), uses(narrow.slice(5, 17), 6)), '[["et x1 = 12 + yy; f(;={\\"src\\":\\"12 + yy; f(\\"}12 + yy; f(+ YY; F(810f(;",[" x1 = 12 + yy; f(","y; f("],[" = 12 + yy; f("],"f("],["={\\"src\\":\\"cd \u4e2d ef\\"}cd \u4e2d ef\u4e2d EF45",["f"],[],"f"],["16 + yy;;",[" 12 + yy;","+ yy;"],["yy;"],""]]');

// what was read there before it moved on is a text of its own when needed, and stays what it was
const moved = text => {
  let src = text + '';
  const list = [], eat = n => { src = src.slice(n); };
  while (src.length > 3) {
    const before = src;
    eat(1 + before.length % 2);
    if (before.length % 5 === 3) list.push(before);
    if (before.length % 7 === 2) list.push(src);
    if (src.length % 6 === 1) { src = src.slice(0, -1); if (before.length % 4 === 1) list.push(src); }
    list.push(src.charCodeAt(0));
  }
  return [ list, src ];
};
check('moved on', show(moved(narrow.slice(5, 30)), moved('ab cd \u4e2d efghi')), '[[[61,"= 12 + yy; f(x1, \\"s\\");l","12 + yy; f(x1, \\"s\\");l",49," + yy; f(x1, \\"s\\");",32," + yy; f(x1, \\"s\\");",43,121,59,32,40,"1, \\"s\\")","1, \\"s\\"",49,44,34],"\\"s\\""],[["ab cd \u4e2d efghi",32,100,"\u4e2d efghi","\u4e2d efgh",20013,32,102],"fgh"]]');

// not there at first
class Late { constructor(text, now) { this.count = 0; if (now) this.src = text; } next(text) { if (this.src === undefined) { this.count++; this.src = text; } this.src = this.src.slice(1); return this.src; } }
class Later { constructor(text, now) { this.count = 0; if (now) this.src = text; } set(text) { this.src = text; } next(n) { const all = this.src; if (all === undefined) return --this.count; this.src = all.slice(n); return all.length; } }
const late = text => { const a = new Late(text + '', false), b = new Late(text + '', true); return [ typeof a.src, 'src' in a, b.src, a.next(text + '!'), a.next(''), b.next(''), a.count, b.count, a.src.length ]; };
const later = text => { const a = new Later(text + '', false), b = new Later(text + '', true), out = [ typeof a.src, a.src === undefined, 'src' in a, JSON.stringify(a), a.next(1), b.next(1), a.next(2), b.next(2), b.src ]; a.set(text + '?'); return [ ...out, a.next(2), a.src, JSON.stringify([ a, b ]), Object.keys(a).join() ]; };
check('late', show(late('abcdef'), late('\u4e2dbc'), later('abcdef'), later('\u4e2dbcd')), '[["undefined",false,"abcdef","bcdef!","cdef!","bcdef",1,0,5],["undefined",false,"\u4e2dbc","bc!","c!","bc",1,0,2],["undefined",true,false,"{\\"count\\":0}",-1,6,-2,5,"def",7,"cdef?","[{\\"count\\":-2,\\"src\\":\\"cdef?\\"},{\\"count\\":0,\\"src\\":\\"def\\"}]","count,src"],["undefined",true,false,"{\\"count\\":0}",-1,4,-2,3,"d",5,"cd?","[{\\"count\\":-2,\\"src\\":\\"cd?\\"},{\\"count\\":0,\\"src\\":\\"d\\"}]","count,src"]]');

// also on some ways only, in loops, and when it throws
const some = (text, every) => {
  let src = text + '', kept = null, n = 0;
  const step = k => { src = src.slice(k); if (src.length % every === 0) kept = src; };
  const fails = k => { step(k); if (src.length % 5 === 1) throw src; return src.length; };
  while (src !== '') {
    try { n += fails(1); } catch (e) { n = n * 3 + e.length + (e === src ? 1 : 0); if (kept) n += kept.length; }
    for (let j = 0; j < 2 && src[0] === ' '; j++) step(1);
  }
  return n + '' + kept;
};
check('sometimes', show(some(narrow, 7), some('a b  c\u4e2d d', 3), some('x', 2)), '["5336358","42","0"]');

// all of it, none of it, from behind and more than there is
const ends = text => {
  const o = { rest: text + '', log: [] };
  const cut = (a, b) => { o.rest = o.rest.slice(a, b); o.log.push(o.rest.length); };
  cut(0); cut(1, -1); cut(-6); cut(0, 5); o.rest = o.rest.substring(4, 1); o.log.push(o.rest); cut(1, 1); cut(3);
  o.rest = text + o.rest; cut(2); o.log.push(o.rest); o.rest = o.rest.substr(-3, 2); o.log.push(o.rest);
  return o.log.join() + o.rest;
};
check('ends', show(ends(narrow), ends('abc'), ends('\u4e2da\u4e2d\u4e2dbcdef')), '["58,56,6,5, \\"s,0,0,56,t x1 = 12 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");,\\")\\")","3,1,1,1,,0,0,1,c,cc","9,7,6,5,\u4e2dbc,0,0,7,\u4e2d\u4e2dbcdef,dede"]');

// what is left of a long one doesn't keep it, and is right after collections. those that only look at what was written to start above 8 MB
const ballast = 'x'.repeat(12000000);
const tails = (text, n, more, whole) => {
  const all = [];
  for (let k = 0; k < 40; k++) { const o = { left: text + k, k }; for (let j = 0; j < k % 5 + 1; j++) o.left = o.left.slice(j === 3 ? o.left.length - 8 : n + j); all.push(o); }
  churn(more);
  let sum = 0, last = '';
  // each way alone, one marks where the others are too
  for (const o of all) { if (whole) sum += o.left.toUpperCase().length; else o.left = ('new ' + o.left).slice(2); }
  churn(more);
  for (const o of all) { sum += o.left.length; if (o.left.endsWith('' + o.k)) sum++; last = o.left.slice(0, 5); if (o.k % 3 === 0) { o.left = o.left.slice(1); churn(500); last += o.left.slice(-3); } }
  return sum + last + all[39].left.length + all[4].left;
};
check('collected', show([ 500, 20000, 700000 ].map(n => tails(long, 1000, n, true) + tails(css + long, 1700, n, false) + tails(narrow, 8, n, true) + tails(narrow, 9, n, false))), '[["105780027860w  1w 219601146w  1w ","105780027860w  1w 219601146w  1w ","105780027860w  1w 219601146w  1w "]]');
check('ballast', ballast.at(-1) + ballast.length, 'x12000000');

// objects made with a part of it, copied, taken apart and looked at as a whole
const save = o => ({ src: o.src, line: o.line, name: 'at ' + o.line });
const copies = text => {
  let state = { src: text + '', line: 1, name: '' };
  const out = [], undo = [];
  while (state.src.length > 4) {
    if (state.line % 3 === 0) undo.push(save(state));
    state.src = state.src.slice(3);
    state.line++;
    if (state.line % 4 === 1) state = { ...state, name: 'copy' + state.line };
    if (state.line % 5 === 1) { const { name, ...rest } = state; out.push(Object.keys(rest).length + rest.src + name); }
    if (state.line % 7 === 1) { const { src } = undo.pop(); out.push(src); state = { src: src.slice(5), line: state.line, name: 'undone' }; }
  }
  out.push(JSON.stringify(state), Object.values(state).join(), Object.entries(undo[0] ?? state).join(';'));
  for (const k in state) out.push(k + state[k]);
  return out;
};
check('copies', show(copies(narrow), copies('ab\u4e2dcdefghijkl')), '[["2y; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");copy5","y; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");","2let x1 = 12 + yy; f(x1, \\"s\\");copy9"," x1 = 12 + yy; f(x1, \\"s\\");","2 + yy; f(x1, \\"s\\");undone","2\\");copy21","{\\"src\\":\\"\\\\\\");\\",\\"line\\":21,\\"name\\":\\"copy21\\"}","\\");,21,copy21","src, = 12 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");;line,3;name,at 3","src\\");","line21","namecopy21"],["{\\"src\\":\\"ijkl\\",\\"line\\":4,\\"name\\":\\"\\"}","ijkl,4,","src,fghijkl;line,3;name,at 3","srcijkl","line4","name"]]');
// each kind of copy by itself, its text is made after the object it's for
const copied = (how, n) => {
  const list = [], state = { k: 0, src: '', deep: null };
  for (let k = 0; k < n; k++) {
    state.k = k;
    state.src = narrow + k;
    state.src = state.src.slice(1 + k % 3);
    if (how === 0) list.push({ ...state });
      else if (how === 1) list.push({ how, ...state });
      else { const { deep, ...rest } = state; list.push(rest); }
  }
  return list.filter(o => o.src !== (narrow + o.k).slice(1 + o.k % 3)).length;
};
check('copied', show(copied(0, 3000), copied(1, 3000), copied(2, 3000)), '[0,0,0]');
const byName = (text, name) => {
  const o = { a: text + '', b: text + '' }, out = [];
  for (let k = 0; k < 5; k++) { o.a = o.a.slice(1); o.b = o.b.slice(2); out.push(o[name].length); }
  o[name] = o[name].slice(1) + '!';
  o.a = o.a.slice(1);
  return [ out, o.a, o.b ];
};
const byKeys = text => {
  const o = { a: text + '', b: text + '!' }, out = [];
  for (let k = 0; k < 3; k++) { o.a = o.a.slice(1); o.b = o.b.slice(2); }
  for (const k in o) { o[k] = o[k].slice(1); out.push(k, o[k]); }
  return [ out, o.a, o.b ];
};
check('by name', show(byName(narrow, [ 'a', 'b' ][zero]), byName('\u4e2dabcdefghijklmn', [ 'a', 'b' ][zero + 1]), byKeys(narrow), byKeys('\u4e2dabcdefghijklmn')), '[[[57,56,55,54,53],"= 12 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");!","2 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");"],[[13,11,9,7,5],"fghijklmn","klmn!"],[["a","x1 = 12 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");","b","= 12 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");!"],"x1 = 12 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");","= 12 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");!"],[["a","defghijklmn","b","ghijklmn!"],"defghijklmn","ghijklmn!"]]');
const asWhole = (text, k) => {
  const o = { a: text + '', b: 1 }, list = [];
  for (let j = 0; j < 4; j++) {
    o.a = o.a.slice(2);
    switch ((j + k) % 4) {
      case 0: list.push(Object.assign({ c: 1 }, o)); break;
      case 1: list.push(Object.freeze({ ...o })); break;
      case 2: list.push(Object.values(o)); break;
      case 3: list.push(Object.entries(o)); break;
    }
  }
  return list;
};
check('as a whole', show(asWhole(narrow.slice(0, 30), 0), asWhole('\u4e2dabcdefghijklmn', 2)), '[[{"c":1,"a":"t x1 = 12 + yy; f(x1, \\"s\\");l","b":1},{"a":"x1 = 12 + yy; f(x1, \\"s\\");l","b":1},[" = 12 + yy; f(x1, \\"s\\");l",1],[["a"," 12 + yy; f(x1, \\"s\\");l"],["b",1]]],[["bcdefghijklmn",1],[["a","defghijklmn"],["b",1]],{"c":1,"a":"fghijklmn","b":1},{"a":"hijklmn","b":1}]]');
const known = text => {
  const o = { a: text + '' };
  o.a = o.a.slice(1);
  const frozen = Object.freeze({ a: o.a.slice(1) });
  let threw = false;
  try { o.a = o.a.slice(1); frozen.a = frozen.a.slice(1); } catch { threw = true; }
  return [ Object.getOwnPropertyDescriptor(frozen, 'a'), structuredClone(o), threw, o.a, frozen.a ];
};
check('described', show(known('abcdef'), known('\u4e2dabc')), '[[{"value":"cdef","writable":false,"enumerable":true,"configurable":false},{"a":"cdef"},false,"cdef","cdef"],[{"value":"bc","writable":false,"enumerable":true,"configurable":false},{"a":"bc"},false,"bc","bc"]]');

// one that's there from the start, known before the program runs
const shared = { input: 'first second third', used: 0 };
let global = 'one two three four';
const word = () => { const k = shared.input.indexOf(' ') + 1 || shared.input.length, w = shared.input.slice(0, k); shared.input = shared.input.slice(k); shared.used += k; return w.trim(); };
const count = () => { const k = global.indexOf(' ') + 1 || global.length; global = global.slice(k); return global.length; };
const start = [ shared.input, global, word(), count(), word(), count() ];
churn(60000);
check('from the start', show(start, shared, global, word(), word(), shared.input, count(), count(), count(), global), '[["first second third","one two three four","first",14,"second",10],{"input":"","used":18},"three four","third","","",4,0,0,""]');
// and filled again with what is only made while it runs, and nothing else holds
const refill = (text, n) => { shared.input = text + 'fifth sixth ' + n; global = text + 'seventh eighth ' + n; };
const again = [];
for (const text of [ narrow, 'ab cd \u4e2d ef ' ]) for (const n of [ 100, 700000 ]) {
  refill(text, n);
  again.push(word(), count());
  churn(n);
  again.push(shared.input, global, word(), count());
}
check('filled again', show(again), '[["let",72,"x1 = 12 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");fifth sixth 100","x1 = 12 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");seventh eighth 100","x1",69,"let",75,"x1 = 12 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");fifth sixth 700000","x1 = 12 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");seventh eighth 700000","x1",72,"ab",26,"cd \u4e2d ef fifth sixth 100","cd \u4e2d ef seventh eighth 100","cd",23,"ab",29,"cd \u4e2d ef fifth sixth 700000","cd \u4e2d ef seventh eighth 700000","cd",26]]');

// generators and async functions keep it between their steps
function* parts(src) {
  const eat = n => { src = src.slice(n); };
  while (src) { const k = src.search(/[ ;]/) + 1 || src.length; const part = src.slice(0, k); eat(k); const back = yield part; if (back) src = back + src; }
  return src.length;
}
const steps = text => { const it = parts(text + ''), out = []; for (let r = it.next(), k = 0; !r.done; r = it.next(k++ === 2 ? 'xy z ' : '')) out.push(r.value); return out; };
check('generator', show(steps(narrow.slice(0, 30)), steps('a \u4e2d;b')), '[["let ","x1 ","= ","xy ","z ","12 ","+ ","yy;"," ","f(x1, ","\\"s\\");","l"],["a ","\u4e2d;","b","xy ","z "]]');

// that also grow, or are something else at times, are texts as always
const chunks = list => {
  let buffer = '', maybe = null;
  const lines = [];
  const add = s => { buffer += s; for (let k; (k = buffer.indexOf('\n')) >= 0;) { lines.push(buffer.slice(0, k)); buffer = buffer.slice(k + 1); } maybe = maybe === null ? s : maybe.slice(1); };
  for (const s of list) add(s);
  return [ ...lines, buffer, maybe ];
};
check('grows', show(chunks([ 'ab\nc', 'd', '', '\n\ne', 'f' ]), chunks([ 'x' + zero ])), '[["ab","cd","","ef",""],["x0","x0"]]');

// objects that never leave the function
const inside = text => {
  let n = 0, last = '';
  const own = [];
  for (let k = 0; k < 6; k++) {
    const o = { s: text + k, n: 0 };
    while (o.s.length > 3) {
      const all = o.s;
      if (all.charCodeAt(0) > 99) o.n++;
      if (all.length % 9 === 4) last = all;
      if (all.length % 11 === 5) { own.push(all); own.push(o.s.length); }
      o.s = all.slice(1 + k);
    }
    n = n * 7 + o.n + (o.s === '' ? 1 : 0) + o.s.length;
  }
  return n + last + own.join('|');
};
check('inside', show(inside(narrow), inside('ab\u4e2dcdefg')), '["384893\\");42 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");0|49|1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");0|38| x1 = 12 + yy; f(x1, \\"s\\");0|27|yy; f(x1, \\"s\\");0|16|s\\");0|5|2 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");1|49| x1 = 12 + yy; f(x1, \\"s\\");1|27|s\\");1|5|1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");2|38|s\\");2|5| x1 = 12 + yy; f(x1, \\"s\\");3|27|2 + yy; f(x1, \\"s\\");let x1 = 12 + yy; f(x1, \\"s\\");4|49|s\\");5|5","113991efg4defg0|5|defg1|5|defg3|5"]');

// deeply nested loops leave the fast version of the function in the middle
const busy = (text, list) => {
  let src = text + '', sum = 0;
  const eat = n => { src = src.slice(n); };
  for (let k = 0; src.length; k++) {
    sum = sum * 31 + src.charCodeAt(0);
    if (k === 9) sum += list[k] ?? 7;
    if (/^[a-z]{3}/.test(src)) eat(3); else eat(1);
  }
  return sum;
};
check('leaves', show(busy(narrow, [ 1, 2 ]), busy(css, [ 5 ])), '[1.2028973390505534e+81,7.561729911935864e+107]');
console.log('ok');
