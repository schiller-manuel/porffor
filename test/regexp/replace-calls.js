// replace with a function, match and split for regexps only known at run time. compared with one exec after the other
const late = String(Date.now()).slice(99);
const text = x => JSON.stringify(x, (k, v) => v === undefined ? 'undefined' : v);
const same = (got, want, what) => {
  if (text(got) !== text(want)) throw new Error(what + ': ' + text(got) + ' instead of ' + text(want));
};

const sources = [
  [ 'b', '' ], [ 'b', 'g' ], [ 'bc', 'g' ], [ 'λ', 'g' ], [ '[a-c]+', '' ], [ '[a-c]+', 'g' ], [ '(b)', 'g' ], [ '([a-z])(\\d)?', 'g' ], [ '([a-z])(\\d)?', '' ], [ '(a)|(b)|(c)', 'g' ],
  [ '', 'g' ], [ '', 'gu' ], [ 'x*', 'g' ], [ '(x*)', 'g' ], [ '(?=b)', 'g' ], [ '$', 'g' ], [ '^', 'gm' ], [ '(?<first>[a-z])(?<second>\\d)?', 'g' ], [ '(?<one>b)', '' ], [ '[^]', 'gu' ], [ '\\s*,\\s*', 'g' ],
  [ '(\\w)(\\w)(\\w)(\\w)(\\w)(\\w)(\\w)(\\w)(\\w)(\\w)(\\w)?', 'g' ], [ 'none', 'g' ], [ 'none', '' ], [ '[a-c]', 'y' ], [ '[a-c]', 'gy' ], [ '(\\w)\\1', 'gi' ]
];
const texts = [ '', 'b', 'abc', 'b1c2d', 'xxbxx', 'aabbcc', 'a, b ,c', 'one\ntwo\nbob', 'λbλbcλ', '😀b😀', 'abcdefghijklmnopqrstuvw', 'x'.repeat(40) + 'b'.repeat(20) + 'x'.repeat(40), 'b,'.repeat(520), 'bλ'.repeat(520) ];
const regexps = {};
for (const [ source, flags ] of sources) regexps[source + '/' + flags] = new RegExp(source + late, flags);
// the same ones as compiled at compile time
Object.assign(regexps, {
  b: /b/, bs: /b/g, wide: /λ/g, some: /[a-c]+/g, pair: /([a-z])(\d)?/g, any: /(a)|(b)|(c)/g, empty: /x*/g, group: /(x*)/g, named: /(?<first>[a-z])(?<second>\d)?/g, comma: /\s*,\s*/g, sticky: /[a-c]/y, none: /none/g
});

const find = (re, s) => {
  const found = [], r = new RegExp(re.source, re.flags);
  for (let m; m = r.exec(s);) {
    found.push(m);
    if (!r.global) break;
    if (m[0] === '') r.lastIndex += r.unicode && s.codePointAt(r.lastIndex) > 0xffff ? 2 : 1;
  }
  return found;
};
const replaceSlowly = (re, s, f) => {
  let out = '', last = 0;
  for (const m of find(re, s)) {
    out += s.slice(last, m.index) + String(f(...m, m.index, s, ...(m.groups ? [ m.groups ] : [])));
    last = m.index + m[0].length;
  }
  return out + s.slice(last);
};
const splitSlowly = (re, s, limit) => {
  const out = [], r = new RegExp(re.source, re.flags.replace(/[gy]/g, '') + 'g');
  if (s === '') return limit === 0 || r.test(s) ? [] : [ s ];
  let last = 0;
  for (const m of find(r, s)) {
    if (m.index >= s.length || m[0] === '' && m.index === last) continue;
    out.push(s.slice(last, m.index), ...[ ...m ].slice(1));
    last = m.index + m[0].length;
  }
  out.push(s.slice(last));
  return out.slice(0, limit);
};

