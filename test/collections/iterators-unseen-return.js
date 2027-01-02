// a return given to iterators through an object that isn't known to be their prototype
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
for (const name of JSON.parse('["Iterator","Object"]')) {
  const p = globalThis[name].prototype, it = [ n, 3 ].values(), before = typeof it.return;
  if (n === 1) p.return = () => 'left';
  const got = `${before} ${it.next().value} ${it.return ? it.return() : 'none'}`;
  delete p.return;
  if (got !== 'undefined 1 left') { failed++; console.log(`${name}: got ${got}`); }
}
process.exit(failed);
