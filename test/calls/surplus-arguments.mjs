// arguments beyond those a function looks at aren't made numbers or texts
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
let n = 0;
const o = { valueOf() { n++; return 1; }, toString() { n++; return '1'; } };
let out = [];
const t = (name, f) => { n = 0; let r; try { r = f(); if (typeof r == 'object') r = JSON.stringify(r); } catch (e) { r = e.name; } out.push(name + ' ' + r + ' ' + n); };
const all = (one, a, text, l, u) => {
  const d = new Date(Date.UTC(2020, one, 2, 3, 4, 5, 6)), b = new Uint8Array(4);
  t('atan2', () => Math.atan2(one, 2, o));
  t('pow', () => Math.pow(2, one, o));
  t('floor', () => Math.floor(one / 2, o));
  t('imul', () => Math.imul(one, 4, o));
  t('random', () => typeof Math.random(o));
  t('max', () => Math.max(0, o));
  t('hypot', () => Math.hypot(0, o));
  t('isNaN', () => isNaN(1, o));
  t('parseInt', () => parseInt('11', 2, o));
  t('parseFloat', () => parseFloat('1.5', o));
  t('Number', () => Number('7', o));
  t('String', () => String('7', o));
  t('new Number', () => new Number(3, o) + 0);
  t('charAt', () => text.charAt(1, o));
  t('slice', () => text.slice(1, 2, o));
  t('substring', () => text.substring(1, 2, o));
  t('substr', () => text.substr(1, 1, o));
  t('at', () => text.at(-1, o));
  t('codePointAt', () => text.codePointAt(1, o));
  t('charCodeAt', () => text.charCodeAt(1, o));
  t('indexOf', () => (text + 'b').indexOf('b', 2, o));
  t('lastIndexOf', () => (text + 'b').lastIndexOf('b', 2, o));
  t('includes', () => (text + 'b').includes('b', 2, o));
  t('startsWith', () => (text + 'b').startsWith('b', 1, o));
  t('endsWith', () => (text + 'b').endsWith('b', 2, o));
  t('padStart', () => 'a'.padStart(3, 'x', o));
  t('padEnd', () => 'a'.padEnd(3, 'x', o));
  t('repeat', () => 'ab'.repeat(2, o));
  t('split', () => 'a,b,c'.split(',', 2, o));
  t('trim', () => ' a '.trim(o));
  t('toUpperCase', () => 'a'.toUpperCase(o));
  t('replace', () => text.replace('b', 'x', o));
  t('concat', () => 'a'.concat('b', o));
  t('fromCharCode', () => String.fromCharCode(65, o).length);
  t('toFixed', () => (one * 1.55).toFixed(1, o));
  t('toPrecision', () => (one * 1.55).toPrecision(2, o));
  t('toExponential', () => (one * 155).toExponential(1, o));
  t('radix', () => (one * 255).toString(16, o));
  t('bool', () => true.toString(o));
  t('array at', () => l.at(-1, o));
  t('array slice', () => l.slice(1, 3, o));
  t('array indexOf', () => l.indexOf(1, 1, o));
  t('array lastIndexOf', () => l.lastIndexOf(1, 2, o));
  t('array includes', () => l.includes(2, 0, o));
  t('array fill', () => l.slice().fill(0, 1, 2, o));
  t('array copyWithin', () => l.slice().copyWithin(0, 1, 2, o));
  t('array with', () => l.with(0, 9, o));
  t('array join', () => l.join('-', o));
  t('array flat', () => [ [ 1, [ 2 ] ] ].flat(1, o));
  t('array splice', () => l.slice().splice(1, 1, 5, o).length);
  t('array concat', () => l.concat(1, o).length);
  t('array push', () => l.slice().push(1, o));
  t('array pop', () => l.slice().pop(o));
  t('array reduce', () => l.reduce((a, b) => a + b, 0, o));
  t('array sort', () => l.slice().sort((a, b) => b - a, o));
  t('typed fill', () => b.fill(7, 1, 2, o).join());
  t('typed slice', () => b.slice(1, 3, o).join());
  t('typed subarray', () => b.subarray(1, 3, o).join());
  t('typed set', () => (b.set([ 1 ], 1, o), b.join()));
  t('typed at', () => b.at(1, o));
  t('new typed', () => new Uint8Array(3, o, o).join());
  t('new typed 2', () => new Uint8Array(b.buffer, 1, 2, o).join());
  t('buffer', () => new ArrayBuffer(4, u, o).byteLength);
  t('view', () => new DataView(b.buffer, 0, 4, o).getUint8(1, o));
  t('view 16', () => new DataView(b.buffer).getUint16(0, true, o));
  t('set view', () => new DataView(b.buffer).setUint8(0, 5, o));
  t('UTC', () => Date.UTC(2020, 1, 1, 0, 0, 0, 0, o));
  t('parse', () => Date.parse('2020-01-01T00:00:00Z', o));
  t('new Date', () => new Date(2020, 1, 1, 0, 0, 0, 0, o).getFullYear());
  t('new Date 1', () => new Date(5, u, 1, 0, 0, 0, 0, o).getFullYear() + '');
  t('setMilliseconds', () => d.setUTCMilliseconds(5, o));
  t('setSeconds', () => d.setUTCSeconds(5, 6, o));
  t('setMinutes', () => d.setUTCMinutes(5, 6, 7, o));
  t('setHours', () => d.setUTCHours(5, 6, 7, 8, o));
  t('setDate', () => d.setUTCDate(5, o));
  t('setMonth', () => d.setUTCMonth(5, 6, o));
  t('setFullYear', () => d.setUTCFullYear(2021, 6, 7, o));
  t('setTime', () => d.setTime(5, o));
  t('getTime', () => d.getTime(o));
  t('keys', () => Object.keys({ a: 1 }, o));
  t('has', () => Object.hasOwn({ a: 1 }, 'a', o));
  t('own', () => ({ a: 1 }).hasOwnProperty('a', o));
  t('is', () => Object.is(1, 1, o));
  t('BigInt', () => String(BigInt(5, o)));
  t('asIntN', () => String(BigInt.asIntN(8, 255n, o)));
  t('Symbol', () => String(Symbol('a', o)));
  t('encode', () => encodeURIComponent('a b', o));
  t('escape', () => escape('a b', o));
  t('test', () => /a/.test('a', o));
  t('exec', () => /a/.exec('a', o)[0]);
  t('search', () => 'xa'.search(/a/, o));
  t('error', () => new Error('a', u, o).message);
  t('json', () => JSON.stringify({ a: 1 }, null, 0, o));
  t('parse json', () => JSON.parse('[1]', u, o).length);
  t('map get', () => new Map([ [ 1, 2 ] ], o).get(1, o));
  t('promise', () => typeof Promise.resolve(1, o));
  t('list floor', () => Math.floor(...[ 1.5, o ]));
  t('list slice', () => text.slice(...[ 1, 2, o ]));
  t('list call', () => Math.pow.call(null, 2, 3, o));
  t('list apply', () => Math.pow.apply(null, [ 2, 3, o ]));
  t('list reflect', () => Reflect.apply(Math.trunc, null, [ 2.5, o ]));
  t('bound', () => Math.pow.bind(null, 2, 3)(o));
  for (const f of [ Math.floor, Math.trunc ]) t('either', () => f(2.5, o));
};
all(1, 'a', 'abc', [ 1, 2, 3, 1 ]);
for (const x of out) say(x);
out = [];
const late = JSON.parse(process.argv.length ? '[1,"a","abc",[1,2,3,1]]' : '[]');
all(...late);
for (const x of out) say(x);

