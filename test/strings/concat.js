// string + and template literals are built in one step, numbers go straight into the result
function check(name, actual, expected) {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}

// hides the type from the compiler
const any = x => [ x ][0];

const log = [];
const logged = f => { log.length = 0; const r = f(); return r + ' [' + log.join() + ']'; };
const ev = (name, v) => { log.push(name); return v; };
const ob = (name, v) => ({
  valueOf() { log.push(name + '.valueOf'); return v; },
  toString() { log.push(name + '.toString'); return 'S' + name; }
});
const throwsAfter = (f, steps) => {
  log.length = 0;
  let type = 'nothing';
  try { f(); } catch (e) { type = e.constructor.name; }
  check('throws after ' + steps, type + ' ' + log.join(), 'TypeError ' + steps);
};

const wide = '\u2713';
const texts = [
  [ 0, '0' ], [ -0, '0' ], [ -5, '-5' ], [ 99, '99' ], [ 100, '100' ], [ 1234567890123, '1234567890123' ], [ 2 ** 53, '9007199254740992' ],
  [ 1e21, '1e+21' ], [ 1e-7, '1e-7' ], [ 0.1 + 0.2, '0.30000000000000004' ], [ -1.7976931348623157e308, '-1.7976931348623157e+308' ],
  [ NaN, 'NaN' ], [ -Infinity, '-Infinity' ], [ true, 'true' ], [ undefined, 'undefined' ], [ null, 'null' ],
  [ 'str', 'str' ], [ '', '' ], [ 'w\u00efde' + wide, 'w\u00efde' + wide ], [ [ 1, [ 2, 3 ], null ], '1,2,3,' ], [ { a: 1 }, '[object Object]' ],
  [ new String('so'), 'so' ], [ 12345678901234567890n, '12345678901234567890' ], [ -7n, '-7' ]
];
for (const [ v, text ] of texts) {
  const s = JSON.stringify(text);
  check('before ' + s, 'x' + v, [ 'x', text ].join(''));
  check('after ' + s, v + 'x', [ text, 'x' ].join(''));
  check('both sides ' + s, v + 'x' + v + v, [ text, 'x', text, text ].join(''));
  check('wide ' + s, wide + v + wide + v, [ wide, text, wide, text ].join(''));
  check('empty ' + s, '' + v, text);
  check('length ' + s, (v + '').length, text.length);
  check('unknown types ' + s, any('q') + any(v), [ 'q', text ].join(''));
  check('template ' + s, `<${v}|${any(v)}${wide}>`, [ '<', text, '|', text, wide, '>' ].join(''));
}
check('numbers before the string', any(1) + any(2) + 'x' + any(1) + any(2), '3x12');
// more digits than the buffer for them holds
const long = any(-1.2345678901234567e-100);
check('many numbers', long + '' + long + long + long + long + long + long + long + long + long, '-1.2345678901234567e-100'.repeat(10));

// the first two operands are evaluated before they convert, later ones convert one by one
check('order 1', logged(() => ev(1, ob('a', 1)) + ev(2, 'str') + ev(3, ob('c', 3)) + ev(4, ob('d', 'x'))), '1str3x [1,2,a.valueOf,3,c.valueOf,4,d.valueOf]');
check('order 2', logged(() => ev(1, ob('a', 1)) + ev(2, ob('b', 2)) + ev(3, 'str') + ev(4, ob('d', 'x'))), '3strx [1,2,a.valueOf,b.valueOf,3,4,d.valueOf]');
check('order in templates', logged(() => `${ev(1, ob('a', 1))}-${ev(2, 5)}-${ev(3, ob('b', 2))}`), 'Sa-5-Sb [1,a.toString,2,3,b.toString]');
check('hint', 'a' + { [Symbol.toPrimitive]: h => h } + any({ [Symbol.toPrimitive]: h => h }) + `${{ [Symbol.toPrimitive]: h => h }}`, 'adefaultdefaultstring');
throwsAfter(() => 'x' + ev(1, Symbol('a')) + ev(2, 1), '1');
throwsAfter(() => ev(1, Symbol('a')) + 'x' + ev(2, 1), '1');
throwsAfter(() => 'x' + ev(1, 1) + ev(2, any(Symbol('b'))) + ev(3, 1), '1,2');
throwsAfter(() => `${ev(1, 1)}${ev(2, any(Symbol('b')))}${ev(3, 1)}`, '1,2');
throwsAfter(() => 'x' + ev(1, { valueOf: () => ({}), toString: () => ({}) }) + ev(2, 1), '1');

// later operands change variables that were already read
let k = any(1);
const bump = () => { k = 'changed'; return 2; };
check('changed by a call', k + '|' + bump() + '|' + k, '1|2|changed');
k = any('q');
check('changed by converting', k + '|' + { toString() { k = 'new'; return 'evil'; } } + '|' + k, 'q|evil|new');
k = any(1);
check('changed in a template', `${k}|${bump()}|${k}`, '1|2|changed');

// strings that were read stay as they are while the variable grows
let text = '', parts = [];
for (let i = 0; i < 200; i++) {
  text += i;
  parts.push(text, `${text}!`, text + '?' + i);
  text += i % 50 ? '.' : wide;
}
for (let i = 0, want = ''; i < 200; i++) {
  want = [ want, i ].join('');
  check('kept ' + i, parts[i * 3], want);
  check('kept template ' + i, parts[i * 3 + 1], [ want, '!' ].join(''));
  check('kept sum ' + i, parts[i * 3 + 2], [ want, '?', i ].join(''));
  want = [ want, i % 50 ? '.' : wide ].join('');
}
let twice = any('ab');
for (let i = 0; i < 12; i++) twice += twice;
check('appended to itself', twice, 'ab'.repeat(4096));

console.log('ok');
