// cutting and searching text: every kind of position, texts with one and two bytes per character

let failed = 0;
const same = (actual, expected, what) => {
  if (Object.is(actual, expected)) return;
  failed++;
  console.log(`${what}: ${String(actual)}, expected ${String(expected)}`);
};

// the results of a method as one number, taken from Node
const group = (expected, what, f) => {
  let hash = 0;
  f(value => {
    const text = typeof value === 'string' ? `"${value}"` : String(value);
    for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) % 1000000007;
    hash = (hash * 31 + 10) % 1000000007;
  });
  same(hash, expected, what);
};

const positions = [
  undefined, 0, -0, 1, 2.9, -1, -1.5, -0.5, 0.5, 5, 6, 7, -6, -7, -100, 100, NaN, Infinity, -Infinity,
  2 ** 31, 2 ** 32, 2 ** 32 + 1, -(2 ** 31), -(2 ** 32), 1e300, '2', '-2', null, true, 'x', { valueOf: () => 3 }
];
const texts = [ 'abcdef', '', 'x', 'aéb', 'a€cdé€', '€', 'abcdefghijklmnopqrstuvwxyz0123456789' ];

const each = f => out => {
  for (const s of texts) for (const a of positions) f(out, s, a);
};
group(617429722, 'slice(a)', each((out, s, a) => out(s.slice(a))));
group(873260560, 'substring(a)', each((out, s, a) => out(s.substring(a))));
group(617429722, 'substr(a)', each((out, s, a) => out(s.substr(a))));
group(571185052, 'at', each((out, s, a) => out(s.at(a))));
group(704423926, 'charAt', each((out, s, a) => out(s.charAt(a))));
group(905163516, 'charCodeAt', each((out, s, a) => out(s.charCodeAt(a))));
group(776336254, 'codePointAt', each((out, s, a) => out(s.codePointAt(a))));
group(807440629, 'indexOf from', each((out, s, a) => out(s.indexOf('b', a))));
group(935088913, 'lastIndexOf from', each((out, s, a) => out(s.lastIndexOf('b', a))));
group(643990774, 'includes from', each((out, s, a) => out(s.includes('c', a))));
group(646878955, 'startsWith from', each((out, s, a) => out(s.startsWith('cd', a))));
group(187825368, 'endsWith to', each((out, s, a) => out(s.endsWith('cd', a))));

const pairs = f => out => {
  for (const s of texts) for (const a of positions) for (const b of positions) f(out, s, a, b);
};
group(811819057, 'slice(a, b)', pairs((out, s, a, b) => out(s.slice(a, b))));
group(521092874, 'substring(a, b)', pairs((out, s, a, b) => out(s.substring(a, b))));
group(237314528, 'substr(a, b)', pairs((out, s, a, b) => out(s.substr(a, b))));

const searched = [ 'abcabcabd', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaab', 'xyz', '', 'a', 'é€é', 'éaé', 'mississippi river mississippi', 'mississippi river € mississippi' ];
const wanted = [ '', 'a', 'b', 'abd', 'abcabcabd', 'abcabcabdx', 'ab', 'aab', 'z', 'xyz', 'issip', 'é', '€', '€é', 'éa', 'ri', 'undefined', 'river mississippi', 'river € mississippi' ];
const search = f => out => {
  for (const s of searched) for (const q of wanted) for (const p of [ undefined, 0, 1, 3, 5, 20, 100 ]) f(out, s, q, p);
};
group(954589835, 'indexOf', search((out, s, q, p) => out(s.indexOf(q, p))));
group(936687495, 'includes', search((out, s, q, p) => out(s.includes(q, p))));
group(886908404, 'lastIndexOf', search((out, s, q, p) => out(s.lastIndexOf(q, p))));
group(611135425, 'startsWith', search((out, s, q, p) => out(s.startsWith(q, p))));
group(244288059, 'endsWith', search((out, s, q, p) => out(s.endsWith(q, p))));

// the same text, once with one and once with two bytes per character
const wide = '€'.slice(1) + '€abc'.slice(1), narrow = 'abc';
same(narrow.startsWith(wide), true, 'one byte starts with two bytes');
same(wide.startsWith(narrow), true, 'two bytes start with one byte');
same('xabc'.endsWith(wide), true, 'one byte ends with two bytes');
same('xabcx'.indexOf(wide), 1, 'two bytes in one byte');
same('x€abc'.indexOf(narrow), 2, 'one byte in two bytes');
same('x'.repeat(40) + wide === 'x'.repeat(40) + narrow, true, 'joined');
same('abcdefghijklmnopqrstuvwxyz'.startsWith('€abcdefghijklmnopqrstuvwxy'.slice(1)), true, 'longer than 16');

// what is searched can be anything
same('a1b'.indexOf(1), 1, 'a number');
same('xundefined'.indexOf(undefined), 1, 'undefined');
same('xnull'.endsWith(null), true, 'null');
same('true!'.startsWith(true), true, 'a boolean');
same('a,b'.includes([ 'a', 'b' ]), true, 'an array');
same('12n'.startsWith(12n), true, 'a BigInt');
same('object: own'.indexOf({ toString: () => 'own' }), 8, 'an object');
same('x/a/'.indexOf(/a/), 1, 'a regular expression');
const loose = /a/;
loose[Symbol.match] = false;
same('/a/'.startsWith(loose), true, 'a regular expression that says it is none');

const throws = (f, what) => {
  let name = 'nothing';
  try { f(); } catch (e) { name = e.name; }
  same(name, 'TypeError', what);
};
throws(() => 'abc'.includes(/a/), 'includes(regex)');
throws(() => 'abc'.startsWith(/a/), 'startsWith(regex)');
throws(() => 'abc'.endsWith({ [Symbol.match]: true }), 'endsWith(like a regex)');
throws(() => 'abc'.slice(5n), 'slice(BigInt)');
throws(() => 'abc'.slice(Symbol()), 'slice(symbol)');
throws(() => 'abc'.indexOf('a', 1n), 'indexOf from a BigInt');
throws(() => 'abc'.indexOf(Symbol()), 'indexOf(symbol)');
throws(() => String.prototype.slice.call(null, 1), 'slice of null');
throws(() => String.prototype.startsWith.call(undefined, 1), 'startsWith of undefined');
same(String.prototype.slice.call(12345, 1, 3), '23', 'slice of a number');
same(String.prototype.indexOf.call(12345, 3), 2, 'indexOf in a number');
same(String.prototype.endsWith.call({ toString: () => 'own' }, 'wn'), true, 'endsWith of an object');

// conversions happen in order, once each
const order = [];
const log = (n, v) => ({ valueOf() { order.push(n); return v; }, toString() { order.push('s' + n); return String(v); } });
'abcdef'.slice(log(1, 1), log(2, 3));
'abcdef'.substring(log(3, 1), log(4, 3));
'abcdef'.substr(log(5, 1), log(6, 3));
'abcdef'.indexOf(log(7, 1), log(8, 3));
'abcdef'.includes(log(9, 1), log(10, 3));
'abcdef'.startsWith(log(11, 1), log(12, 3));
'abcdef'.endsWith(log(13, 1), log(14, 3));
same(order.join(), '1,2,3,4,5,6,s7,8,s9,10,s11,12,s13,14', 'order');

if (failed > 0) throw new Error(`${failed} failed`);
console.log('ok');