const functions = {
  same: x => x, empty: () => '', upper: x => x.toUpperCase(), wide: x => 'μ' + x, twice: (x, a) => x + a, all: (...args) => '[' + text(args.length > 14 ? args.slice(0, 13) : args.map(a => typeof a === 'string' && a.length > 99 ? a.length : a)) + ']',
  number: () => 7, nothing: () => {}, object: x => ({ toString: () => '<' + x + '>' }), place: (...args) => args.find(a => typeof a === 'number'), text: '$&', array: x => [ x, 1 ], null: () => null
};
for (const name in regexps) for (const s of texts) {
  const re = regexps[name], what = name + ' in ' + text(s.slice(0, 40));
  for (const how in functions) {
    const f = functions[how];
    if (typeof f !== 'function' || s.length > 999 && how !== 'wide' && how !== 'twice') continue;
    re.lastIndex = 0;
    same(s.replace(re, f), replaceSlowly(re, s, f), what + ' replaced by ' + how);
    same(re.lastIndex, re.sticky && !re.global && find(re, s)[0] ? find(re, s)[0][0].length : 0, what + ', lastIndex after replace');
  }
  re.lastIndex = 0;
  const found = find(re, s);
  same(re.global ? s.match(re) : (s.match(re) ?? [ null ])[0], re.global ? found.length ? found.map(m => m[0]) : null : found.length ? found[0][0] : null, what + ' matched');
  if (!re.sticky) for (const limit of [ undefined, 0, 1, 2, 3, 7, 1000, 2 ** 32 - 1, -1 ]) same(s.split(re, limit), splitSlowly(re, s, limit === -1 ? undefined : limit), what + ' split, ' + limit);
}

// functions that search as well, change the regexp or throw
for (const re of [ regexps.pair, regexps['([a-z])(\\d)?/g'], regexps.bs, regexps['b/g'] ]) {
  const s = 'b1b2b', inner = 'b-b-b-b-b-b';
  same(s.replace(re, (x, ...rest) => '(' + inner.replace(re, y => y + rest.length) + ')' + 'b,b'.split(re).length + 'bb'.match(re).length), replaceSlowly(re, s, (x, ...rest) => '(' + replaceSlowly(re, inner, y => y + rest.length) + ')' + splitSlowly(re, 'b,b').length + find(re, 'bb').length), 'one in the other');
  const seen = [];
  same(s.replace(re, x => { seen.push(re.lastIndex); re.lastIndex = 3; return ''; }), replaceSlowly(re, s, () => ''), 'lastIndex set by the function');
  same(seen.slice(0, 2), [ 0, 3 ], 'lastIndex in the function');
  let calls = 0;
  try { s.replace(re, () => { if (++calls === 2) throw calls; return ''; }); calls = 'not thrown'; } catch (e) { same(e, 2, 'thrown'); }
  same(calls, 2, 'calls until it throws');
  try { s.replace(re, () => Symbol('x')); calls = 'not thrown'; } catch (e) { same(e instanceof TypeError, true, 'a symbol'); }
  same(calls, 2, 'a symbol throws');
}
{
  const re = new RegExp('(b)' + late, 'g');
  same('abab'.replace(re, x => { re.compile('a'); return '_'; }), 'a_a_', 'compiled by the function');
}

// kept arguments are not changed later
const kept = [];
'b1c2d'.replace(regexps['(?<first>[a-z])(?<second>\\d)?/g'], function (...args) { kept.push(args, arguments); return ''; });
same(kept.map(a => a[0] + a[1] + a[3] + a.length + a[5].first + a[5].second), [ 'b1b06b1', 'b1b06b1', 'c2c26c2', 'c2c26c2', 'dd46dundefined', 'dd46dundefined' ], 'kept arguments');

// texts instead of regexps
for (const search of [ 'b', 'bc', '', 'λ', 'none', ', ', 'bλbλ' ]) for (const s of texts) for (const how in functions) {
  const f = functions[how], at = [], what = text(search) + ' in ' + text(s.slice(0, 40)) + ' replaced by ' + how;
  if (typeof f !== 'function' || s.length > 999 && how !== 'wide') continue;
  for (let i = s.indexOf(search); i !== -1 && at.at(-1) !== i; i = s.indexOf(search, i + (search.length || 1))) at.push(i);
  const slow = places => {
    let out = '', last = 0;
    for (const i of places) {
      out += s.slice(last, i) + String(f(search, i, s));
      last = i + search.length;
    }
    return out + s.slice(last);
  };
  same(s.replace(search, f), slow(at.slice(0, 1)), what);
  same(s.replaceAll(search, f), slow(at), what + ', all');
}

// many rounds: what is collected in between
let sum = 0;
for (let i = 0; i < 2000; i++) {
  const s = ('b' + i % 10 + ' ').repeat(i % 60);
  sum += s.replace(regexps.pair, (x, a, b) => b + a + x + i).length + s.replace(regexps['(?<first>[a-z])(?<second>\\d)?/g'], (...a) => a.at(-1).first + a[1]).length + s.split(regexps.comma).length + s.split(regexps['(\\w)\\1/gi']).length + (s.match(regexps.some) ?? '').length;
}
same(sum, 734105, 'many rounds');
console.log('ok');
