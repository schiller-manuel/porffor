// top-level variables that code made at run time and the global object write to

let failed = 0;
const same = (actual, expected, what) => {
  if (Object.is(actual, expected)) return;
  failed++;
  console.log(`${what}: ${String(actual)}, expected ${String(expected)}`);
};

var byCode = 1, byName = 1, byThis = 1;
let letByCode = 1, notByName = 1;
const read = () => {
  const a = byCode, b = letByCode, c = byName, d = byThis, e = notByName;
  return [ typeof a, a, typeof b, b, typeof c, c, typeof d, d, typeof e, e ].join(' ');
};
same(read(), 'number 1 number 1 number 1 number 1 number 1', 'before');

Function('byCode = "text"; letByCode = "more"')();
globalThis.byName = 'name';
globalThis.notByName = 'a property only';
this.byThis = 'this';
same(read(), 'string text string more string name string this number 1', 'in a function');
same([ typeof byCode, byCode, typeof letByCode, letByCode, typeof byName, byName, typeof byThis, byThis, typeof notByName, notByName ].join(' '),
  'string text string more string name string this number 1', 'at the top');
same(byCode + 1, 'text1', 'added to');

if (failed) throw new Error(`${failed} failed`);