const want = [
  'atan2 0.4636476090008061 0',
  'pow 2 0',
  'floor 0 0',
  'imul 4 0',
  'random number 0',
  'max 1 1',
  'hypot 1 1',
  'isNaN false 0',
  'parseInt 3 0',
  'parseFloat 1.5 0',
  'Number 7 0',
  'String 7 0',
  'new Number 3 0',
  'charAt b 0',
  'slice b 0',
  'substring b 0',
  'substr b 0',
  'at c 0',
  'codePointAt 98 0',
  'charCodeAt 98 0',
  'indexOf 3 0',
  'lastIndexOf 1 0',
  'includes true 0',
  'startsWith true 0',
  'endsWith true 0',
  'padStart xxa 0',
  'padEnd axx 0',
  'repeat abab 0',
  'split ["a","b"] 0',
  'trim a 0',
  'toUpperCase A 0',
  'replace axc 0',
  'concat ab1 1',
  'fromCharCode 2 1',
  'toFixed 1.6 0',
  'toPrecision 1.6 0',
  'toExponential 1.6e+2 0',
  'radix ff 0',
  'bool true 0',
  'array at 1 0',
  'array slice [2,3] 0',
  'array indexOf 3 0',
  'array lastIndexOf 0 0',
  'array includes true 0',
  'array fill [1,0,3,1] 0',
  'array copyWithin [2,2,3,1] 0',
  'array with [9,2,3,1] 0',
  'array join 1-2-3-1 0',
  'array flat [1,[2]] 0',
  'array splice 1 0',
  'array concat 6 0',
  'array push 6 0',
  'array pop 1 0',
  'array reduce 7 0',
  'array sort [3,2,1,1] 0',
  'typed fill 0,7,0,0 0',
  'typed slice 7,0 0',
  'typed subarray 7,0 0',
  'typed set 0,1,0,0 0',
  'typed at 1 0',
  'new typed 0,0,0 0',
  'new typed 2 1,0 0',
  'buffer 4 0',
  'view 1 0',
  'view 16 256 0',
  'set view undefined 0',
  'UTC 1580515200000 0',
  'parse 1577836800000 0',
  'new Date 2020 0',
  'new Date 1 NaN 0',
  'setMilliseconds 1580612645005 0',
  'setSeconds 1580612645006 0',
  'setMinutes 1580612706007 0',
  'setHours 1580619967008 0',
  'setDate 1580879167008 0',
  'setMonth 1591419967008 0',
  'setFullYear 1625634367008 0',
  'setTime 5 0',
  'getTime 5 0',
  'keys ["a"] 0',
  'has true 0',
  'own true 0',
  'is true 0',
  'BigInt 5 0',
  'asIntN -1 0',
  'Symbol Symbol(a) 0',
  'encode a%20b 0',
  'escape a%20b 0',
  'test true 0',
  'exec a 0',
  'search 1 0',
  'error a 0',
  'json {"a":1} 0',
  'parse json 1 0',
  'map get 2 0',
  'promise object 0',
  'list floor 1 0',
  'list slice b 0',
  'list call 8 0',
  'list apply 8 0',
  'list reflect 2 0',
  'bound 8 0',
  'either 2 0',
  'either 2 0',
  'atan2 0.4636476090008061 0',
  'pow 2 0',
  'floor 0 0',
  'imul 4 0',
  'random number 0',
  'max 1 1',
  'hypot 1 1',
  'isNaN false 0',
  'parseInt 3 0',
  'parseFloat 1.5 0',
  'Number 7 0',
  'String 7 0',
  'new Number 3 0',
  'charAt b 0',
  'slice b 0',
  'substring b 0',
  'substr b 0',
  'at c 0',
  'codePointAt 98 0',
  'charCodeAt 98 0',
  'indexOf 3 0',
  'lastIndexOf 1 0',
  'includes true 0',
  'startsWith true 0',
  'endsWith true 0',
  'padStart xxa 0',
  'padEnd axx 0',
  'repeat abab 0',
  'split ["a","b"] 0',
  'trim a 0',
  'toUpperCase A 0',
  'replace axc 0',
  'concat ab1 1',
  'fromCharCode 2 1',
  'toFixed 1.6 0',
  'toPrecision 1.6 0',
  'toExponential 1.6e+2 0',
  'radix ff 0',
  'bool true 0',
  'array at 1 0',
  'array slice [2,3] 0',
  'array indexOf 3 0',
  'array lastIndexOf 0 0',
  'array includes true 0',
  'array fill [1,0,3,1] 0',
  'array copyWithin [2,2,3,1] 0',
  'array with [9,2,3,1] 0',
  'array join 1-2-3-1 0',
  'array flat [1,[2]] 0',
  'array splice 1 0',
  'array concat 6 0',
  'array push 6 0',
  'array pop 1 0',
  'array reduce 7 0',
  'array sort [3,2,1,1] 0',
  'typed fill 0,7,0,0 0',
  'typed slice 7,0 0',
  'typed subarray 7,0 0',
  'typed set 0,1,0,0 0',
  'typed at 1 0',
  'new typed 0,0,0 0',
  'new typed 2 1,0 0',
  'buffer 4 0',
  'view 1 0',
  'view 16 256 0',
  'set view undefined 0',
  'UTC 1580515200000 0',
  'parse 1577836800000 0',
  'new Date 2020 0',
  'new Date 1 NaN 0',
  'setMilliseconds 1580612645005 0',
  'setSeconds 1580612645006 0',
  'setMinutes 1580612706007 0',
  'setHours 1580619967008 0',
  'setDate 1580879167008 0',
  'setMonth 1591419967008 0',
  'setFullYear 1625634367008 0',
  'setTime 5 0',
  'getTime 5 0',
  'keys ["a"] 0',
  'has true 0',
  'own true 0',
  'is true 0',
  'BigInt 5 0',
  'asIntN -1 0',
  'Symbol Symbol(a) 0',
  'encode a%20b 0',
  'escape a%20b 0',
  'test true 0',
  'exec a 0',
  'search 1 0',
  'error a 0',
  'json {"a":1} 0',
  'parse json 1 0',
  'map get 2 0',
  'promise object 0',
  'list floor 1 0',
  'list slice b 0',
  'list call 8 0',
  'list apply 8 0',
  'list reflect 2 0',
  'bound 8 0',
  'either 2 0',
  'either 2 0'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
