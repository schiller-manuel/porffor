
// String.fromCodePoint gives the text of its code points: as narrow as they allow, pairs above 0xffff,
// and it refuses what is no code point, each one before it looks at the next

const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const units = s => `${typeof s} ${Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16)).join()}`;
const tried = f => { try { return units(f()); } catch (e) { return `${e.name}: ${e.message}`; } };

let failed = 0;
const check = (name, got, want) => {
  if (got === want) return;
  failed++;
  console.log(`${name}: ${got}, expected ${want}`);
};

// numbers of all kinds: known, known to be a number, not known at all
const one = c => String.fromCodePoint(c);
const whole = c => String.fromCodePoint(c | 0);
const points = [
  [ 0, '0' ], [ -0, '0' ], [ 0x41, '41' ], [ 0x7f, '7f' ], [ 0x80, '80' ], [ 0xff, 'ff' ], [ 0x100, '100' ], [ 0xd7ff, 'd7ff' ], [ 0xd83d, 'd83d' ], [ 0xdc00, 'dc00' ],
  [ 0xffff, 'ffff' ], [ 0x10000, 'd800,dc00' ], [ 0x1f600, 'd83d,de00' ], [ 0x10ffff, 'dbff,dfff' ]
];
for (const [ c, want ] of points) {
  check(`${c}`, units(one(c)), 'string ' + want);
  check(`${c} as an integer`, units(whole(c)), 'string ' + want);
  check(`${c} unknown`, units(String.fromCodePoint(any(c))), 'string ' + want);
  check(`${c} by an unknown function`, units(any(one)(c)), 'string ' + want);
  check(`${c} between others`, units(String.fromCodePoint(0x61, c, 0xe9)), `string 61,${want},e9`);
  check(`${c} in a list`, units(String.fromCodePoint(...[ 0x61, c ])), `string 61,${want}`);
}

for (const c of [ -1, 1.5, NaN, Infinity, -Infinity, 0x110000, 2 ** 32 + 65, -0.5, 1e21 ]) {
  const want = `RangeError: Invalid code point ${c}`;
  check(`${c}`, tried(() => one(c)), want);
  check(`${c} unknown`, tried(() => String.fromCodePoint(any(c))), want);
  check(`${c} between others`, tried(() => String.fromCodePoint(65, c, -3)), want);
  check(`${c} in a list`, tried(() => String.fromCodePoint(...[ 65, c, -3 ])), want);
}
check('negative integer', tried(() => whole(-7)), 'RangeError: Invalid code point -7');
check('large integer', tried(() => whole(0x7fffffff)), 'RangeError: Invalid code point 2147483647');

// written out, so that they are known while compiling
check('-1', tried(() => String.fromCodePoint(-1)), 'RangeError: Invalid code point -1');
check('1.5', tried(() => String.fromCodePoint(65, 1.5)), 'RangeError: Invalid code point 1.5');
check('0x110000', tried(() => String.fromCodePoint(0x110000)), 'RangeError: Invalid code point 1114112');
check('several', tried(() => String.fromCodePoint(65, 0x1f600, 0xe9)), 'string 41,d83d,de00,e9');
check('none', tried(() => String.fromCodePoint()), 'string ');

// what isn't a number gets one
check('undefined', tried(() => String.fromCodePoint(undefined)), 'RangeError: Invalid code point NaN');
check('null', tried(() => String.fromCodePoint(null)), 'string 0');
check('true', tried(() => String.fromCodePoint(true)), 'string 1');
check('text', tried(() => String.fromCodePoint('0x41')), 'string 41');
check('other text', tried(() => String.fromCodePoint(never() ? '1' : 'x')), 'RangeError: Invalid code point NaN');
check('maybe undefined', tried(() => String.fromCodePoint(never() ? 65 : undefined)), 'RangeError: Invalid code point NaN');
check('maybe null', tried(() => String.fromCodePoint(never() ? 65 : null)), 'string 0');
check('list', tried(() => String.fromCodePoint([ 66 ])), 'string 42');
check('object', tried(() => String.fromCodePoint({})), 'RangeError: Invalid code point NaN');
check('symbol', tried(() => String.fromCodePoint(Symbol('s'))), 'TypeError: Cannot convert a Symbol value to a number');
check('maybe a symbol', tried(() => String.fromCodePoint(never() ? 65 : Symbol('s'))), 'TypeError: Cannot convert a Symbol value to a number');

