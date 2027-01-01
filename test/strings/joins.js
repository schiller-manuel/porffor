// texts put together with + and in template literals, checked char by char against their parts
const show = s => s.length > 60 ? s.slice(0, 60) + '... ' + s.length : s;
const kept = [];
function check(got, parts, what) {
  let at = 0;
  for (const part of parts) {
    for (let i = 0; i < part.length; i++, at++) {
      if (got.charCodeAt(at) !== part.charCodeAt(i)) throw new Error(what + ': char ' + at + ' of ' + show(got));
    }
  }
  if (got.length !== at) throw new Error(what + ': length ' + got.length + ', not ' + at);
}
const same = (got, wanted, what) => {
  if (got !== wanted) throw new Error(what + ': ' + show(String(got)) + ', not ' + show(String(wanted)));
};

const make = (n, from, step) => {
  const list = [];
  for (let i = 0; i < n; i++) list.push(from + i * step % 90);
  return String.fromCharCode.apply(null, list);
};
const LENGTHS = [ 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 15, 16, 17, 20, 31, 32, 33, 47, 64, 100, 120, 124, 125, 126, 127, 128, 200, 235, 236, 237, 244, 248, 251, 252, 253, 300, 1000 ];
const narrow = LENGTHS.map(n => make(n, 33, 7)), wide = LENGTHS.map(n => make(n, 0x3b1, 11));

const add = (a, b) => a + b;
const three = (a, b, c) => a + b + c;
const template = (a, b) => `<${a}/${b}>`;
const plain = (a, b) => `${a}${b}`;
const long = (a, b) => `${a}, ${b}; ${a} ${b}${a}!`;

for (const as of [ narrow, wide ]) {
  for (const bs of [ narrow, wide ]) {
    for (const a of as) {
      for (const b of bs) {
        const what = a.length + ' + ' + b.length;
        const sum = add(a, b);
        check(sum, [ a, b ], what);
        check(three(a, '\n', b), [ a, '\n', b ], what);
        check(template(a, b), [ '<', a, '/', b, '>' ], what);
        check(plain(a, b), [ a, b ], what);
        if (a.length < 40 && b.length < 40) {
          check(long(a, b), [ a, ', ', b, '; ', a, ' ', b, a, '!' ], what);
          kept.push(sum, a, b);
        }
      }
    }
  }
}
// what was made first is still whole
for (let i = 0; i < kept.length; i += 3) check(kept[i], [ kept[i + 1], kept[i + 2] ], 'kept ' + i);

const NUMBERS = [
  [ 0, '0' ], [ -0, '0' ], [ 7, '7' ], [ 10, '10' ], [ 99, '99' ], [ 100, '100' ], [ 12345, '12345' ], [ 999999999, '999999999' ],
  [ 1000000000, '1000000000' ], [ 4294967295, '4294967295' ], [ 4294967296, '4294967296' ], [ 9007199254740991, '9007199254740991' ],
  [ 9007199254740992, '9007199254740992' ], [ 123456789012345680000, '123456789012345680000' ], [ 1e21, '1e+21' ],
  [ -1, '-1' ], [ -100, '-100' ], [ -4294967296, '-4294967296' ], [ 0.5, '0.5' ], [ -0.25, '-0.25' ], [ 123.456, '123.456' ],
  [ 1e-7, '1e-7' ], [ 1.7976931348623157e308, '1.7976931348623157e+308' ], [ -1.2345678901234567e-100, '-1.2345678901234567e-100' ],
  [ NaN, 'NaN' ], [ Infinity, 'Infinity' ], [ -Infinity, '-Infinity' ]
];
const OTHERS = [ [ true, 'true' ], [ false, 'false' ], [ null, 'null' ], [ undefined, 'undefined' ] ];
for (const [ value, text ] of NUMBERS.concat(OTHERS)) {
  for (const texts of [ narrow, wide ]) {
    for (const t of texts) {
      if (t.length > 260) continue;
      const what = t.length + ' and ' + text;
      check(add(t, value), [ t, text ], what);
      check(add(value, t), [ text, t ], what);
      check(template(t, value), [ '<', t, '/', text, '>' ], what);
      check(template(value, t), [ '<', text, '/', t, '>' ], what);
      check(three(t, value, t), [ t, text, t ], what);
    }
  }
  for (const [ other, otherText ] of NUMBERS) check(plain(value, other), [ text, otherText ], text + ' and ' + otherText);
}
// more digits than fit next to each other
const third = n => n / 3;
const d = [ 1, 2, 4, 5, 7, 8, 10, 11, 13, 14, 16, 17, 19 ].map(third), texts = d.map(String);
const row = d => `${d[0]} ${d[1]} ${d[2]} ${d[3]} ${d[4]} ${d[5]} ${d[6]} ${d[7]} ${d[8]} ${d[9]} ${d[10]} ${d[11]} ${d[12]}`;
same(row(d), texts.join(' '), 'decimals');
same(row(d.map(x => -x)), texts.map(x => '-' + x).join(' '), 'negative decimals');
same(row([ 'ä€', ...d.slice(1) ]), [ 'ä€', ...texts.slice(1) ].join(' '), 'decimals and two-byte text');

