// /literal/.test(x) makes no regexp unless something needs it
const check = (got, want, what) => {
  got = String(got);
  if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`);
};
const throws = (fn, error, what) => {
  try { fn(); } catch (e) {
    if (e instanceof error) return;
    throw new Error(`${what}: threw ${e}`);
  }
  throw new Error(`${what}: threw nothing`);
};

const inputs = [ 'ab', 'xab', 'AB', 'b\nab', '', 'a\u03a9b', '\u03a9ab', '1', 'null', '\ud83d\ude00' ];
const all = test => inputs.map(x => test(x) ? 1 : 0).join('');

for (let round = 0; round < 3; round++) {
  check(all(x => /ab/.test(x)), '1101001000', 'plain');
  check(all(x => /ab/i.test(x)), '1111001000', 'i');
  check(all(x => /^ab/.test(x)), '1000000000', 'start');
  check(all(x => /^ab/m.test(x)), '1001000000', 'm');
  check(all(x => /a.b/s.test(x)), '0000010000', 's');
  check(all(x => /ab/g.test(x)), '1101001000', 'g starts at 0');
  check(all(x => /ab/y.test(x)), '1000000000', 'y starts at 0');
  check(all(x => /ab/gy.test(x)), '1000000000', 'gy starts at 0');
  check(all(x => /ab/d.test(x)), '1101001000', 'd');
  check(all(x => /^.$/u.test(x)), '0000000101', 'u');
  check(all(x => /\u03a9/.test(x)), '0000011000', 'two-byte pattern');
  check(all(x => /[\u0370-\u03ff]b/i.test(x)), '0000010000', 'two-byte set, i');
  check(all(x => /\p{L}b/u.test(x)), '1101011000', 'interpreter');
  check(all(x => /[[a-c]--b]b/v.test(x)), '1101001000', 'interpreter, v');
  check(all(x => /(?<first>a)(?<second>b)/.test(x)), '1101001000', 'names');
  check(all(x => /(a)(b)(c)?(d)?(e)?(f)?(g)?(h)?(i)?(j)?(k)?/.test(x)), '1101001000', 'captures');
  check(all(x => /(?:)/.test(x)), '1111111111', 'empty');
}

check([ 1, 12, null, undefined, true, NaN, -0, 1e21, 5n, [ 1, 2 ], {} ].map(x => /^(?:1|null|undefined|true|NaN|0|1e\+21|5|1,2|\[object Object\])$/.test(x)), 'true,false,true,true,true,true,true,true,true,true,true', 'other values');
check(`${/undefined/.test()} ${/^b$/.test('b', 'c')} ${/^c$/.test(...[ 'c', 'd' ])} ${/^b$/?.test('b')} ${/^b$/.test?.('b')} ${/^b$/['test']('b')}`, 'true true true true true true', 'other calls');
throws(() => /a/.test(Symbol('a')), TypeError, 'symbol');

let calls = '';
const input = (text, also) => ({ toString() { calls += text; also?.(); return text; } });
check(`${/ab/.test(input('ab'))} ${/ab/.test(input('b', () => /(a)(b)(c)/.test('abc')))} ${calls}`, 'true false abb', 'toString');
check(/a/.test((calls += '-', calls += '+', 'a')) + calls, 'trueabb-+', 'argument with effects');
throws(() => /a/.test({ toString() { throw new RangeError('no'); } }), RangeError, 'toString throws');

const types = x => typeof /a/.test(x) + (/a/.test(x) === true) + (/a/.test(x) + 1) + JSON.stringify([ /a/.test(x) ]) + !/a/.test(x) + (/a/.test(x) && 'yes') + (/a/.test(x) ? 1 : 2);
check(types('a') + types('b'), 'booleantrue2[true]falseyes1booleanfalse1[false]truefalse2', 'a boolean');

const statics = () => [ RegExp.$1, RegExp.$2, RegExp.lastMatch, RegExp.leftContext, RegExp.rightContext, RegExp.input ].join('|');
check(/(b)(c)/.test('abcd') + statics(), 'trueb|c|bc|a|d|abcd', 'statics');
check(/(x)(c)/.test('xy') + statics(), 'falseb|c|bc|a|d|abcd', 'statics after no match');
check(/\d(\d)?/.test(7) + statics(), 'true||7|||7', 'statics of a number');
check(/(.)\u03a9/.test('ab\u03a9d') + statics(), 'trueb||b\u03a9|a|d|ab\u03a9d', 'statics of a two-byte string');
check(/(\p{L})(\d)/u.test('+a1-') + statics(), 'truea|1|a1|+|-|+a1-', 'statics from the interpreter');

// another exec is called with a new regexp every time
const exec = RegExp.prototype.exec;
const seen = [];
const name = 'exec';
const result = () => `${/(o)n/g.test('on')} ${/o/.test('p')}`;
check(result(), 'true false', 'before');
RegExp.prototype[name] = function (x) {
  seen.push(this);
  this.lastIndex = 1;
  return x === 'p' ? {} : null;
};
check(result() + result(), 'false truefalse true', 'other exec');
check(seen.map(x => `${x}${x.lastIndex}`) + new Set(seen).size, '/(o)n/g1,/o/1,/(o)n/g1,/o/14', 'its receivers');
RegExp.prototype[name] = () => 1;
throws(() => /a/.test('a'), TypeError, 'exec returns a number');
RegExp.prototype[name] = undefined;
check(result(), 'true false', 'no exec');
RegExp.prototype[name] = exec;
check(result(), 'true false', 'exec put back');
check(/a/.test(input('a', () => { RegExp.prototype[name] = () => null; })), 'false', 'exec changed by the argument');
RegExp.prototype[name] = exec;
check(/a/.test('a'), 'true', 'exec put back again');
