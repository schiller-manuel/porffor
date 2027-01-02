// new RegExp(regex) and matchAll copy a regex. the copy shares the compiled pattern, if its flags allow it

const check = (what, actual, expected) => {
  if (actual !== expected) throw new Error(what + ': ' + actual + ' instead of ' + expected);
};
const show = m => m === null ? 'null' : m.index + ':' + m.join(',') + (m.groups ? ' ' + JSON.stringify(m.groups) : '');
const thrown = run => {
  try {
    return 'returned ' + run();
  } catch (e) {
    return e.constructor.name;
  }
};

const text = 'xAbab\nab-AB';
const makers = [ () => /a(b)/, () => new RegExp('a(b)'), () => /a(b)/g, () => new RegExp('a(b)', 'g') ];
const wanted = {
  '': '3:ab,b 3:ab,b', g: '3:ab,b 6:ab,b', i: '1:Ab,b 1:Ab,b', gi: '1:Ab,b 3:ab,b', y: 'null null',
  d: '3:ab,b 3:ab,b', dg: '3:ab,b 6:ab,b', gu: '3:ab,b 6:ab,b', gm: '3:ab,b 6:ab,b'
};
for (let i = 0; i < makers.length; i++) {
  const regex = makers[i]();
  const flags = regex.flags;
  if (i & 1) regex.exec(text);
  regex.lastIndex = i;
  for (const other in wanted) {
    const copy = new RegExp(regex, other);
    check('flags of ' + i + other, copy.flags, other);
    check('source of ' + i + other, copy.source, 'a(b)');
    check('lastIndex of ' + i + other, copy.lastIndex, 0);
    check(i + ' with ' + other, show(copy.exec(text)) + ' ' + show(copy.exec(text)), wanted[other]);
    const again = new RegExp(copy, flags);
    check('back from ' + i + other, show(again.exec(text)), '3:ab,b');
    check('indices of ' + i + other, 'indices' in new RegExp(regex, other).exec('ab'), other.includes('d'));
  }
  check('the original ' + i, regex.flags + regex.lastIndex, flags + i);
  check('no flags ' + i, new RegExp(regex).flags, flags);
  check('undefined flags ' + i, new RegExp(regex, undefined).flags, flags);
  check('the same ' + i, RegExp(regex), regex);
  check('another ' + i, RegExp(regex, flags) === regex, false);
}

// flags are converted once and checked
let conversions = 0;
const g = { toString() { conversions++; return 'g'; } };
check('converted flags', new RegExp(/x/, g).flags + conversions, 'g1');
for (const bad of [ 'gg', 'x', null, 0, 'uv' ]) check('flags ' + bad, thrown(() => new RegExp(/x/, bad)), 'SyntaxError');
check('invalid with u', thrown(() => new RegExp(/\-/, 'u')), 'SyntaxError');
check('valid without u', new RegExp(/\-/, 'g').test('a-'), true);

// names, wide patterns, the empty pattern
const date = /(?<year>\d+)-(?<month>\d+)/;
check('names', show(new RegExp(date, 'g').exec('on 2024-05')), '3:2024-05,2024,05 {"year":"2024","month":"05"}');
check('names, same flags', show(new RegExp(date).exec('on 2024-05')), '3:2024-05,2024,05 {"year":"2024","month":"05"}');
check('names, sticky', show(new RegExp(date, 'y').exec('2024-05')), '0:2024-05,2024,05 {"year":"2024","month":"05"}');
check('wide', show(new RegExp(/[\u0430-\u044f]+/, 'g').exec('ab \u0431\u0432')), '3:\u0431\u0432');
check('wide, i', show(new RegExp(/\u0431/, 'i').exec('ab \u0411')), '3:\u0411');
check('empty', show(new RegExp(new RegExp('')).exec('ab')) + new RegExp(new RegExp(''), 'g').source, '0:(?:)');

// own properties stay with the original
const own = /b/g;
own.exec = () => null;
own.extra = 1;
own.lastIndex = 2;
check('own exec', own.test('b'), false);
const plain = new RegExp(own);
check('copy of a regex with own properties', plain.test('ab') + ' ' + plain.lastIndex + ' ' + plain.extra, 'true 2 undefined');

class Sub extends RegExp {
  get twice() { return this.source + this.source; }
}
const sub = new Sub(/a(b)/, 'g');
check('subclass', sub.twice + show(sub.exec(text)) + (sub instanceof Sub), 'a(b)a(b)3:ab,btrue');
check('copy of a subclass', show(new RegExp(sub).exec(text)) + (new RegExp(sub) instanceof Sub), '3:ab,bfalse');
let subs = '';
for (const m of text.matchAll(new Sub(/a(b)/i, 'gi'))) subs += show(m) + ' ';
check('matchAll with a subclass', subs, '1:Ab,b 3:ab,b 6:ab,b 9:AB,B ');

// matchAll starts at lastIndex, leaves the regex alone and isn't disturbed by it
const all = (text, regex) => {
  const found = [];
  for (const m of text.matchAll(regex)) found.push(show(m));
  return found.join(' ');
};
for (const regex of [ /a(b)/g, new RegExp('a(b)', 'g') ]) {
  regex.lastIndex = 4;
  check('from lastIndex', all(text, regex), '6:ab,b');
  check('lastIndex afterwards', regex.lastIndex, 4);
  regex.lastIndex = -3;
  check('from a negative lastIndex', all(text, regex), '3:ab,b 6:ab,b');
  regex.lastIndex = 1e10;
  check('from a large lastIndex', all(text, regex), '');
  regex.lastIndex = 0;

  const one = text.matchAll(regex);
  const two = text.matchAll(regex);
  let steps = show(one.next().value) + ' ' + show(two.next().value);
  regex.lastIndex = 7;
  regex.exec('ab');
  steps += ' ' + show(one.next().value) + ' ' + one.next().done + ' ' + one.next().done + ' ' + show(two.next().value);
  check('two at the same time', steps, '3:ab,b 3:ab,b 6:ab,b true true 6:ab,b');
}
check('sticky', all('aab-a', /a/gy), '0:a 1:a');
check('empty matches', all('ab', /b*/g), '0: 1:b 2:');
check('empty matches, code points', all('\u{1f600}a', /(?:)/gu), '0: 2: 3:');
check('empty matches, units', all('\u{1f600}a', /(?:)/g), '0: 1: 2: 3:');
check('names', all('1-2 3-4', /(?<a>\d)-(?<b>\d)/g), '0:1-2,1,2 {"a":"1","b":"2"} 4:3-4,3,4 {"a":"3","b":"4"}');
check('direct call', show(/b/[Symbol.matchAll]('abb').next().value), '1:b');
const once = /b/[Symbol.matchAll]('abb');
check('direct call without g', once.next().done + ' ' + once.next().done, 'false true');

// exec replaced between the steps
const steps = 'a1b2'.matchAll(/\d/g);
const exec = RegExp.prototype.exec;
let seen = show(steps.next().value);
RegExp.prototype.exec = function (string) {
  const m = exec.call(this, string);
  if (m) m[0] = '<' + m[0] + '>';
  return m;
};
seen += ' ' + show(steps.next().value) + ' ' + steps.next().done;
RegExp.prototype.exec = exec;
check('exec replaced', seen, '1:1 3:<2> true');
