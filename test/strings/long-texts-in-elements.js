// a long text gets to the element when the index is a text
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const rounds = Number(process.argv[20] ?? 200);
const same = (is, should, what) => { if (is !== should) throw new Error(`${what}: ${is} instead of ${should}`); };
const sizes = list => Array.from(list, x => String(x).length).join();
const refused = (f, kind, what) => {
  try { f(); } catch (e) { if (e instanceof kind) return; throw e; }
  throw new Error(what + ' was taken');
};
const part = '0123456789', long = part.repeat(rounds);

const constant = list => { for (let i = 0; i < rounds; i++) list['1'] += part; return sizes(list); };
same(constant(any([ 'a', 'b', 'c' ])), '1,2001,1', 'constant index');
const sometimes = list => { for (let i = 0; i < rounds; i++) { list[1] += part; if (i % 50 === 49) list['1'] += '\u4e2d'; } return sizes(list) + list[1].at(-1); };
same(sometimes(any([ 'a', 'b', 'c' ])), '1,2005,1\u4e2d', 'number and text');
const unknown = (list, keys) => { for (let i = 0; i < rounds; i++) list[keys[i & 1]] += part + part; return sizes(list); };
same(unknown(any([ 'a', 'b', 'c' ]), any([ '0', '2' ])), '2001,1,2001', 'unknown index');
const names = list => { for (const k in list) { list[k] += long; list[k] += k; } return sizes(list) + list[1].at(-1); };
same(names(any([ 'a', 'b', , 'd' ])), '2002,2002,9,20021', 'for ... in');
const keys = list => { Object.keys(list).forEach(k => { list[k] += long; }); return sizes(list); };
same(keys(any([ 'a', 7, null ])), '2001,2001,2004', 'Object.keys');
const behind = list => { list['4'] += long; list['01'] += long; return sizes(list) + '|' + list['01'].length + '|' + Object.keys(list).join(); };
same(behind(any([ 'a' ])), '1,9,9,9,2009|2009|0,4,01', 'behind the end');

const loose = list => { list['0'] += long; list['5'] += long; return sizes(list); };
const strict = list => { 'use strict'; list['0'] += long; };
const later = list => { 'use strict'; list['5'] += long; };
same(loose(any(Object.freeze([ 'a', 'b' ]))), '1,1', 'frozen');
same(loose(any(Object.seal([ 'a', 'b' ]))), '2001,1', 'sealed');
refused(() => strict(any(Object.freeze([ 'a', 'b' ]))), TypeError, 'frozen element');
refused(() => later(any(Object.seal([ 'a', 'b' ]))), TypeError, 'new element of a sealed list');
refused(() => { any([ 'a' ]).length += long + 'x'; }, RangeError, 'text as length');

same(loose(any(new Uint8Array([ 1, 2 ]))), '1,1', 'numbers in memory');
same(loose(any(new Float64Array([ 1, 2 ]))), '8,1', 'Infinity in memory');
same(loose(any(new String('ab'))), '1,1', 'text as object');
refused(() => strict(any(new String('ab'))), TypeError, 'character of a text');
const named = any(function () {});
loose(named);
same(named[0].length + ',' + named['5'].length, '2009,2009', 'function');
const seen = [];
const asked = any(new Proxy([ 'a', 'b' ], { set(to, key, value) { seen.push(typeof key + key + value.length); to[key] = value; return true; } }));
same(loose(asked) + seen.join(), '2001,1,9,9,9,2009string02001,string52009', 'proxy');
console.log('ok');
