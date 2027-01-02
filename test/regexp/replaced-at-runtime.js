// statements left for runtime replace what regular expressions are matched with: constant expressions and texts after them can't be evaluated before
const two = Math.random() < 2 ? 2 : 0;
let seen = 0;

RegExp.prototype.exec = function () { seen += two; return null; };
const tested = /a/.test('a'), replaced = 'xa'.replace(/a/, 'b'), matched = 'xa'.match(/a/), found = 'xa'.search(/a/), parts = 'x,a'.split(/,/).join('|');

const own = /b/, flagged = /c/g, symbols = /d/;
if (two) own.test = () => two;
if (two) Object.defineProperty(flagged, 'flags', { get() { return ''; } });
if (two) symbols[Symbol.replace] = (text, by) => text + by + two;
if (two) symbols[Symbol.split] = () => [ two ];
const ownTest = own.test('b'), once = 'cc'.replace(flagged, 'x'), ownReplace = 'd'.replace(symbols, 'x'), ownSplit = 'ada'.split(symbols).join();

const got = [ tested, replaced, matched, found, parts, seen > 8, ownTest, once, ownReplace, ownSplit ].join();
const want = 'false,xa,,-1,x,a,true,2,cc,dx2,2';
if (got !== want) throw new Error('got ' + got + ', expected ' + want);
console.log('ok');
