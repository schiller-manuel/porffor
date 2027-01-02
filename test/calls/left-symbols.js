// what methods under the language's symbols read of an object that is changed after the call
let said = [];
const say = x => { said.push(escape(String(x))); };
const pair = '\ud834\udf06';

const unicode = /^|\udf06/g;
Object.defineProperty(unicode, 'unicode', { writable: true, value: false });
say(unicode[Symbol.replace](pair, 'X'));
unicode.unicode = true;
say(unicode[Symbol.replace](pair, 'X'));

const global = /b/g;
Object.defineProperty(global, 'global', { writable: true, value: true });
say(global[Symbol.replace]('abcab', 'X'));
global.global = false;
say(global[Symbol.replace]('abcab', 'X'));

const flags = /b/g;
Object.defineProperty(flags, 'flags', { writable: true, value: 'g' });
say(flags[Symbol.match]('abcab').length);
flags.flags = '';
say(flags[Symbol.match]('abcab').length);

const matched = /b/g;
Object.defineProperty(matched, 'exec', { writable: true, value: () => null });
say(matched[Symbol.match]('abcab'));
matched.exec = RegExp.prototype.exec;
say(matched[Symbol.match]('abcab'));

const searched = /b/;
Object.defineProperty(searched, 'exec', { writable: true, value: () => ({ index: 7 }) });
say(searched[Symbol.search]('abcab'));
searched.exec = () => null;
say(searched[Symbol.search]('abcab'));

const split = /b/;
Object.defineProperty(split, 'flags', { writable: true, value: '' });
say(split[Symbol.split]('aBcab').length);
split.flags = 'i';
say(split[Symbol.split]('aBcab').length);

const all = /b/g;
all.lastIndex = 2;
say([ ...all[Symbol.matchAll]('abcab') ].length);
all.lastIndex = 0;
say([ ...all[Symbol.matchAll]('abcab') ].length);

function Point() {}
const point = new Point();
say(Point[Symbol.hasInstance](point));
Point.prototype = {};
say(Point[Symbol.hasInstance](point));

const taken = RegExp.prototype[Symbol.replace], sticky = /b/g;
Object.defineProperty(sticky, 'global', { writable: true, value: false });
say(taken.call(sticky, 'abcab', 'X'));
sticky.global = true;
say(taken.call(sticky, 'abcab', 'X'));

globalThis.flags = '';
globalThis.exec = () => null;
say(taken.call(globalThis, 'abcab', 'X'));
globalThis.exec = () => ({ 0: 'b', index: 1, length: 1 });
say(taken.call(globalThis, 'abcab', 'X'));
globalThis.flags = 'g';
globalThis.exec = text => { globalThis.exec = () => null; return { 0: 'c', index: 2, length: 1 }; };
say(taken.call(globalThis, 'abcab', 'X'));

const want = [
  'X%uD834X',
  'X%uD834%uDF06',
  'aXcaX',
  'aXcab',
  '2',
  '1',
  'null',
  'b%2Cb',
  '7',
  '-1',
  '2',
  '3',
  '1',
  '2',
  'true',
  'false',
  'aXcab',
  'aXcaX',
  'abcab',
  'aXcab',
  'abXab'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
