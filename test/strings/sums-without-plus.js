// booleans as parts of texts, and texts put together by concat and by String.fromCharCode with several codes
const cut = String(Date.now()).slice(99); // empty, but not known while compiling
const num = x => Number(cut + x);
const fail = [];
const units = s => { const r = []; for (let i = 0; i < s.length; i++) r.push(s.charCodeAt(i)); return r.join(); };
const same = (what, got, want) => { if (got !== want && fail.length < 20) fail.push(`${what}: ${units(String(got)).slice(0, 200)}, not ${units(want).slice(0, 200)}`); };
const thrown = f => { try { f(); } catch (e) { return e.name; } return 'nothing'; };
const letters = 'abcdefghijklmnopqrstuvwxyz'.repeat(600) + cut, others = 'aä☃→日'.repeat(200) + cut;

// booleans, next to texts of each length: what they write behind their own end isn't seen
const kept = [], wanted = [];
const keep = (got, want) => { kept.push(got); wanted.push(want); };
const bools = (a, b, n) => {
  const yes = a < b, no = a > b, x = letters.slice(0, n), w = others.slice(0, n);
  const t = yes ? 'true' : 'false', f = no ? 'true' : 'false';
  keep(String(yes), t);
  keep(`${no}`, f);
  keep('' + yes, t);
  keep(no + '', f);
  keep(`${yes}${no}`, [ t, f ].join(''));
  keep(x + yes, [ x, t ].join(''));
  keep(no + x, [ f, x ].join(''));
  keep(`<${x}>${yes},${no}</${x}>`, [ '<', x, '>', t, ',', f, '</', x, '>' ].join(''));
  keep(`${w}${yes}`, [ w, t ].join(''));
  keep(`${no}:${w}:${!yes}:${!no}`, [ f, ':', w, ':', yes ? 'false' : 'true', ':', no ? 'false' : 'true' ].join(''));
  keep(`${n}${a === b}${n & 7}`, [ String(n), a === b ? 'true' : 'false', String(n & 7) ].join(''));
  // just below and above 16, 32 and 48 bytes of memory
  keep(`1234567${yes}`, [ '1234567', t ].join(''));
  keep(`12345678${no}`, [ '12345678', f ].join(''));
  keep(`${no}-${yes}-${no}-${yes}-123`, [ f, t, f, t, '123' ].join('-'));
  keep(`${no}1234567${no}1234567`, [ f, '1234567', f, '1234567' ].join(''));
  keep(`12345678901234567890123${no}123456789012${yes}`, [ '12345678901234567890123', f, '123456789012', t ].join(''));
  let grown = '', rest = '';
  for (let i = 0; i < 9; i++) { grown += i % 3 > a; grown += ','; rest = [ rest, i % 3 > a ? 'true' : 'false', ',' ].join(''); }
  keep(grown, rest);
};
for (const n of [ 0, 1, 2, 3, 4, 7, 8, 11, 12, 15, 16, 17, 27, 28, 31, 60, 235, 244, 247, 248, 249, 252, 253, 300, 1000 ]) for (const [ a, b ] of [ [ 0, 1 ], [ 1, 0 ], [ 1, 1 ] ]) bools(num(a), num(b), n);
kept.forEach((x, i) => same('booleans ' + i, x, wanted[i]));
// and what may be something else as well
const some = [ true, false, undefined, null, 1, 'x' + cut ];
const mixed = some.map((x, i) => `${some[(i + num(1)) % 6]}|${i % 2 ? x : i > 2}|${i > 3 || undefined}|${i > 3 && null}`);
same('not only booleans', mixed.join(' '), 'false|false|undefined|false undefined|false|undefined|false null|false|undefined|false 1|null|undefined|false x|true|true|null true|x|true|null');
same('a list of them', [ 1, 2, 3 ].map(num).map(x => x > 1).map(String).join(), 'false,true,true');
const facts = { on: num(1) > 0, off: num(1) > 2 };
facts.both = facts.on && facts.off;
same('in fields', `${facts.on} ${facts.off} ${facts.both} ${facts.none}`, 'true false false undefined');

