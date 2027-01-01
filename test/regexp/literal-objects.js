// what a program can do with the object of a compiled regular expression literal
'use strict';

const check = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`);
};

// every evaluation makes its own object
const make = () => /a(b)?/gi;
const first = make(), second = make();
first.lastIndex = 2;
first.own = 1;
check(first === second, false, 'same object');
check(`${second.lastIndex} ${second.own} ${make().lastIndex}`, '0 undefined 0', 'state shared');
check(`${first} ${first.source} ${first.flags} ${first.global} ${first.ignoreCase} ${first.sticky}`, '/a(b)?/gi a(b)? gi true true false', 'properties');
check(first instanceof RegExp && Object.prototype.toString.call(first), '[object RegExp]', 'class');

// the same pattern with other flags
check(`${/A/.test('a')} ${/A/i.test('a')} ${/^a/m.test('b\na')} ${/^a/.test('b\na')} ${/b.a/s.test('b\na')} ${/b.a/.test('b\na')}`, 'false true true false true false', 'flags');
check(`${'aAa'.replace(/a/, '-')} ${'aAa'.replace(/a/g, '-')} ${'aAa'.replace(/a/gi, '-')}`, '-Aa -A- ---', 'replace');

// lastIndex
const g = /b/g, y = /b/y;
check(`${g.test('abb')} ${g.lastIndex} ${g.test('abb')} ${g.lastIndex} ${g.test('abb')} ${g.lastIndex}`, 'true 2 true 3 false 0', 'global');
check(`${y.test('abb')} ${y.lastIndex}`, 'false 0', 'sticky at 0');
y.lastIndex = 1;
check(`${y.test('abb')} ${y.lastIndex} ${y.test('abb')} ${y.lastIndex} ${y.test('abb')} ${y.lastIndex}`, 'true 2 true 3 false 0', 'sticky');
g.lastIndex = 9;
check(`${g.exec('abb')} ${g.lastIndex}`, 'null 0', 'lastIndex past the end');
const replaced = (re, from) => { re.lastIndex = from; return `${'abb'.replace(re, '-')} ${re.lastIndex}`; };
check([replaced(/q/, 2), replaced(/q/g, 2), replaced(/a/y, 2), replaced(/b/y, 2), replaced(/b/g, 2), replaced(/b/, 2)].join(), 'abb 2,abb 0,abb 0,ab- 3,a-- 0,a-b 2', 'lastIndex after replace');

// new objects from a literal
check(`${new RegExp(/a(b)/g).exec('ab')[1]} ${new RegExp(/A/g, 'i').test('a')} ${RegExp(/a/).test('ba')}`, 'b true true', 'constructor');
check(JSON.stringify('a1b22c'.split(/(\d)+/)), '["a","1","b","2","c"]', 'split');
check(Array.from('a1b22c'.matchAll(/(\d)+/g), m => `${m.index}${m[0]}${m[1]}`).join(), '111,3222', 'matchAll');
class Sub extends RegExp { get [Symbol.species]() { return Sub; } }
check(JSON.stringify(new Sub(/,/)[Symbol.split]('a,b')), '["a","b"]', 'subclass');

// compile replaces the pattern of this object only
const changing = () => /x(y)/;
const changed = changing();
changed.compile('z+', 'g');
check(`${changed} ${changed.exec('xyzz')} ${changing()} ${changing().exec('xyzz')}`, '/z+/g zz /x(y)/ xy,y', 'compile');
changed.compile(changing());
check(`${changed} ${changed.exec('xyzz')}`, '/x(y)/ xy,y', 'compile with a regex');

// groups and indices
const { groups, indices } = /(?<year>\d{4})-(?<month>\d\d)(?<day>-\d\d)?/d.exec('on 2024-12');
check(`${groups.year} ${groups.month} ${groups.day} ${Object.keys(groups)}`, '2024 12 undefined year,month,day', 'groups');
check(`${indices[0]} ${indices[1]} ${indices.groups.month} ${indices.groups.day}`, '3,10 3,7 8,10 undefined', 'indices');
check('2024-12'.replace(/(?<year>\d+)-(?<month>\d+)/, '$<month>/$<year> $2 $1 $& $`|$\''), '12/2024 12 2024 2024-12 |', 'replacement');

// what the last match leaves behind
/b(c)(d)?/.exec('abcx');
check(`${RegExp.$1}|${RegExp.$2}|${RegExp.lastMatch}|${RegExp.leftContext}|${RegExp.rightContext}|${RegExp.lastParen}`, 'c||bc|a|x|', 'legacy properties');
const captures = () => [RegExp.$1, RegExp.$2, RegExp.$3, RegExp.$4, RegExp.$5, RegExp.$6, RegExp.$7, RegExp.$8, RegExp.$9].join();
/(.)(.)(.)(.)(.)(.)(.)(.)(.)(.)/.test('abcdefghij');
check(captures(), 'a,b,c,d,e,f,g,h,i', 'the first 9 of 10 captures');
/(z)?(y)/.test('xy');
check(`${captures()} ${RegExp.lastParen}`, ',y,,,,,,, y', '2 captures after 10');
'xy'.replace(/q(.)(.)(.)/, '-');
check(`${captures()} ${RegExp.lastParen}`, ',y,,,,,,, y', 'a replace that finds nothing');
'xy'.replace(/y/g, '-');
check(`${captures()} ${RegExp.lastParen} ${RegExp.lastMatch}`, ',,,,,,,,  y', 'no captures after 2');

// test and replace call an exec of the object's own, and one put on the prototype later
const spied = /a/;
spied.exec = () => ({ index: 0, 0: 'own' });
check(`${spied.test('zzz')} ${'zzz'.replace(spied, '-')}`, 'true -', 'own exec');
const exec = RegExp.prototype.exec;
RegExp.prototype.exec = function (s) { calls++; return exec.call(this, s); };
let calls = 0;
check(`${/a/.test('ba')} ${'aba'.replace(/a/g, '-')} ${calls}`, 'true -b- 4', 'exec of the prototype');
RegExp.prototype.exec = exec;
check(`${/a/.test('ba')} ${'aba'.replace(/a/g, '-')} ${calls}`, 'true -b- 4', 'exec put back');

// long inputs: more iterations than fit 16 bits, and more state than the matcher keeps at first
const long = 'ab'.repeat(70000);
check(`${/^(?:ab)+$/.test(long)} ${/^(?:ab){3,}?$/.test(long)} ${/^(?:ab){66000}/.exec(long)[0].length}`, 'true true 132000', 'many iterations');
check(`${/^(?:a|bb?)*c/.test(long)} ${/^(?:(a)|bb?)*$/.exec(long)[1]} ${/^(?:a|b)*?c/.test(long)}`, 'false undefined false', 'many iterations to go back to');
