// sets and the keys of maps hold 0 where -0 was added, while compiling and at run time
const check = (name, got, want) => { if (!Object.is(got, want)) throw new Error(`${name}: ${Object.is(got, -0) ? '-0' : got} instead of ${Object.is(want, -0) ? '-0' : want}`); };
const listed = set => {
  const out = Array(set.size);
  let i = -1;
  set.forEach(x => { out[++i] = x; });
  return out;
};

const kinds = nought => {
  const made = new Set([ , nought ]), added = new Set().add(nought), map = new Map([ [ nought, nought ] ]), put = new Map().set(nought, nought);
  return [
    listed(made)[1], listed(added)[0], [ ...made ][1], [ ...added.keys() ][0], [ ...added.values() ][0], ...[ ...added.entries() ][0],
    [ ...map.keys() ][0], [ ...put.keys() ][0], [ ...put ][0][0]
  ];
};
const values = map => {
  const out = [];
  map.forEach((v, k) => out.push(k, v));
  return out;
};

const early = kinds(-0), kept = values(new Map([ [ -0, -0 ] ]));
const nought = process.argv.length > 99 ? 1 : -0;
const late = kinds(nought), keptLate = values(new Map().set(nought, nought));
early.forEach((x, i) => check(`while compiling ${i}`, x, 0));
late.forEach((x, i) => check(`at run time ${i}`, x, 0));
check('key', kept[0], 0);
check('value', kept[1], -0);
check('key at run time', keptLate[0], 0);
check('value at run time', keptLate[1], -0);

// how lodash finds out whether it can use sets
const noop = () => {};
const createSet = !(Set && 1 / listed(new Set([ , -0 ]))[1] === Infinity) ? noop : values => new Set(values);
check('createSet', createSet([ 1, 1 ])?.size, 1);
