// what a function given to sort does to the array it sorts
const check = (name, l, want) => { const got = `${l.length}: ${l.join()}`; if (got !== want) throw new Error(`${name}: got ${got}, want ${want}`); };

// known while compiling
const grown = [ 3, 1, 2 ];
grown.sort((a, b) => { if (grown.length < 5) grown.push(99); return a - b; });
check('grown', grown, '5: 1,2,3,99,99');
const cut = [ 3, 1, 2 ];
cut.sort((a, b) => { cut.length = 1; return a - b; });
check('cut', cut, '3: 1,2,3');
const texts = [];
for (const n of [ 3, 1, 2 ]) texts.push({ toString() { if (texts.length < 4) texts.push('z'); return String(n); } });
texts.sort();
check('texts', texts, '4: 1,2,3,z');

// only when it runs
const read = () => JSON.parse(process.argv.length > 100 ? '[1]' : '[3,1,2]');
const later = read();
later.sort((a, b) => { if (later.length < 5) later.push(99); return a - b; });
check('grown later', later, '5: 1,2,3,99,99');
const short = read();
short.sort((a, b) => { short.length = 1; return a - b; });
check('cut later', short, '3: 1,2,3');
const many = [];
for (const n of read()) for (let i = 0; i < 7; i++) many.push(n * 7 + i);
many.sort((a, b) => { if (many.length < 30) many.push(0); return b - a; });
check('many', many, '30: 27,26,25,24,23,22,21,20,19,18,17,16,15,14,13,12,11,10,9,8,7,0,0,0,0,0,0,0,0,0');
