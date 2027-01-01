// methods with a regexp only known at run time: compiled patterns in objects, and the same ones from texts
const late = String(Date.now()).slice(99);
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': ' + JSON.stringify(got) + ' instead of ' + JSON.stringify(want));
};
const throws = (f, type, what) => {
  let e;
  try { f(); } catch (x) { e = x; }
  if (!(e instanceof type)) throw new Error(what + ': ' + e);
};
const show = m => m === null ? 'null' : `${Array.isArray(m)} ${m.length} ${JSON.stringify(m)} ${m.index} ${m.input} ${m.groups === undefined ? m.groups : JSON.stringify(m.groups)} ${Object.keys(m)}`;

const known = {
  word: /[a-z]+/g, words: /([a-z]+)(\d)?/g, first: /([a-z]+)(\d)?/, at: /[a-z]\d/y, atAll: /[a-z]\d/gy, named: /(?<letter>[a-z])(?<digit>\d)?/, empty: /x*/g,
  pairs: /./gu, many: /(a)(b)?(a)(b)?(a)(b)?(a)(b)?(a)(b)?(a)(b)?(a)(b)?(a)(b)?(a)(b)?(a)(b)?(a)(b)?(a)(b)?(a)(b)?(a)(b)?(a)(b)?(a)(b)?(a)(b)?/, comma: /,\s*/, commas: /(,)|;/g, start: /^a/, none: /#/g
};
const made = {};
for (const k of Object.keys(known)) made[k] = new RegExp(known[k].source + late, known[k].flags);