let asked = '';
const log = (n, v) => ({ valueOf() { asked += n; return v; } });
const order = (name, f, got, want) => { asked = ''; check(name, tried(f), got); check(name + ', asked', asked, want); };
order('two objects', () => String.fromCodePoint(log('a', 65), log('b', 66)), 'string 41,42', 'ab');
order('the first is bad', () => String.fromCodePoint(log('a', -1), log('b', 66)), 'RangeError: Invalid code point -1', 'a');
order('the second is bad', () => String.fromCodePoint(log('a', 65), log('b', 1.5), log('c', 1)), 'RangeError: Invalid code point 1.5', 'ab');
order('bad before an object', () => String.fromCodePoint(-1, log('a', 1)), 'RangeError: Invalid code point -1', '');
order('bad before an unknown object', () => String.fromCodePoint(any(-1), any(log('a', 1))), 'RangeError: Invalid code point -1', '');
order('bad in front of a bad text', () => String.fromCodePoint(2.5, never() ? 1 : 'x'), 'RangeError: Invalid code point 2.5', '');

// nobody reads the text: refused all the same
const unread = c => { try { String.fromCodePoint(c); return 'taken'; } catch (e) { return e.name; } };
check('unread', [ 65, 0x1f600, -5, 2.5, NaN ].map(unread).join(), 'taken,taken,RangeError,RangeError,RangeError');

// the text is only looked at
const kind = c => {
  const s = String.fromCodePoint(c);
  switch (s) {
    case 'a': return 1;
    case '\u20ac': return 2;
    case '\u{1f600}': return 3;
    case '\ud83d': return 4;
  }
  return s < 'a' ? 5 : s.length + 10;
};
check('switch', [ 0x61, 0x20ac, 0x1f600, 0xd83d, 0x40, 0x62, 0x1f601, 0xffff ].map(kind).join(), '1,2,3,4,5,11,12,11');
const same = (c, d) => String.fromCodePoint(c) === String.fromCodePoint(d);
const below = (c, d) => String.fromCodePoint(c) < String.fromCodePoint(d);
check('same', [ same(65, 65), same(0x1f600, 0x1f600), same(0x1f600, 0x1f601), same(0xd83d, 0x1f600), same(0xe9, 0xe9) ].join(), 'true,true,false,false,true');
check('below', [ below(65, 66), below(0xffff, 0x10000), below(0xd83d, 0x1f600), below(0xe000, 0x1f600), below(0x1f600, 0x1f600) ].join(), 'true,false,true,false,false');
const facts = c => { const s = String.fromCodePoint(c); return `${s.charCodeAt(0)} ${s.codePointAt(0)} ${s.length} ${s ? 'full' : 'empty'}`; };
check('facts', [ 0, 255, 0xffff, 0x10000 ].map(facts).join(), '0 0 1 full,255 255 1 full,65535 65535 1 full,55296 65536 2 full');

// appended, one by one
const text = (from, to) => { let s = ''; for (let i = from; i < to; i++) s += String.fromCodePoint(i); return s; };
check('narrow', text(0x41, 0x47), 'ABCDEF');
check('across 0xff', text(0xfd, 0x102), '\xfd\xfe\xff\u0100\u0101');
check('across 0xffff', text(0xfffe, 0x10002), '\ufffe\uffff\u{10000}\u{10001}');
const field = { s: '', add(c) { this.s += String.fromCodePoint(c); } };
for (const c of [ 104, 0xe9, 0x20ac, 0x1f600, 33 ]) field.add(c);
check('a property', field.s, 'h\xe9\u20ac\u{1f600}!');

// as names and keys they are those written out
const keys = {};
for (const c of [ 97, 228, 0x20ac, 0x1f600, 49 ]) keys[String.fromCodePoint(c)] = c;
check('names', [ keys.a, keys['\xe4'], keys['\u20ac'], keys['\u{1f600}'], keys[1], Object.keys(keys).join('') ].join(), '97,228,8364,128512,49,1a\xe4\u20ac\u{1f600}');
check('keys', new Map([ [ String.fromCodePoint(228), 1 ] ]).get('\xe4') + new Set([ String.fromCodePoint(any(228)), String.fromCodePoint(228, 228), '\xe4', '\xe4\xe4' ]).size, 3);

const { fromCodePoint } = String;
check('taken out', units(fromCodePoint(0x1f600, 65)), 'string d83d,de00,41');
check('apply', units(String.fromCodePoint.apply(null, [ 72, 228 ])), 'string 48,e4');
check('call', units(String.fromCodePoint.call(undefined, 72)), 'string 48');

if (failed) throw new Error(`${failed} failed`);
console.log('fine');
