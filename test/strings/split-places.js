// parts of a text that are only read at known places, or counted, are found without a list
const later = process.argv[9] ?? '', zero = later.length;
let failed = 0;
const check = (name, got, want) => { if (!Object.is(got, want)) { failed++; console.log(`${name}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); } };
const wide = 'äöü,€uro,,x\u{1f600}y', long = Array.from({ length: 300 }, (_, k) => 'part' + k).join(',') + later;

// by a character
const fields = s => { const [ a, b, c ] = s.split(','); return `${a}|${b}|${c}`; };
check('pattern', fields('one,two,three,four' + later), 'one|two|three');
check('pattern, short', fields('one' + later), 'one|undefined|undefined');
check('pattern, empty', fields(later), '|undefined|undefined');
check('pattern, only separators', fields(',,,,' + later), '||');
check('pattern, separator last', fields('a,b,' + later), 'a|b|');
check('pattern, two bytes', fields(wide + later), 'äöü|€uro|');
check('pattern, long', fields(long), 'part0|part1|part2');
const holes = s => { const [ , b, , d ] = s.split(';'); return `${b}|${d}`; };
check('holes', holes('a;b;c;d;e' + later), 'b|d');
check('holes, short', holes('a;b;c' + later), 'b|undefined');
const given = s => { const [ a = 'A', b = 'B', c = s + '!' ] = s.split(' '); return `${a}|${b}|${c}`; };
check('defaults', given('x' + later), 'x|B|x!');
check('defaults, empty parts', given('  ' + later), '||');
const rest = s => { const [ a, ...more ] = s.split(','); return `${a}|${more.length}|${more}`; };
check('rest', rest('a,b,c' + later), 'a|2|b,c');
const first = s => s.split('.')[0], second = s => s.split('.')[1], third = s => s.split('.')[2];
check('first', first('file.test.js' + later), 'file');
check('first, none', first('file' + later), 'file');
check('first, empty', first(later), '');
check('first, separator first', first('.file' + later), '');
check('second', second('file.test.js' + later), 'test');
check('second, none', second('file' + later), undefined);
check('third', third('file.test.js' + later), 'js');
check('third, last is empty', third('file.test.' + later), '');
const far = s => `${s.split(',')[14]}|${s.split(',')[15]}|${s.split(',')[16]}|${s.split(',')[299]}|${s.split(',')[300]}`;
check('far', far(long), 'part14|part15|part16|part299|undefined');
const counted = s => s.split('\n').length;
check('count', counted('a\nb\n\nc' + later), 4);
check('count, none', counted('a' + later), 1);
check('count, empty', counted(later), 1);
check('count, long', long.split(',').length, 300);
check('count, two bytes', wide.split(',').length + zero, 4);
const both = s => { const l = s.split('/'); return `${l.length}|${l[0]}|${l[1]}|${l.length > 2 ? l[2] : 'none'}`; };
check('count and places', both('a/b/c/d' + later), '4|a|b|c');
check('count and places, short', both('a/b' + later), '2|a|b|none');
const last = s => { const l = s.split('/'); return l[l.length - 1]; };
check('last', last('a/b/c' + later), 'c');

// by longer texts, by none, by what is only known later
const pairs = s => { const [ a, b ] = s.split(': '); return `${a}|${b}`; };
check('two characters', pairs('key: value: more' + later), 'key|value');
check('two characters, half of them', pairs('key:value' + later), 'key:value|undefined');
check('two characters, overlapping', `${'aaaaa'.split('aa' + later)[0]}|${'aaaaa'.split('aa' + later)[2]}|${'aaaaa'.split('aa' + later).length}`, '|a|3');
check('longer', 'x<br />y<br />z'.split('<br />' + later)[1], 'y');
check('two bytes', `${wide.split('\u{1f600}' + later)[1]}|${wide.split('€')[1].length + zero}|${('abc' + later).split('€').length}`, 'y|9|1');
const units = s => { const [ a, b, c ] = s.split(''); return `${a}|${b}|${c}|${s.split('').length}`; };
check('characters', units('wxyz' + later), 'w|x|y|4');
check('characters, short', units('w' + later), 'w|undefined|undefined|1');
check('characters, none', units(later), 'undefined|undefined|undefined|0');
check('characters, halves', `${'\u{1f600}'.split(later)[1].charCodeAt(0)}|${'\u{1f600}'.split(later).length}`, '56832|2');
const by = (s, x) => { const l = s.split(x); return `${l[0]}|${l[1]}|${l.length}`; };
check('by later', by('a-b-c' + later, '-' + later), 'a|b|3');
check('by nothing', by('a-b' + later, later), 'a|-|3');
check('by more than there is', by('a' + later, 'aaaa'), 'a|undefined|1');
check('by itself', by('abc' + later, 'abc'), '||2');

// by expressions
const sides = s => { const [ k, v ] = s.split(/\s*=\s*/); return `${k}|${v}`; };
check('expression', sides('key  =  value = more' + later), 'key|value');
check('expression, none', sides('key' + later), 'key|undefined');
check('expression, two bytes', sides('ä = €' + later), 'ä|€');
const words = s => `${s.split(/\s+/).length}|${s.split(/\s+/)[0]}|${s.split(/\s+/)[2]}`;
check('words', words(' some  words here ' + later), '5||words');
check('words, none', words(later), '1||undefined');
const letters = s => { const l = s.split(/x*/); return `${l.length}|${l[0]}|${l[1]}|${l[3]}`; };
check('matches nothing', letters('axbxxc' + later), '3|a|b|undefined');
check('matches nothing, no text', letters(later), '0|undefined|undefined|undefined');
check('matches nothing, pairs', `${'\u{1f600}a'.split(/(?:)/u)[0].length + zero}|${'\u{1f600}a'.split(/(?:)/)[0].length + zero}`, '2|1');
check('with groups', `${('a1b2c' + later).split(/(\d)/)[1]}|${('a1b2c' + later).split(/(\d)/).length}`, '1|5');
check('sticky and global', `${('a,b,c' + later).split(/,/y)[1]}|${('a,b,c' + later).split(/,/g)[2]}`, 'b|c');
check('looks back', `${('a1,2b,3' + later).split(/(?<=\d),/)[1]}|${('1,2' + later).split(/^,|,$/).length}`, '2b,3|1');
check('only a text', `${('a::b::c' + later).split(/::/)[2]}|${('A::b' + later).split(/a/i)[1]}`, 'c|::b');
const sep = /-/g;
sep.lastIndex = 3;
check('lastIndex', `${('a-b-c-d' + later).split(sep)[1]}|${sep.lastIndex}`, 'b|3');

// parts of parts, texts that change meanwhile
const nested = s => { const [ host, port ] = s.split('/')[2].split(':'); return `${host}|${port}`; };
check('nested', nested('http://host:80/path:x' + later), 'host|80');
const sliced = s => { const t = s.slice(2, 9); return `${t.split(',')[1]}|${t.split(',').length}|${t.split(',')[2]}`; };
check('of a slice', sliced('__ab,cd,ef,gh' + later), 'cd|3|e');
const trimmed = s => s.trim().split(' ')[1];
check('of a trimmed text', trimmed('  a b  ' + later), 'b');
const moved = list => {
  let text = 'a,b' + later, parts = text.split(','), out = '';
  for (const t of list) { out += `${parts[0]}${parts.length}${parts[1]};`; text = t; parts = text.split(','); }
  return out + parts[1];
};
check('in a loop', moved([ 'c', 'd,e,f', later ]), 'a2b;c1undefined;d3e;undefined');
const either = (s, k) => { const l = k ? s.split(',') : s.split(';'); return `${l[0]}|${l[1]}|${l.length}`; };
check('either', `${either('a,b;c' + later, true)} ${either('a,b;c' + later, false)}`, 'a|b;c|2 a,b|c|2');
const maybe = (s, k) => { const l = k ? s.split(',') : null; return l ? l[1] : 'none'; };
check('maybe', `${maybe('a,b' + later, true)} ${maybe('a,b' + later, false)}`, 'b none');

// what gives the text and the separator, in which order
const order = [];
const text = { toString() { order.push('text'); return 'a,b'; } }, comma = { toString() { order.push('separator'); return ','; } };
check('objects', `${String.prototype.split.call(text, comma)[1]}|${order}`, 'b|text,separator');
check('numbers', `${String(1.25 + zero).split('.')[1]}|${String(10203 + zero).split(0)[1]}`, '25|2');
check('no separator', `${('a,b' + later).split()[0]}|${('a,b' + later).split(undefined).length}`, 'a,b|1');
const nothing = [ 'a,b', null, undefined ];
const fails = k => { try { return nothing[k].split(',')[1]; } catch (e) { return e.constructor.name; } };
check('no text', `${fails(zero)}|${fails(1 + zero)}|${fails(2 + zero)}`, 'b|TypeError|TypeError');
check('unused', (('a,b' + later).split(',')[1], 'fine'), 'fine');

// the fast version of a function ends while the places are in use
const four = [ 1, 2, 3, Number('4' + later) ];
const leaves = (s, k) => { const l = s.split(','), x = four[k]; return `${l[0]}|${x}|${l[1]}|${l.length}`; };
check('leaving', `${leaves('a,b,c' + later, 1)} ${leaves('d,e' + later, 9)}`, 'a|2|b|3 d|undefined|e|2');
const between = (s, k) => { const [ a, b = four[k], c ] = s.split(','); return `${a}|${b}|${c}`; };
check('leaving a pattern', `${between('a,b,c' + later, 9)} ${between('d' + later, 9)} ${between('e' + later, 1)}`, 'a|b|c d|undefined|undefined e|2|undefined');
const caught = (s, k) => { let l = s.split(','); try { l = s.split(';'); if (four[k] === undefined) throw 1; } catch { return `${l[0]}|${l.length}`; } return 'none'; };
check('thrown', `${caught('a,b;c' + later, 9)} ${caught('a,b;c' + later, 1)}`, 'a,b|2 none');
function* steps(s) { const [ a, b ] = s.split(','); yield a; yield b; }
check('generator', [ ...steps('a,b,c' + later) ].join('|'), 'a|b');

// a match or the parts
const oneOf = (s, k) => { const l = k ? s.split(',') : s.match(/(b)(,)/); return l && l[0] + '|' + l[1]; };
check('parts', oneOf('ab,c' + later, true), 'ab|c');
check('a match', oneOf('ab,c' + later, false), 'b,|b');
const where = (s, k) => { const l = k ? s.split(',') : s.match(/(b)(,)/); return l && l.index + '|' + l[0]; };
check('parts, index', where('ab,c' + later, true), 'undefined|ab');
check('a match, index', where('ab,c' + later, false), '1|b,');
const other = (s, k) => { const l = k ? s.match(/(b)(,)/) : s.split(','); return l && l.index + '|' + l[0]; };
check('other way, a match', other('ab,c' + later, true), '1|b,');
check('other way, parts', other('ab,c' + later, false), 'undefined|ab');
const input = (s, k) => { const l = k ? s.match(/(b)(,)/) : s.split(','); return l && l.input + '|' + l[1]; };
check('input, a match', input('ab,c' + later, true), 'ab,c|b');
check('input, parts', input('ab,c' + later, false), 'undefined|c');
const lengthIn = (s, k) => { const l = k ? s.match(/(b)(,)/) : s.split(','); return l && l.length + '|' + l[1]; };
check('length, a match', lengthIn('ab,c' + later, true), '3|b');
check('length, parts', lengthIn('ab,c' + later, false), '2|c');
const taken = (s, k) => { const [ a, b, c ] = k ? s.match(/(b)(,)/) : s.split(','); return a + '|' + b + '|' + c; };
check('taken, a match', taken('ab,c' + later, true), 'b,|b|,');
check('taken, parts', taken('ab,c' + later, false), 'ab|c|undefined');

// a part of a text, cut where an expression matches
const cut = s => { const p = s.slice(2), [ a, b ] = p.split(/,+/); return p.startsWith('a') + a + '|' + b; };
check('part of a text, expression', cut('x,a,,b,c' + later), 'truea|b');
const firstOfPart = s => { const p = s.slice(2); return p.startsWith('a') + p.split(/,+/)[1]; };
check('part of a text, one part', firstOfPart('x,a,,b,c' + later), 'trueb');
const many = s => { const p = s.slice(2); return p.indexOf('b') + p.split(/,+/).length; };
check('part of a text, how many', many('x,a,,b,c' + later), 6);
const plainInPart = s => { const p = s.slice(2), [ a, b ] = p.split(/,/.source === ',' ? /,/ : /x/); return p.startsWith('a') + a + '|' + b; };
check('part of a text, plain expression', plainInPart('x,a,b,c' + later), 'truea|b');
const itself = s => { const p = s.slice(2); return p.startsWith('a') + '|' + p.split(p).length + p.split(p)[0]; };
check('by itself', itself('x,a,b' + later), 'true|2');

if (!failed) console.log('ok');
