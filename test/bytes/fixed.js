// the elements of typed arrays can't be made read-only, and views whose length can change stay open for new properties
const never = () => Math.random() > 2, any = x => JSON.parse(never() ? '1' : 'null') ?? x;
const eq = (got, want, name) => { if (String(got) !== String(want)) throw new Error(`${name}: ${got}, not ${want}`); };
const room = (n, most) => new ArrayBuffer(n, { maxByteLength: most });
const state = x => [ Object.isExtensible(x), Object.isSealed(x), Object.isFrozen(x), ...Object.values(Object.getOwnPropertyDescriptor(x, 'own')) ];
const after = (x, f) => {
  x.own = 1;
  let told = '';
  try { f(x); } catch (e) { told = `${e.name}: ${e.message} `; }
  return told + state(x);
};
const freeze = x => Object.freeze(x), seal = x => Object.seal(x), close = x => Object.preventExtensions(x);
const open = 'true,false,false,1,true,true,true', closed = 'false,false,false,1,true,true,true', sealed = 'false,true,false,1,true,true,false', frozen = 'false,true,true,1,false,true,false';

for (const u of [ x => x, any ]) {
  const full = { bytes: () => new Uint8Array(3), big: () => new BigInt64Array(2), floats: () => new Float32Array([ 1 ]), part: () => new Uint16Array(4).subarray(1, 2), buffer: () => Buffer.from('ab') };
  for (const k in full) {
    eq(after(u(full[k]()), freeze).slice(0, 62), 'TypeError: Cannot freeze array buffer views with elements fals', 'freeze ' + k);
    eq(after(u(full[k]()), seal).slice(0, 60), 'TypeError: Cannot seal array buffer views with elements fals', 'seal ' + k);
    eq(after(u(full[k]()), close), closed, 'close ' + k);
  }
  const none = { bytes: () => new Uint8Array(0), big: () => new BigInt64Array(0), view: () => new DataView(new ArrayBuffer(3)), buffer: () => new ArrayBuffer(3) };
  for (const k in none) {
    eq(after(u(none[k]()), freeze), frozen, 'freeze ' + k);
    eq(after(u(none[k]()), seal), sealed, 'seal ' + k);
    eq(after(u(none[k]()), close), closed, 'close ' + k);
  }
  const changing = { follows: () => new Uint8Array(room(2, 4)), none: () => new Uint8Array(room(0, 4)), fixed: () => new Uint8Array(room(4, 8), 0, 2) };
  for (const k in changing) {
    for (const f of [ freeze, seal, close ]) eq(after(u(changing[k]()), f).replace(/ .* /, ' '), 'TypeError: ' + open, k);
    eq(Reflect.preventExtensions(u(changing[k]())), false, 'Reflect ' + k);
  }
  eq(Reflect.preventExtensions(u(new Uint8Array(3))), true, 'Reflect bytes');
  eq(after(u(new Uint8Array(new SharedArrayBuffer(4))), close), closed, 'close shared');
}
