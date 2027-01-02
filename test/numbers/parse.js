// text to number: what is read directly and what needs the general way
const same = (what, got, want) => { if (!Object.is(got, want)) throw new Error(what + ': got ' + got + ', want ' + want); };

// text, Number, parseFloat, parseInt, parseInt with 16
const cases = [
  [ '0', 0, 0, 0, 0 ], [ '-0', -0, -0, -0, -0 ], [ '12', 12, 12, 12, 18 ], [ '-12', -12, -12, -12, -18 ], [ '+12', 12, 12, 12, 18 ],
  [ '3.75', 3.75, 3.75, 3, 3 ], [ '-0.1', -0.1, -0.1, -0, -0 ], [ '.5', 0.5, 0.5, NaN, NaN ], [ '5.', 5, 5, 5, 5 ], [ '-.5', -0.5, -0.5, NaN, NaN ],
  [ '', 0, NaN, NaN, NaN ], [ ' ', 0, NaN, NaN, NaN ], [ '.', NaN, NaN, NaN, NaN ], [ '-', NaN, NaN, NaN, NaN ], [ '1.2.3', NaN, 1.2, 1, 1 ],
  [ ' 12 ', 12, 12, 12, 18 ], [ '12 ', 12, 12, 12, 18 ], [ '\n7', 7, 7, 7, 7 ], [ '12px', NaN, 12, 12, 18 ], [ '1_000', NaN, 1, 1, 1 ],
  [ '1e3', 1000, 1000, 1, 483 ], [ '1E-3', 0.001, 0.001, 1, 30 ], [ '1e', NaN, 1, 1, 30 ], [ '2.5e+1', 25, 25, 2, 2 ],
  [ '0x1F', 31, 0, 31, 31 ], [ '-0x1f', NaN, -0, -31, -31 ], [ '0x', NaN, 0, NaN, NaN ], [ '0b11', 3, 0, 0, 2833 ], [ '0o17', 15, 0, 0, 0 ],
  [ '007', 7, 7, 7, 7 ], [ '4.35', 4.35, 4.35, 4, 4 ], [ '0.30000000000000004', 0.30000000000000004, 0.30000000000000004, 0, 0 ],
  [ '9007199254740991', 9007199254740991, 9007199254740991, 9007199254740991, 0x9007199254740991 ],
  [ '9007199254740993', 9007199254740992, 9007199254740992, 9007199254740992, 0x9007199254740993 ],
  [ '1234567890123456789012', 1234567890123456789012, 1234567890123456789012, 1234567890123456789012, 0x1234567890123456789012 ],
  [ '0.000001234567890123456', 0.000001234567890123456, 0.000001234567890123456, 0, 0 ],
  [ 'Infinity', Infinity, Infinity, NaN, NaN ], [ '-Infinity', -Infinity, -Infinity, NaN, NaN ], [ 'infinity', NaN, NaN, NaN, NaN ], [ 'NaN', NaN, NaN, NaN, NaN ],
  [ 'ff', NaN, NaN, NaN, 255 ], [ 'fg', NaN, NaN, NaN, 15 ], [ '5`', NaN, 5, 5, 5 ], [ '5@', NaN, 5, 5, 5 ], [ '5:', NaN, 5, 5, 5 ],
  [ '\u00a012', 12, 12, 12, 18 ], [ '1\u00c1', NaN, 1, 1, 1 ], [ '12\u0416', NaN, 12, 12, 18 ], [ '\u041612', NaN, NaN, NaN, NaN ]
];
for (const [ text, number, float, int, hex ] of cases) {
  const name = JSON.stringify(text);
  same('Number ' + name, Number(text), number);
  same('+ ' + name, +text, number);
  same('parseFloat ' + name, parseFloat(text), float);
  same('parseInt ' + name, parseInt(text), int);
  same('parseInt 10 ' + name, parseInt(text, 10), text === '0x1F' || text === '-0x1f' ? (text[0] === '-' ? -0 : 0) : text === '0x' ? 0 : int);
  same('parseInt 16 ' + name, parseInt(text, 16), hex);
}

