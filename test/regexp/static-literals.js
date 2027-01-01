// a regex literal passed to a string method has one object for all calls. nothing may show that
import * as other from './modules/static-literals.js';

const check = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`);
};
const show = x => x === null ? 'null' : Array.isArray(x) ? `[${x.map(show)}]` : typeof x === 'string' ? JSON.stringify(x) : String(x);
const wide = s => s + '\u1234';

// every call starts anew, whether the text is known to be a string or not
const text = 'a1b22c';
const any = [
  s => s.replace(/\d/, '-'), s => s.replace(/\d+/g, '-'), s => s.replace(/(\d)(\d)?/g, '<$2$1$&>'), s => s.replace(/\d+/g, x => `(${x})`), s => s.replace(/q/g, '-'),
  s => s.replaceAll(/\d/g, '-'), s => s.replaceAll(/(\d)/g, (x, y, at) => y + at), s => s.split(/\d/), s => s.split(/(\d)+/), s => s.split(/\d+/, 2), s => s.split(/q/), s => s.split(/(?:)/),
  s => s.match(/(\d)+/), s => s.match(/\d/g), s => s.match(/q/), s => s.match(/q/g), s => s.search(/\d\d/), s => s.search(/q/), s => s.search(/b/g),
  s => s.replace(/B/i, '-'), s => s.replace(/^a|c$/gm, ''), s => s.replace(/[\u1234-\u1240]/gu, '!')
];
const known = [
  () => 'a1b22c'.replace(/\d/, '-'), () => text.replace(/\d+/g, '-'), () => text.replace(/(\d)(\d)?/g, '<$2$1$&>'), () => text.replace(/\d+/g, x => `(${x})`), () => text.replace(/q/g, '-'),
  () => text.replaceAll(/\d/g, '-'), () => text.replaceAll(/(\d)/g, (x, y, at) => y + at), () => text.split(/\d/), () => text.split(/(\d)+/), () => text.split(/\d+/, 2), () => text.split(/q/), () => text.split(/(?:)/),
  () => text.match(/(\d)+/), () => text.match(/\d/g), () => text.match(/q/), () => text.match(/q/g), () => text.search(/\d\d/), () => text.search(/q/), () => text.search(/b/g),
  () => text.replace(/B/i, '-'), () => text.replace(/^a|c$/gm, ''), () => text.replace(/[\u1234-\u1240]/gu, '!')
];
const want = [ '"a-b22c"', '"a-b-c"', '"a<11>b<2222>c"', '"a(1)b(22)c"', '"a1b22c"', '"a-b--c"', '"a11b2324c"', '["a","b","","c"]', '["a","1","b","2","c"]', '["a","b"]', '["a1b22c"]', '["a","1","b","2","2","c"]',
  '["1","1"]', '["1","2","2"]', 'null', 'null', '3', '-1', '2', '"a1-22c"', '"1b22"', '"a1b22c"' ];
const all = when => {
  for (let i = 0; i < want.length; i++) {
    check(show(any[i](text)), want[i], `any ${i} ${when}`);
    check(show(known[i]()), want[i], `known ${i} ${when}`);
  }
  check(show(any.map(f => f(wide(text)))), '["a-b22c\u1234","a-b-c\u1234","a<11>b<2222>c\u1234","a(1)b(22)c\u1234","a1b22c\u1234","a-b--c\u1234","a11b2324c\u1234",["a","b","","c\u1234"],["a","1","b","2","c\u1234"],["a","b"],["a1b22c\u1234"],' +
    '["a","1","b","2","2","c","\u1234"],["1","1"],["1","2","2"],null,null,3,-1,2,"a1-22c\u1234","1b22c\u1234","a1b22c!"]', `two-byte ${when}`);
};
for (let i = 0; i < 3; i++) all(i);
check(`${'abc'.replace(/b/)} ${show('a,b'.split(/,/, undefined))} ${show('a,b'.split(/,/, 0))} ${show('a,b'.split(/,/, -1))} ${'abc'.replace(/b/, 5)} ${'abc'.replace(/b/, null)}`, 'aundefinedc ["a","b"] [] ["a","b"] a5c anullc', 'other arguments');
const noted = s => [ s?.replace(/b/, '-'), s.replace?.(/b/g, '-'), show(s?.split?.(/b/)), show(s.match(/(b)(x)?/d).indices), s['replace'](/b/, '-'), s.replace(/b/, ...[ '+', 1 ]) ].join(' ');
for (let i = 0; i < 3; i++) check(noted('abc'), 'a-c a-c ["a","c"] [[1,2],[1,2],undefined] a-c a+c', 'other calls');
let ran = 0;
check(`${'abc'.search(/c/, ran++)} ${'abc'.replace(/b/, 'x', ran++)} ${show('abc'.match(/b/g, ran++))} ${ran}`, '2 axc ["b"] 3', 'more arguments');

// what a call needs is looked at before its arguments
for (const s of [ null, undefined, {}, 5 ]) {
  const before = ran;
  let error;
  try { s.replace(/b/, `${ran++}`); } catch (e) { error = e; }
  check(`${error instanceof TypeError} ${ran - before}`, s == null ? 'true 0' : 'true 1', `call on ${s}`);
}

// arguments that wait while others use the literal
function* waits(s) { return [ s.replace(/b/g, yield), 'abc'.replace(/b/, yield), `${s}`.split(/b/, yield) ]; }
{
  const one = waits('abcb'), two = waits('b');
  for (const x of [ undefined, '<$&>', y => y + y ]) one.next(x), two.next(x);
  check(show([ one.next(1).value, two.next().value ]), '[["a<b>c<b>","abbc",["a"]],["<b>","abbc",["",""]]]', 'yield in arguments');
}
const later = async s => s.replace(/b/g, await 'x') + 'abc'.replace(/b/, await (y => y + s));
Promise.all([ later('abcb'), later('b') ]).then(x => check(show(x), '["axcxababcbc","xabbc"]', 'await in arguments')).catch(e => { console.log(e.message); process.exit(1); });

// no matcher for two-byte text, or none at all
for (let i = 0; i < 3; i++) {
  const pairs = s => `${s.replace(/(b)\1/ig, '-')} ${show(s.split(/(b)\1/i))} ${s.search(/(b)\1/i)} ${show(s.match(/(b)\1/gi))}`;
  check(pairs('abBcbb'), 'a-c- ["a","b","cbb"] 1 ["bB","bb"]'.replace('"cbb"', '"c","b",""'), 'one-byte');
  check(pairs(wide('abBcbb')), 'a-c-\u1234 ["a","b","c","b","\u1234"] 1 ["bB","bb"]', 'two-byte');
  check(`${'xaby'.replace(/(?<=a)b/g, '-')} ${show('xaby'.split(/(?<!x)b/))} ${'2024-12'.replace(/(?<y>\d+)-(?<m>\d+)/, '$<m>/$<y>')} ${show('aab'.replace(/a/y, '-'))}`, 'xa-y ["xa","y"] 12/2024 "-ab"', 'interpreter');
}

// collections between and in calls
const garbage = () => { for (let i = 0; i < 300000; i++) ran = { ran }.ran; };
for (let i = 0; i < 4; i++) {
  garbage();
  check(`${'a1b22c'.replace(/(\d)+/g, (x, y) => { garbage(); return y + x; })} ${show('xaby'.split(/(?<!x)b/))} ${wide('abBc').replace(/(b)\1/ig, () => { garbage(); return '-'; })}`, 'a11b222c ["xa","y"] a-c\u1234', 'collections');
}

// a callback that gets back to the same place, or doesn't return
const nested = (s, depth) => s.replace(/[a-c]/g, x => depth === 0 ? x.toUpperCase() : `${x}${nested('b1c', depth - 1)}`);
for (let i = 0; i < 3; i++) check(nested('a-c', 2), 'abB1Cc1cbB1Cc'.replace(/^.*$/, 'abB1C1cB1C-cbB1C1cB1C'), 'nested');
const stops = s => s.replace(/[a-c]/g, (x, at) => { if (at === 2) throw new RangeError(x); return '-'; });
for (let i = 0; i < 3; i++) {
  let error;
  try { stops('abcab'); } catch (e) { error = e; }
  check(`${error instanceof RangeError} ${error.message} ${stops('ab')}`, 'true c --', 'thrown');
}
const converted = (s, depth) => s.replace(/b/g, { toString: () => depth === 0 ? '$&!' : converted('bb', depth - 1) });
check(converted('abab', 2), 'ab!b!b!b!ab!b!b!b!', 'converted');
const limited = (s, depth) => s.split(/,/, { valueOf: () => depth === 0 ? 2 : limited('a,b,c', depth - 1).length });
check(show(limited('a,b,c', 2)), '["a","b"]', 'limit');

// what the last match leaves behind
const last = () => `${RegExp.$1}|${RegExp.$2}|${RegExp.lastMatch}|${RegExp.leftContext}|${RegExp.rightContext}`;
const leaves = [ s => s.replace(/(\d)(\d)?/, ''), s => s.match(/(\d)(\d)?/), s => s.split(/(\d)(\d)/), s => s.search(/(\d)(\d)/), s => s.match(/(\d)/g) ];
check(leaves.map(f => { f(text); return last(); }).join(' '), '1||1|a|b22c 1||1|a|b22c 2|2|22|a1b|c 2|2|22|a1b|c 2||2|a1b2|c', 'legacy properties');
const paren = [ /(a)(b)(c)(d)(e)(f)(g)(h)(i)/, /(a)(b)(c)(d)(e)(f)(g)(h)(i)(j)/, /(a)(b)(c)(d)(e)(f)(g)(h)(i)(j)(k)(l)/, /(a)(b)(c)(d)(e)(f)(g)(h)(i)(j)(k)(x)?/ ];
check(paren.map(re => { re.exec('abcdefghijklm'); return `${RegExp.lastParen}${RegExp.$9}`; }).join(), 'ii,ji,li,i', 'the last group');

// where the program can see the object, each call has another one
const seen = [];
const see = re => {
  if (seen.includes(re)) throw new Error('seen before');
  if (re.lastIndex !== 0 || Object.keys(re).length !== 0) throw new Error('used before');
  seen.push(re);
  re.lastIndex = 1;
  re.own = seen.length;
  return `${re}`;
};
const uses = [ s => s.replace(/b/g, 'x'), s => s.replaceAll(/b/g, 'x'), s => s.split(/b/), s => s.match(/b/), s => s.search(/b/) ];
const knownUses = [ () => 'abc'.replace(/b/g, 'x'), () => 'abc'.replaceAll(/b/g, 'x'), () => 'abc'.split(/b/), () => 'abc'.match(/b/), () => 'abc'.search(/b/) ];
const shown = [ '/b/g', '/b/g', '/b/', '/b/', '/b/' ];
const own = { replace: see, replaceAll: see, split: see, match: see, search: see };
const run = (list, arg) => list.map(f => { try { return show(f(arg)); } catch (e) { return `${e}`; } }).join();
for (let i = 0; i < 3; i++) check(run(uses, own), shown.map(show).join(), 'methods of an object');

const normal = '"axc","axc",["a","c"],["b"],1';
const both = (want, what) => {
  for (let i = 0; i < 3; i++) for (const s of [ 'abc', new String('abc') ]) check(run(uses, s), want, what);
  for (let i = 0; i < 3; i++) check(run(knownUses), want, what);
};
both(normal, 'before');
const proto = RegExp.prototype;
const change = (key, value, want) => {
  const old = Object.getOwnPropertyDescriptor(proto, key);
  Object.defineProperty(proto, key, { ...old, ...value });
  both(want, `own ${String(key)}`);
  Object.defineProperty(proto, key, old);
  both(normal, `${String(key)} restored`);
};
function method() { return see(this); }
change(Symbol.replace, { value: method }, '"/b/g","/b/g",["a","c"],["b"],1');
change(Symbol.split, { value: method }, '"axc","axc","/b/",["b"],1');
change(Symbol.match, { value: method }, '"axc","axc",["a","c"],"/b/",1');
change(Symbol.search, { value: method }, '"axc","axc",["a","c"],["b"],"/b/"');
// one call can get to these several times, always with the same object
const met = [];
const note = re => {
  if (met.at(-1) === re) return;
  if (met.includes(re)) throw new Error('met before');
  met.push(re);
};
change('exec', { value() { note(this); return null; } }, '"abc","abc",["abc"],null,-1');
const flags = Object.getOwnPropertyDescriptor(proto, 'flags').get;
change('flags', { get() { note(this); return flags.call(this); } }, normal);
const species = Object.getOwnPropertyDescriptor(RegExp, Symbol.species);
Object.defineProperty(RegExp, Symbol.species, { configurable: true, get() { return function (re, flags) { see(re); return new RegExp(re.source, flags); }; } });
both(normal, 'own species');
Object.defineProperty(RegExp, Symbol.species, species);
both(normal, 'species restored');

// the same literals in another module
check(other.all('a1b22c'), other.want, 'other module');
check(show('a1b22c'.split(/\d+/g)) + 'a1b22c'.replace(/\d/g, '-'), '["a","b","c"]a-b--c', 'after the other module');
