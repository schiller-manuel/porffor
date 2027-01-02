// locale functions reached by a computed name in a program that uses Intl only for something else
const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, expected ${want}`);
};
check('Intl', new Intl.NumberFormat('de').format(1234.5), '1.234,5');
const at = new Date(2024, 5, 1), number = 4.5, big = 5n, list = [ 1, 2 ], word = 'Ab', wide = 'Ab€';
for (const name of [ 'toLocaleString', 'toLocaleDateString', 'toLocaleTimeString' ]) check(name, typeof at[name](), 'string');
for (const name of [ 'toLocaleString' ]) check(name, `${number[name]()} ${big[name]()} ${list[name]()}`, '4.5 5 1,2');
for (const x of [ word, wide ]) check(x, [ 'toLocaleLowerCase', 'toLocaleUpperCase', 'localeCompare' ].map(name => x[name](name === 'localeCompare' ? x : 'en')).join(), x === word ? 'ab,AB,0' : 'ab€,AB€,0');
console.log('ok');