// of what is known to be a text, and of a part of one
const none = String(Date.now()).slice(99);
for (const [ text, number, float, int, hex ] of cases) {
  const name = JSON.stringify(text), own = text + none, part = ('0x' + own + '10').slice(2, -2);
  same('a text, parseFloat ' + name, parseFloat(own), float);
  same('a text, parseInt ' + name, parseInt(own), int);
  same('a text, parseInt 16 ' + name, parseInt(own, 16), hex);
  same('a part, Number ' + name, Number(part), number);
  same('a part, parseFloat ' + name, parseFloat(part), float);
  same('a part, parseInt ' + name, parseInt(part), int);
  same('a part, parseInt 16 ' + name, parseInt(part, 16), hex);
}
const RADIXES = [ 0, 2, 7.9, 8, 10, 16, 36, 1, 37, -1, NaN, undefined, 2 ** 32 + 16 ];
for (const [ text, want ] of [ [ '10', '10,2,7,8,10,16,36,NaN,NaN,NaN,10,10,16' ], [ '0x10', '16,0,0,0,0,16,42804,NaN,NaN,NaN,16,16,16' ], [ '-0X1f', '-31,0,0,0,0,-31,-42819,NaN,NaN,NaN,-31,-31,-31' ], [ ' 79z', '79,NaN,NaN,7,79,121,9431,NaN,NaN,NaN,79,79,121' ], [ '+129', '129,1,9,10,129,297,1377,NaN,NaN,NaN,129,129,297' ], [ 'x1', 'NaN,NaN,NaN,NaN,NaN,NaN,1189,NaN,NaN,NaN,NaN,NaN,NaN' ], [ '0', '0,0,0,0,0,0,0,NaN,NaN,NaN,0,0,0' ], [ '1z_\u0100', '1,1,1,1,1,1,71,NaN,NaN,NaN,1,1,1' ] ]) {
  same('radixes of ' + text, RADIXES.map(r => parseInt(text + none, r)).join(), want);
}

same('radix 2', parseInt('1012', 2), 5);
same('radix 36', parseInt('zZ', 36), 1295);
same('radix 1', parseInt('1', 1), NaN);
same('radix 37', parseInt('1', 37), NaN);

// numbers go through their text
for (const [ x, want ] of [ [ 0, 0 ], [ -0, 0 ], [ 1.9, 1 ], [ -1.9, -1 ], [ -0.5, -0 ], [ 1e-6, 0 ], [ 9e-7, 9 ], [ 1e20, 1e20 ], [ 1.5e21, 1 ], [ NaN, NaN ], [ Infinity, NaN ] ]) {
  same('parseInt of ' + x, parseInt(x), want);
  same('parseInt 10 of ' + x, parseInt(x, 10), want);
}
same('parseInt of a number with 16', parseInt(12.7, 16), 18);

const json = text => { try { return JSON.parse(text); } catch (e) { return e.name; } };
for (const [ text, want ] of [ [ '0', 0 ], [ '-0', -0 ], [ '12.5', 12.5 ], [ '-7', -7 ], [ '1e2', 100 ], [ ' 3 ', 3 ], [ '0.30000000000000004', 0.30000000000000004 ],
  [ '01', 'SyntaxError' ], [ '-01', 'SyntaxError' ], [ '1.', 'SyntaxError' ], [ '-', 'SyntaxError' ], [ '-.5', 'SyntaxError' ], [ '.5', 'SyntaxError' ], [ '+1', 'SyntaxError' ], [ '1.2.3', 'SyntaxError' ], [ '0x1', 'SyntaxError' ] ]) {
  same('JSON ' + text, json(text), want);
  const inArray = json('[' + text + ',2]');
  same('JSON in an array ' + text, typeof inArray === 'string' ? inArray : inArray[0], want);
}

console.log('ok');
