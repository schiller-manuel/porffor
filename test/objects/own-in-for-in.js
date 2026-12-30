// hasOwnProperty and Object.hasOwn in a for...in loop, asked about other objects than the one of the loop and with its key and object elsewhere
const has = Object.prototype.hasOwnProperty;
let failed = 0;
const test = (name, want, got) => { if (String(got) !== want) { failed++; console.log(`${name}: got ${got}, want ${want}`); } };
const other = (o, x) => {
  const r = [];
  for (const k in o) {
    const held = has.bind(x);
    r.push(has.call(x, k, o), has.call(k, o), x.hasOwnProperty(k, o), x.hasOwnProperty(o, k), Object.hasOwn(x, k, o), Object.hasOwn(k, o), held.call(o, k), held(k, o));
  }
  return r.map(Number).join('');
};
const same = (o, change) => {
  const r = [];
  for (const k in o) {
    r.push(has.call(o, k), o.hasOwnProperty(k), Object.hasOwn(o, k));
    change(o, k);
    r.push(has.call(o, k), o.hasOwnProperty(k), Object.hasOwn(o, k));
  }
  return r.map(Number).join('');
};
const nested = (o, x) => {
  let r = '';
  for (const k in o) for (const l in x) r += Number(has.call(o, l)) + Number(has.call(x, k)) + Number(has.call(o, k)) + Number(has.call(x, l));
  return r;
};
const read = JSON.parse('{"a":1,"b":2}'), some = JSON.parse('{"a":1}'), below = Object.create({ c: 3 }, { a: { value: 1, enumerable: true } });
test('another object', '0000000000000000', other(read, {}));
test('another object with some of the keys', '1010101100000000', other(read, some));
test('known objects', '0000000000000000', other({ a: 1, b: 2 }, { c: 1 }));
test('nothing changes', '111111111111', same(read, () => {}));
test('deleted meanwhile', '111000111000', same({ ...read }, (o, k) => { delete o[k]; }));
test('inherited', '111111000000', same(below, () => {}));
test('two loops', '43', nested(read, some));
if (failed) process.exit(1);
