// a typed array made of a list has what was in it before the first value was converted
const P = JSON.parse('{"n":3,"list":[1,2.5,"7",null,true]}');
const N = P.n | 0;
let wrong = 0;
const text = x => ArrayBuffer.isView(x) ? `${x.constructor.name} ${x.length}[${[ ...x ].map(v => Object.is(v, -0) ? '-0' : String(v))}]` : String(x);
const check = (name, f, want) => {
  let got;
  try { got = text(f()); } catch (e) { got = e.constructor.name; }
  if (got === want) return;
  wrong++;
  console.log(name, 'gives', got, 'not', want);
};

const ways = {
  'gets empty': l => { l.length = 0; },
  'gets longer': l => { l.push(7, 8, 9); },
  'has another value': l => { l[2] = 55; },
  'loses the first': l => { l.shift(); },
  'is turned round': l => { l.reverse(); },
  'has another object': l => { l[3] = { valueOf: () => 77 }; },
};
const made = change => {
  const l = [ N, { valueOf() { change(l); return 100; } }, 2, { valueOf: () => N + 1 }, '5' ];
  return l;
};
const texts = change => {
  const l = [ N, { toString() { change(l); return '100'; } }, 2, 4, '5' ];
  return l;
};
const asked = change => {
  const l = [ { [Symbol.toPrimitive](hint) { change(l); return hint === 'number' ? N : 0; } }, 100, 2, 4, '5' ];
  return l;
};
const nested = change => {
  const l = [ N, [ { toString() { change(l); return '100'; } } ], 2, [ 4 ], [ '5' ] ];
  return l;
};
const added = change => {
  const l = JSON.parse('[1,2,3]');
  l[0] = N;
  l[1] = { valueOf() { change(l); return 100; } };
  l[2] = 2;
  l.push(4, 5);
  return l;
};
for (const way in ways) {
  const change = ways[way];
  for (const [ what, make ] of [ [ 'valueOf', made ], [ 'toString', texts ], [ 'toPrimitive', asked ], [ 'a list in it', nested ], [ 'nobody knows', added ] ]) {
    check(`new, ${what}, ${way}`, () => new Int32Array(make(change)), 'Int32Array 5[3,100,2,4,5]');
    check(`from, ${what}, ${way}`, () => Float64Array.from(make(change)), 'Float64Array 5[3,100,2,4,5]');
    check(`from with a function, ${what}, ${way}`, () => Uint8Array.from(make(change), x => x), 'Uint8Array 5[3,100,2,4,5]');
  }
}
check('bigints', () => {
  const l = [ 3n, { valueOf() { l.length = 0; return 100n; } }, 2n ];
  return new BigInt64Array(l);
}, 'BigInt64Array 3[3,100,2]');
check('bigints from', () => {
  const l = [ 3n, { valueOf() { l[2] = 5n; return 100n; } }, 2n ];
  return BigUint64Array.from(l);
}, 'BigUint64Array 3[3,100,2]');
check('holes', () => {
  const l = [ , { valueOf() { l[2] = 5; return 100; } }, , 2 ];
  return new Float32Array(l);
}, 'Float32Array 4[NaN,100,NaN,2]');
check('one that throws', () => {
  const l = [ 1, { valueOf() { l.length = 1; throw new RangeError('no'); } }, 2 ];
  try { return new Float32Array(l); } catch (e) { return `${e.constructor.name} ${l.length}`; }
}, 'RangeError 1');
check('the list afterwards', () => {
  const l = [ N, { valueOf() { l[0] = 'first'; l.push(9); return 100; } }, 2 ], r = new Int8Array(l);
  return `${typeof l[1]} ${l[0]} ${l.length} ${r}`;
}, 'object first 4 3,100,2');
check('two that change it', () => {
  const l = [ { valueOf() { l[2] = 50; return 1; } }, { valueOf() { l[3] = 60; return 2; } }, 3, 4 ];
  return Uint16Array.from(l);
}, 'Uint16Array 4[1,2,3,4]');
check('without objects', () => new Float64Array(P.list), 'Float64Array 5[1,2.5,7,0,1]');
// one value after the other
check('set', () => {
  const l = [ N, { valueOf() { l[2] = 55; return 100; } }, 2 ], r = new Int32Array(4);
  r.set(l);
  return r;
}, 'Int32Array 4[3,100,55,0]');
if (wrong) throw new Error(`${wrong} wrong`);
