// literals and constant patterns that are values of objects and arrays, the program can't tell which one runs where
'use strict';

const check = (got, want, what) => {
  got = JSON.stringify(got); want = JSON.stringify(want);
  if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`);
};
const show = m => m && [ m.index, ...m ];
// a pattern that isn't known when the program is compiled, so the interpreter runs it
const end = [ '(?:)', '' ][Date.now() > 0 ? 0 : 1], none = end.slice(9);

const grammar = {
  comment: { pattern: /(^|[^\\:])\/\/.*/, lookbehind: true },
  string: { pattern: /(["'])(?:\\[\s\S]|(?!\1)[^\\\r\n])*\1/, greedy: true },
  words: [ /\b(?:const|let|if)\b/, { pattern: RegExp('=>|[-+*/=<>!]=?') } ],
  number: /\b0x[\da-f]+\b|(?:\b\d+(?:\.\d*)?|\B\.\d+)(?:e[+-]?\d+)?/i,
  line: new RegExp('^const.*$', 'm'), sticky: /\w+/y, all: /[a-f]/g, letter: /\p{L}{2}/u, none: /^$/
};
const list = Object.values(grammar).flat().map(x => x.pattern ?? x);
const text = 'let a = 0xFf; // "no"\nconst s = "a\\"b" + 1.5e3' + none;
for (const t of [ text, text + ' → 😀' ]) {
  check(list.map(r => { r.lastIndex = 0; return show(r.exec(t)); }), [
    [ 13, ' // "no"', ' ' ], [ 17, '"no"', '"' ], [ 0, 'let' ], [ 6, '=' ], [ 8, '0xFf' ], [ 22, t.slice(22) ], [ 0, 'let' ], [ 1, 'e' ], [ 0, 'le' ], null
  ], 'exec');
  for (const r of list) for (const add of [ '', 'g' ]) {
    const flags = add + r.flags.replace('g', '');
    // the text and the flags of a known expression find its matcher too
    const [ a, b ] = [ new RegExp(r.source, flags), new RegExp(r.source + end, flags) ].map(x => {
      const out = [];
      for (const from of [ 0, 4, 22, t.length, t.length + 1 ]) { x.lastIndex = from; out.push(show(x.exec(t)), x.lastIndex, x.test(t), x.lastIndex); }
      x.lastIndex = 0;
      out.push(t.match(x), t.search(x), t.replace(x, '[$&$1]'), t.replace(x, (m, ...more) => more.length + m), t.split(x));
      return out;
    });
    check(a, b, r + add);
  }
}

// names, positions, the last match
const known = [ /(?<year>\d{4})-(?<month>\d\d)?/, /(b)(c)?/d ];
const m = known[0].exec('on 2024-' + none), p = known[1].exec('abd' + none);
check([ m.groups.year, 'month' in m.groups, m.groups.month === undefined, m.length, p.indices ], [ '2024', true, true, 3, [ [ 1, 2 ], [ 1, 2 ], null ] ], 'names and positions');
check([ RegExp.$1, RegExp.lastMatch, RegExp.rightContext ], [ 'b', 'b', 'd' ], 'last match');

// a class of its own
class Counted extends RegExp { count = 0; exec(s) { this.count++; return super.exec(s); } }
const counted = [ new Counted('a(.)', 'g') ];
check([ 'abac'.replace(counted[0], '$1'), counted[0].count, counted[0] instanceof Counted ], [ 'bc', 3, true ], 'subclass');

// patterns that aren't valid still throw where they are made
const make = [ () => new RegExp('a**'), () => RegExp('('), () => new RegExp('a', 'gg'), () => new RegExp('\\u{110000}', 'u') ];
check(make.map(f => { try { return String(f()); } catch (e) { return e.name; } }), [ 'SyntaxError', 'SyntaxError', 'SyntaxError', 'SyntaxError' ], 'not valid');

// more expressions than are kept by their text
let sum = 0;
for (let i = 0; i < 2000; i++) sum += new RegExp('q' + i).test('q' + i + none) ? 1 : 0;
check([ sum, ...list.map(r => { r.lastIndex = 0; return r.test(text); }), new RegExp(list[1].source).exec(text)[0] ], [ 2000, ...Array(9).fill(true), false, '"no"' ], 'after many others');
console.log('ok');
