// without .localeCompare in the source intl.js isn't there, the comparison in C still has to be
const name = 'locale' + 'Compare';
const compare = (a, b) => a[name](b);
if (compare('b', 'a') !== 1 || compare('\u00e9', 'e') !== 1 || 'x'[name]('y') !== -1) throw new Error([ compare('b', 'a'), compare('\u00e9', 'e'), 'x'[name]('y') ].join());
console.log('ok');
