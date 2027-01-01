// a program that takes next away from the iterators
function check(name, actual, expected) {
  if (!Object.is(actual, expected)) throw new Error(name + ': got ' + String(actual) + ', expected ' + String(expected));
}

const sum = s => { let r = 0; for (const v of s.values()) r += v; return r; };
const pairs = s => { let r = 0; for (const [ a, b ] of s.entries()) r += a * b; return r; };
const set = new Set([ 2, 3 ]);
check('values', sum(set), 5);
check('entries', pairs(set), 13);

delete set.keys().__proto__.next;
for (const f of [ sum, pairs ]) {
  let error = 'nothing';
  try { f(set); } catch (e) { error = e.name; }
  check('without next', error, 'TypeError');
}

console.log('ok');
