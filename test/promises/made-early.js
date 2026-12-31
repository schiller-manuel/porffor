// what is put on promises and typed arrays made before the program starts
const n = process.argv.length > 5 ? 2 : 1;
let failed = 0;
const test = (name, got, want) => { if (String(got) !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); } };
const asked = [];

const plain = Promise.resolve(1), named = Promise.resolve(2), other = Promise.resolve(3), broken = Promise.resolve(4), counted = Promise.resolve(5);
named.f = () => 'f' + n;
Object.defineProperty(named, 'g', { get() { return 'g' + n; } });
function Other(run) { asked.push('other'); run(() => {}, () => {}); }
other.constructor = Other;
Object.defineProperty(broken, 'constructor', { get() { throw new Error('broken'); } });
Object.defineProperty(counted, 'constructor', { get() { asked.push('counted'); return Promise; } });
async function* none() {}

const bytes = new Uint8Array(4), words = new Uint16Array(4), copied = new Float64Array(3);
bytes.f = () => 'f' + n;
Object.defineProperty(words, 'g', { get() { return 'g' + n; } });
copied.constructor = { [Symbol.species]: function (k) { return new Float64Array(k + n); } };

test('functions on promises', named.f() + named.g + plain.f, 'f1g1undefined');
test('functions on typed arrays', bytes.f() + words.g + words.f + bytes.length, 'f1g1undefined4');
test('species of a typed array', copied.slice(0, 2).length, '3');
test('given back', [ plain, named, other, counted ].map(p => Promise.resolve(p) === p), 'true,true,false,true');
test('one by one', [ Promise.resolve(plain) === plain, Promise.resolve(other) === other ], 'true,false');
(async () => {
  test('asked', asked.splice(0), 'counted');
  test('awaited', [ await plain, await named, await other, await counted ], '1,2,3,5');
  test('asked by await', asked.splice(0), 'counted');
  const fails = async f => { try { return await f(); } catch (e) { return e.message; } };
  test('broken', [ await fails(() => broken), await fails(async () => { const g = none(); await g.next(); return (await g.return(broken)).value; }), await fails(() => none().return(broken)) ], 'broken,broken,broken');
  const it = none();
  await it.next();
  test('returned', [ (await it.return(counted)).value, (await it.return(other)).value, asked ], '5,3,counted');
  process.exitCode = failed ? 1 : 0;
})();