for (const [ how, all ] of [ [ 'known', known ], [ 'made', made ] ]) {
  const is = (got, want, what) => check(got, want, what + ', ' + how);
  for (const wide of [ '', '\u2192' ]) {
    const text = 'ab1, cd; e2' + wide, r = k => { all[k].lastIndex = 0; return all[k]; };
    is(show(r('first').exec(text)), `true 3 ["ab1","ab","1"] 0 ${text} undefined 0,1,2,index,input,groups`, 'groups');
    is(show(r('first').exec('-' + text.slice(5))), `true 3 ["cd","cd",null] 1 -${text.slice(5)} undefined 0,1,2,index,input,groups`, 'without a group');
    is(1 in r('first').exec('ab') && 2 in r('first').exec('ab') && !(3 in r('first').exec('ab')), true, 'holes');
    is(show(r('named').exec('-' + text.slice(1))), `true 3 ["b1","b","1"] 1 -${text.slice(1)} {"letter":"b","digit":"1"} 0,1,2,index,input,groups`, 'named');
    is(Object.getPrototypeOf(r('named').exec(text).groups), null, 'prototype of groups');
    is(show(r('many').exec('a'.repeat(17) + wide)).slice(0, 27), 'true 35 ["aaaaaaaaaaaaaaaaa', 'many groups');
    is(show(r('none').exec(text)), 'null', 'nothing');

    // results are like other arrays
    const m = r('first').exec(text);
    m.push('more');
    m.index += 2;
    m.extra = text;
    m[1] = 'other';
    is(show(m), `true 4 ["ab1","other","1","more"] 2 ${text} undefined 0,1,2,3,index,input,groups,extra`, 'changed');
    is(m.map(x => x.length).join() + m.concat([ 1 ]).length + m.slice(1).index, '3,5,1,45undefined', 'used');

    // lastIndex
    const g = r('word'), seen = [];
    for (let x; x = g.exec(text);) seen.push(x[0] + x.index + g.lastIndex);
    is(seen.join() + g.lastIndex, 'ab02,cd57,e910' + 0, 'one after the other');
    for (const [ from, want ] of [ [ 1, 'b2' ], [ -5, 'ab2' ], [ 5.9, 'cd7' ], [ '5', 'cd7' ], [ NaN, 'ab2' ], [ null, 'ab2' ], [ { valueOf: () => 6 }, 'd7' ], [ 99, null ], [ Infinity, null ], [ -0, 'ab2' ], [ undefined, 'ab2' ] ]) {
      g.lastIndex = from;
      is(Object.is(g.lastIndex, from), true, 'lastIndex as it was set, ' + String(from));
      const x = g.exec(text);
      is(x && x[0] + g.lastIndex, want, 'exec from ' + String(from));
      if (!x) is(g.lastIndex, 0, 'lastIndex when nothing is found');
      g.lastIndex = from;
      is(g.test(text), want !== null, 'test from ' + String(from));
    }
    const f = all.first;
    f.lastIndex = 7;
    is(f.exec(text)[0] + f.lastIndex + f.test(text) + f.lastIndex, 'ab17true7', 'lastIndex without g');
    const y = r('at');
    is(y.test(text) + ' ' + y.lastIndex + (y.lastIndex = 1, y.exec(text)[0]) + y.lastIndex + y.exec(text) + y.lastIndex, 'false 0b13null0', 'sticky');
    y.lastIndex = 1;
    is(text.replace(y, '_') + y.lastIndex, `a_, cd; e2${wide}3`, 'sticky replace');
    is(text.replace(y, '_') + y.lastIndex, text + '0', 'sticky replace, nothing found');
    for (const re of [ how === 'known' ? /[a-z]\d/y : new RegExp('[a-z]\\d' + late, 'y'), new (class extends RegExp {})('[a-z]\\d', 'y') ]) {
      const got = [];
      for (const to of [ '_', '_', '$&$&', '$&', () => '-', () => '-', '' ]) got.push('a1b2'.replace(re, to) + re.lastIndex);
      is(got.join(), '_b22,a1_4,a1b20,a1b22,a1-4,a1b20,b22', 'sticky, one after the other');
    }
    is(JSON.stringify('a1b2-c3'.match(r('atAll'))) + 'a1b2-c3'.replace(all.atAll, '.') + '-a1'.match(all.atAll), '["a1","b2"]..-c3null', 'global sticky');

    // match, search, split
    g.lastIndex = 3;
    is(JSON.stringify(text.match(g)) + g.lastIndex, '["ab","cd","e"]0', 'match');
    is(text.match(r('none')), null, 'match, nothing');
    is(show(text.match(r('first'))), show(r('first').exec(text)), 'match without g');
    is(JSON.stringify('axxb'.match(r('empty'))), '["","xx","",""]', 'match, empty ones');
    is((text + '😀x').match(r('pairs')).length, text.length + 2, 'match, pairs');
    g.lastIndex = 3;
    is(('-' + text).search(g) + ' ' + g.lastIndex + text.search(all.none) + '12ab'.search(all.at), '1 3-1-1', 'search');
    is(JSON.stringify(text.split(r('comma'))), JSON.stringify([ 'ab1', 'cd; e2' + wide ]), 'split');
    is(JSON.stringify('a,b;c'.split(all.commas)) + all.commas.lastIndex, '["a",",","b",null,"c"]0', 'split with a group');
    is(JSON.stringify('a,b;c'.split(all.commas, 2)) + JSON.stringify('abc'.split(all.empty)) + JSON.stringify(''.split(all.empty)) + JSON.stringify(''.split(all.comma)), '["a",","]["a","b","c"][][""]', 'split, limits and empty texts');
  }
  is(/a/.test('') || all.start.test('ba') || !all.start.test('ab'), false, 'anchored');
  const inPair = all.pairs;
  inPair.lastIndex = 1;
  is(inPair.exec('😀b')[0] + inPair.lastIndex, '😀2', 'from inside a pair');

  // own properties
  const own = new RegExp(all.first.source, 'g');
  own.name = 'x';
  own.lastIndex = 3;
  is(own.exec('ab1, cd').index + own.name + own.lastIndex, '5x7', 'with an own property');
  own.exec = () => ({ index: 5, 0: 'zz' });
  is(own.test('') + ' ' + ''.search(own), 'true 5', 'own exec');
  const frozen = Object.freeze(new RegExp(all.first.source, 'g')), still = Object.freeze(new RegExp(all.first.source));
  throws(() => frozen.exec('ab'), TypeError, 'frozen');
  throws(() => { 'use strict'; frozen.lastIndex = 1; }, TypeError, 'set a frozen one');
  is(still.exec('ab')[0], 'ab', 'frozen without g');

  // subclasses, and what is not a regexp
  class Loud extends RegExp { exec(s) { const m = super.exec(s); if (m) m[0] = m[0].toUpperCase(); return m; } }
  const loud = new Loud(all.word.source, 'g');
  is(JSON.stringify('ab cd'.match(loud)) + 'ab cd'.replace(loud, '[$&]') + 'ab'.search(loud), '["AB","CD"][AB] [CD]0', 'subclass');
  is('abc'.match({ [Symbol.match]: s => s + 1 }) + 'abc'.search({ [Symbol.search]: s => s + 2 }) + 'abc'.split({ [Symbol.split]: s => s + 3 }), 'abc1abc2abc3', 'objects');
}

