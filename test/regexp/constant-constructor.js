// RegExp called with constant strings is compiled like a literal, and must still be a call

const same = (a, b, what) => {
  if (a !== b) throw new Error(what + ': ' + String(a) + ' instead of ' + String(b));
};
const show = m => m === null ? 'null' : m.index + ':' + m.map(x => x === undefined ? '-' : x).join('|');
const throws = (fn, type, what) => {
  let e = null;
  try { fn(); } catch (x) { e = x; }
  if (e === null) throw new Error(what + ' did not throw');
  if (!(e instanceof type)) throw new Error(what + ' threw ' + e);
};

// matches, captures, flags
same(show(new RegExp('(\\d+)-(\\d+)').exec('on 12-34 or 5-6')), '3:12-34|12|34', 'captures');
same(show(new RegExp('(a)|(b)').exec('xb')), '1:b|-|b', 'unset capture');
same('a1b22c333'.replace(new RegExp('\\d+', 'g'), '#'), 'a#b#c#', 'replace with g');
same('AbaB'.match(new RegExp('ab', 'gi')).join(), 'Ab,aB', 'match with gi');
same(new RegExp('^b.c$', 'ms').test('a\nb\nc\nd'), true, 'flags m and s');
same(show(new RegExp('\\u{1F600}+', 'u').exec('a😀😀')), '1:😀😀', 'flag u');
same(show(new RegExp('😀').exec('a😀')), '1:😀', 'two units');
same(show(new RegExp('[\\p{L}--[a-c]]+', 'v').exec('abcdef')), '3:def', 'flag v');
same(show(new RegExp('\u00e9+').exec('caféé')), '3:éé', 'latin1 unit');

const named = new RegExp('(?<year>\\d{4})-(?<month>\\d\\d)', 'd').exec('in 2024-05');
same(named.groups.year + named.groups.month, '202405', 'named groups');
same(named.indices.groups.month.join(), '8,10', 'indices');

const sticky = new RegExp('a', 'y');
same(sticky.test('ba'), false, 'sticky at 0');
sticky.lastIndex = 1;
same(sticky.test('ba'), true, 'sticky at 1');
same(sticky.lastIndex, 2, 'lastIndex after a sticky match');

// the object
const slash = new RegExp('a/b\n[/]', 'gi');
same(slash.source, 'a\\/b\\n[/]', 'source');
same(slash.flags, 'gi', 'flags');
same(String(slash), '/a\\/b\\n[/]/gi', 'toString');
same(slash.test('xA/B\n/'), true, 'slash');
same(slash.lastIndex, 6, 'lastIndex');
same(new RegExp('').source, '(?:)', 'source of an empty pattern');
same(show(new RegExp('').exec('ab')), '0:', 'empty pattern');
same(new RegExp('a') instanceof RegExp, true, 'instanceof');
same(new RegExp('a').constructor, RegExp, 'constructor');
same(Object.getPrototypeOf(new RegExp('a')), RegExp.prototype, 'prototype');

// without new
same(show(RegExp('b+').exec('abbc')), '1:bb', 'called');
same(RegExp('b', 'g').global, true, 'called with flags');
same(typeof RegExp('b'), 'object', 'type');

// one object per evaluation
const made = [];
for (let i = 0; i < 3; i++) {
  const re = new RegExp('x', 'g');
  same(re.lastIndex, 0, 'new lastIndex');
  re.test('xx');
  made.push(re);
}
same(made[0] === made[1], false, 'identity');
same(made[2].lastIndex, 1, 'own lastIndex');

// constants from elsewhere
const word = '[a-z]+', separator = `\\s*`;
same(show(new RegExp('^' + word + separator + '=').exec('key  = 1')), '0:key  =', 'constant variables');
same(show(new RegExp(`(${word})${separator}$`, 'i').exec('some WORD ')), '5:WORD |WORD', 'template');
const inner = () => new RegExp(word, 'g');
same('ab cd'.match(inner()).length, 2, 'constant of an outer scope');

let changing = 'a';
const build = () => new RegExp('^' + changing + '$');
same(build().test('a'), true, 'variable before');
changing = 'b';
same(build().test('a'), false, 'variable after');

throws(() => { new RegExp(late); const late = 'a'; }, ReferenceError, 'use before the declaration');

// errors belong to the call
let reached = 0;
throws(() => { reached++; new RegExp('('); reached++; }, SyntaxError, 'open group');
throws(() => new RegExp('a**'), SyntaxError, 'double quantifier');
throws(() => new RegExp('[b-a]'), SyntaxError, 'range out of order');
throws(() => new RegExp('\\', 'g'), SyntaxError, 'lone backslash');
throws(() => new RegExp('a', 'gg'), SyntaxError, 'repeated flag');
throws(() => new RegExp('a', 'x'), SyntaxError, 'unknown flag');
throws(() => new RegExp('\\-', 'u'), SyntaxError, 'identity escape with u');
throws(() => RegExp('(?<a>.)(?<a>.)'), SyntaxError, 'repeated name');
same(reached, 1, 'statements around an error');
const never = () => new RegExp('[');
same(typeof never, 'function', 'not called');

// other arguments
let calls = 0;
same(show(new RegExp('a', '', calls++).exec('ba')), '1:a', 'third argument');
same(calls, 1, 'third argument is evaluated');
same(new RegExp('a', undefined).flags, '', 'undefined flags');
same(new RegExp(undefined, 'g').source, '(?:)', 'undefined pattern');
same(new RegExp(12).test('3124'), true, 'number');
same(new RegExp(null).source, 'null', 'null');
throws(() => new RegExp('a', null), SyntaxError, 'null flags');

// other functions called RegExp
const shadowed = RegExp => new RegExp('a', 'g');
same(shadowed(function (a, b) { this.got = a + b; }).got, 'ag', 'parameter');
{
  class RegExp { constructor(a) { this.got = a; } }
  same(new RegExp('b').got, 'b', 'local class');
}
{
  const RegExp = (a, b) => a + b;
  same(RegExp('c', 'd'), 'cd', 'local function');
}

class Sub extends RegExp { get extra() { return this.source.length; } }
const sub = new Sub('ab+', 'g');
same(sub.extra, 3, 'subclass');
same(sub.test('xabb'), true, 'subclass test');
same(sub.lastIndex, 4, 'subclass lastIndex');
