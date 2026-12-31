// what functions of the language got under a name only known at run time is in copies of them as it was
const check = (got, want, what) => { if (got !== want) throw new Error(`${what}: got ${got}, want ${want}`); };
const name = 'k' + process.argv.length;
RegExp[name] = { deep: 1 };
const t = { ...RegExp }, { ...rest } = RegExp;
check(t[name].deep, 1, 'a copy');
check(rest[name].deep, 1, 'the rest');
check(Object.assign({}, RegExp)[name].deep, 1, 'assigned');
RegExp.other = { deep: 2 };
const u = { ...RegExp };
check(u.other.deep, 2, 'a known name beside it');

// the same for one of the methods all objects have
const dict = { a: { b: 1 } };
Object.prototype.toString[name] = { deep: 3 };
const listed = (o, k) => { const x = { ...o[k] }; return x[name] ? x[name].deep : 'none'; };
check([ 'toString', 'a', 'none', 'valueOf' ].map(n => listed(dict, n)).join(), '3,none,none,none', 'found by name');
console.log('fine');
