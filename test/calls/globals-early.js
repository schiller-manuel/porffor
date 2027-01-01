const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
var g = typeof global !== 'undefined' ? global : typeof self !== 'undefined' ? self : {};
g.Lib = { version: 1, make(x) { return { x }; } };
global.Other = class Other { constructor(a) { this.a = a; } get twice() { return this.a * 2; } };
var root = typeof global == 'object' && global && global.Object === Object && global;
say(Lib.version, Lib.make(4).x, new Other(5).twice, root === globalThis, typeof setTimeout, Object.keys(globalThis).includes('Lib'));
var later = typeof setTimeout === 'function' ? setTimeout : null;
var nav = typeof navigator !== 'undefined' ? navigator.userAgent.length > 0 : false;
say(typeof later, nav, typeof process, typeof Buffer, Buffer.from('abc').length, atob('YWJj'));
say(Object.getOwnPropertyDescriptor(globalThis, 'global').enumerable, Object.getOwnPropertyDescriptor(globalThis, 'Lib').enumerable, delete globalThis.Lib, typeof Lib);
later(() => say('timer'), 1);

const want = [
  '1 4 10 true function true',
  'function true object function 3 abc',
  'true true true undefined',
  'timer'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