// texts of the program itself and single chars
const letters = 'abcdefghijklmnopqrstuvwxyz';
for (let i = 0; i < letters.length; i++) {
  same(letters[i] + letters[25 - i], String.fromCharCode(97 + i, 122 - i), 'two letters');
  same('x' + letters[i], String.fromCharCode(120, 97 + i), 'x and a letter');
  same(`${letters[i]}`, String.fromCharCode(97 + i), 'one letter');
}
same('' + '', '', 'nothing');
const nothing = '';
for (const t of [ '', 'a', 'four', 'ninechars', letters, wide[3] ]) {
  check(three(nothing, t, nothing), [ t ], 'nothing around ' + t);
  check(three(t, nothing, t), [ t, t ], 'nothing in between ' + t);
  check(template(nothing, t), [ '<', '/', t, '>' ], 'nothing first ' + t);
  check(long(nothing, t), [ ', ', t, ';  ', t, '!' ], 'nothing in a long one ' + t);
  check(three(nothing, 5, t), [ '5', t ], 'nothing and a number ' + t);
}
same(add('', 5), '5', 'nothing and a number');
same(add(5, ''), '5', 'a number and nothing');
same(add('', wide[3]), wide[3], 'nothing and two-byte text');
same(add(wide[3], ''), wide[3], 'two-byte text and nothing');

// a text that still grows
let growing = '';
const before = [];
for (let i = 0; i < 300; i++) {
  growing += letters[i % 26];
  const more = growing + '|' + i;
  before.push(more, `${i}:${growing}`);
  growing += '-';
}
for (let i = 0; i < 300; i++) {
  const a = before[i * 2], b = before[i * 2 + 1], n = i * 2 + 1;
  if (a.length !== n + 1 + String(i).length || a.slice(0, n) !== growing.slice(0, n) || a.slice(n) !== '|' + i) throw new Error('growing ' + i);
  if (b !== i + ':' + growing.slice(0, n)) throw new Error('growing in a template ' + i);
}

// conversions run in order, whatever they do
const log = [];
let outer = '';
const thing = (name, hint) => ({
  [Symbol.toPrimitive](got) {
    log.push(name + ' ' + got);
    outer += name;
    for (let i = 0; i < 50; i++) kept.push(name + i + letters);
    return hint === 'number' ? 42 : hint === 'wide' ? '€' + name : name;
  }
});
same(add(thing('a'), thing('b')), 'ab', 'two objects');
same(add('x', thing('c', 'number')), 'x42', 'text and object');
same(add(thing('d', 'number'), 1), 43, 'object and number');
same(template(thing('e'), thing('f', 'wide')), '<e/€f>', 'objects in a template');
same(three('1', thing('g', 'number'), thing('h')), '142h', 'three parts');
same(log.join(), 'a default,b default,c default,d default,e string,f string,g default,h default', 'order');
same(outer, 'abcdefgh', 'outer');
const both = { toString: () => 'text', valueOf: () => 7 };
same(add(both, ''), '7', 'valueOf');
same(`${both}`, 'text', 'toString');
same(add([ 1, [ 2, 3 ] ], '!'), '1,2,3!', 'array');
same(`${[ 'ä', null, 4 ]}`, 'ä,,4', 'array in a template');

for (const f of [ () => add('a', Symbol('s')), () => add(Symbol('s'), 'a'), () => template('a', Symbol('s')) ]) {
  let error;
  try { f(); } catch (e) { error = e; }
  if (!(error instanceof TypeError)) throw new Error('a symbol became text');
}
console.log('ok');