// changed methods are seen, and the first ones again
const { exec } = RegExp.prototype, match = RegExp.prototype[Symbol.match], search = RegExp.prototype[Symbol.search];
const all = () => [ known.first.test('ab'), 'ab'.match(known.first)?.[0], 'a1b2'.match(made.word)?.length, '-ab'.search(made.first), '-ab'.search(known.first) ].join();
for (let i = 0; i < 3; i++) {
  check(all(), 'true,ab,2,1,1', 'before ' + i);
  RegExp.prototype.exec = () => null;
  check(all(), 'false,,,-1,-1', 'changed exec');
  RegExp.prototype.exec = exec;
  check(all(), 'true,ab,2,1,1', 'exec again');
  RegExp.prototype[Symbol.match] = () => [ 'm', 'n', 'o' ];
  check(all(), 'true,m,3,1,1', 'changed match');
  RegExp.prototype[Symbol.match] = match;
  RegExp.prototype[Symbol.search] = () => 7;
  check(all(), 'true,ab,2,7,7', 'changed search');
  RegExp.prototype[Symbol.search] = search;
}
check(all(), 'true,ab,2,1,1', 'at the end');

// what is converted on the way can compile the expression again
for (const [ first, then, text, want ] of [ [ '', 'y', 'ab', 'b12' ], [ 'g', 'y', 'aab', 'null0' ], [ 'y', 'g', 'aab', 'b23' ], [ 'y', '', 'aab', 'b20' ] ]) {
  const r = new RegExp('a' + late, first);
  r.lastIndex = { valueOf() { r.compile('b', then); return 1; } };
  const m = r.exec(text);
  check((m && m[0] + m.index) + '' + r.lastIndex, want, 'compiled by lastIndex: ' + first + ' ' + then);
}
{
  const r = new RegExp('a' + late), limit = { valueOf() { r.compile('b'); return -1; } };
  check('abba'.split(r, limit).join('|') + ' ' + 'abba'.split(r, 2).join('|'), '|bb| a|', 'compiled by the limit of split');
  r.compile('a', 'g');
  check(r[Symbol.replace]({ toString() { r.compile('b', 'g'); return 'abba'; } }, 'x'), 'axxa', 'compiled by the text');
  check('abba'.replace(r, { toString() { r.compile('a'); return 'y'; } }), 'ybba', 'compiled by the new text');
}

// many results, some are kept
const kept = [];
let sum = 0;
for (let i = 0; i < 60000; i++) {
  const r = i % 2 ? known.words : made.words, text = 'k' + i % 10 + ' v' + late;
  r.lastIndex = i % 3 === 0 ? 0 : 2;
  const m = r.exec(text), all = text.match(r);
  sum += m.index + m[0].length + m[1].length + (m[2] ?? '').length + all.length;
  if (i % 1000 === 0) kept.push(m, all);
}
check(sum, 400000, 'many');
check(kept.map((m, i) => i % 2 ? m.join() : m[0] + m[1] + m[2] + m.index + m.input).join(';'), Array.from({ length: 60 }, (_, i) => (i * 1000 % 3 === 0 ? 'k0k00k0 v' : 'vvundefined3k0 v') + ';k0,v').join(';'), 'kept');

console.log('ok');
