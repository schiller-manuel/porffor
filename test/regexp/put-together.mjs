// regexes whose texts are put together when the program starts have matchers made at compile time. those are only used
// when the text is the same in the end
import edit, { other } from './modules/edit.mjs';
import * as rules from './modules/edit.mjs';
import pieces from './modules/pieces.cjs';

const failed = [];
const same = (what, got, wanted) => {
  got = JSON.stringify(got);
  wanted = JSON.stringify(wanted);
  if (got !== wanted) failed.push(`${what}: ${got} instead of ${wanted}`);
};

same('cjs', pieces.re.FULL.exec('v1.20-beta.x'), [ 'v1.20-beta.x', '1', '20', 'beta.x' ]);
same('cjs, none', pieces.re.FULL.exec('v01.2'), null);
same('cjs, all', 'at 1.2 and 30.45'.replace(pieces.re.LOOSE, '<$2>'), 'at <2> and <45>');

const bullet = /(?:[*+-]|\d{1,9}[.)])/, item = edit(/^( *)(bull) ([^\n]*)(?:\n|$)/, 'gm').replace('bull', bullet).getRegex();
same('modules', '* one\n 12) two\nx - no\n- three'.replace(item, '[$1|$2|$3]'), '[|*|one][ |12)|two]x - no\n[|-|three]');
same('namespace', rules.default(rules.other.caret, 'g').replace('\\[', /^[<]/).getRegex().source, '(^|[^[<]])\\^');
same('source', new RegExp(other.caret.source + '+').exec('a[^b^^').index, 3);

// what the compiler takes for known can be something else in the end
let mode = 'a';
const set = globalThis.setTimeout ? x => { mode = x; } : null;
[ 'b', 'c' ].forEach(x => Reflect.apply(set, null, [ x ]));
same('changed by a call', new RegExp('^' + mode + '+').exec('ccab')[0], 'cc');

const plain = Array.prototype.join;
Array.prototype.join = function (x) { return plain.call(this.slice().reverse(), x); };
same('replaced method', RegExp([ '1', '2' ].join('')).exec('12 21').index, 3);
Array.prototype.join = plain;

const parts = new Proxy({ x: 'p' }, { get: (target, key) => target[key] + 'q' });
same('proxy', new RegExp(parts.x + '*').exec('pqqq')[0], 'pqqq');

const words = 'one two'.split(' ');
if (Date.now() > 5) words.push('three');
const anyWord = RegExp(`\\b(?:${words.join('|')})\\b`, 'gi');
same('conditions', 'One, twos, THREE'.match(anyWord), [ 'One', 'THREE' ]);

// the same text again with other flags, and as a two-byte text
same('other flags', [ 'i', 's', '', 'gu' ].map(x => RegExp('^' + mode + '.', x).exec('C\nc')?.[0]), [ undefined, undefined, undefined, undefined ]);
same('other flags', [ 'i', 's', 'is', 'm' ].map(x => RegExp('^' + mode + '.?', x).exec('C\nc')?.[0]), [ 'C', undefined, 'C\n', 'c' ]);
same('two-byte input', RegExp(`(${words[0]})|(Ω+)`, 'g')[Symbol.replace]('one ΩΩ', '[$2$1]'), '[one] [ΩΩ]');
same('two-byte text', RegExp(words[1] + 'Ω').exec('x twoΩ').index, 2);

// wrong ones throw as always
let error = null;
try { RegExp('(' + words[0]); } catch (e) { error = e; }
same('invalid', error instanceof SyntaxError, true);

if (failed.length > 0) throw new Error(failed.join('\n'));
console.log('ok');