// concat: each of its values becomes a text, one after the other
const order = [], told = (name, x) => ({ toString() { order.push(name); return x; } });
const word = 'word' + cut, wide = '☃' + cut, empty = '' + cut;
same('without anything', word.concat(), 'word');
same('with nothing', word.concat(''), 'word');
same('to nothing', ''.concat(word) + ''.concat('', word, '') + ''.concat('') + ''.concat(), 'wordword');
same('with empty ones', empty.concat(empty, '', empty), '');
same('of other kinds', word.concat(num(5), num(2.5), num(1) > 0, null, undefined, num(-0)), 'word52.5truenullundefined0');
same('wide', word.concat('-', wide, num(7)), 'word-☃7');
same('wide first', wide.concat(word, word[num(1)], word.slice(1, 3)), '☃wordoor');
same('in order', word.concat(told('a', 'A'), num(1), told('b', '☃'), told('c', '')), 'wordA1☃');
same('their order', order.join(), 'a,b,c');
same('a list', word.concat([ 1, [ 2, 3 ] ], {}), 'word1,2,3[object Object]');
same('of a number', String.prototype.concat.call(num(12), num(3)), '123');
same('of nothing', thrown(() => String.prototype.concat.call(num(1) > 0 ? null : word, 'x')), 'TypeError');
same('a symbol', thrown(() => word.concat('x', num(1) > 0 ? Symbol('s') : word)), 'TypeError');
same('undefined at a place', word.concat(word[num(9)], word.charAt(num(9)), word[num(3)]), 'wordundefinedd');
for (const n of [ 0, 5, 16, 100, 252, 253, 4000, 9000 ].map(num)) {
  const x = letters.slice(0, n), y = letters.slice(3, 3 + n);
  same('long ones', x.concat(y), [ x, y ].join(''));
  same('long ones with a number', x.concat(n, '/', y), [ x, String(n), '/', y ].join(''));
  let t = cut;
  for (let i = 0; i < 5; i++) t = t.concat(x, i);
  same('added to', t, [ x, 0, x, 1, x, 2, x, 3, x, 4 ].join(''));
}

// codes
const code = String.fromCharCode, all = (...list) => list.map(x => x & 65535).join();
for (const c of [ 0, 65, 127, 128, 255, 256, 0x436, 0xd83d, 0xffff, 65536 + 65, -1, 2 ** 32 + 66, -(2 ** 31) - 3 ].map(num)) {
  const low = c | 0;
  same('two', units(code(c, 66)), all(low, 66));
  same('two, the other first', units(code(66, c)), all(66, low));
  same('whole ones', units(code(low, low + 1, low >>> 1)), all(low, low + 1, low >>> 1));
  same('many', units(code(c, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, c, 18, 19)), all(low, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, low, 18, 19));
  same('as a part', units(`<${code(c, 62)}>`), all(60, low, 62, 62));
}
// of bytes and of two-byte units, as long as their places in memory or a little shorter. they are looked at later
const texts = [], codes = [];
const hold = (got, ...list) => { texts.push(got); codes.push(list.join()); };
for (let k = 0; k < 8; k++) for (const last of [ 90, 0x2603 ].map(num)) {
  const a = num(65 + k), b = num(97 + k);
  hold(code(a, last), a, last);
  hold(code(a, b, last, a), a, b, last, a);
  hold(code(last, a, b, a, b), last, a, b, a, b);
  hold(code(a, b, a, b, a, last), a, b, a, b, a, last);
  hold(code(a, b, last, b, a, b, a), a, b, last, b, a, b, a);
  hold(code(a, b, a, b, a, b, a, b, a, b, a, last), a, b, a, b, a, b, a, b, a, b, a, last);
  hold(code(a, b, a, b, a, b, a, b, a, b, a, b, last), a, b, a, b, a, b, a, b, a, b, a, b, last);
  hold(code(a, b, a, b, a, b, a, b, a, b, a, b, a, last), a, b, a, b, a, b, a, b, a, b, a, b, a, last);
  hold(code(last, b, a, b, a, b, a, b, a, b, a, b, a, b, a), last, b, a, b, a, b, a, b, a, b, a, b, a, b, a);
}
texts.forEach((x, i) => same('held', units(x), codes[i]));
same('none', code(), '');
same('of other kinds', units(code(num(65.9), num(NaN), null, undefined, num(1) > 0, '66' + cut, num(-1.5), num(1e300), Infinity)), '65,0,0,0,1,66,65535,0,0');
order.length = 0;
const value = (name, x) => ({ valueOf() { order.push(name); return x; } });
same('objects', units(code(value('a', 65), num(66), value('b', 0x2603))), '65,66,9731');
same('their order', order.join(), 'a,b');
same('a symbol', thrown(() => code(65, num(1) > 0 ? Symbol('s') : 66)), 'TypeError');
same('a BigInt', thrown(() => code(65, num(1) > 0 ? 66n : 66)), 'TypeError');
// one of two halves
const pair = c => code(0xd800 + (c - 0x10000 >> 10), 0xdc00 + (c & 1023));
for (const c of [ 0x10000, 0x1f600, 0x1f6ff, 0x10ffff ].map(num)) same('a pair', pair(c), String.fromCodePoint(c));
let pairs = '';
for (let i = 0; i < 40; i++) pairs += pair(num(0x1f600) + i) + code(65 + i, 66);
same('in a loop', [ ...pairs ].map(x => x.codePointAt(0)).join(), Array.from({ length: 120 }, (_, i) => i % 3 === 0 ? 0x1f600 + i / 3 : i % 3 === 1 ? 65 + (i - 1) / 3 : 66).join());

if (fail.length) throw new Error(fail.join('\n'));
console.log('same');
