// big integers in the source text of functions made from strings
const same = (a, b) => { if (a !== b) throw new Error(`${String(a)} instead of ${String(b)}`); };
same(new Function('a', 'return a + ' + 5n + ';')(1), 6);
same(new Function('a', `return a * ${0x10n}n;`)(2n), 32n);
same(new Function('return "' + 123456789012345678901234567890n + '";')(), '123456789012345678901234567890');
const size = 7n;
same(new Function('return ' + size)(), 7);
same((0, eval)('1 + ' + 2n), 3);
console.log('ok');
