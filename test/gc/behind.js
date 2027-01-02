// A copy of a dictionary starts out as an object without room for values and gets a block of entries, a copy of an
// empty object gets a block for its values later. Such a block must survive wherever it lands, also at the start of
// the page right behind the one that the object ends.
const empty = {};
let waste = null;
const churn = () => {
  for (let i = 0; i < 3000000; i++) waste = { x: i, y: waste === null ? 0 : waste.x };
};

// a page holds up to 512 small objects, so one of the copies ends a page after at most 512 rounds
const keys = 300, dictionary = {};
for (let i = 0; i < keys; i++) dictionary['key' + i] = i;
const copies = [], small = [];
for (let i = 0; i < 600; i++) {
  for (let j = 0; j < 512; j++) small.push({ ...empty });
  const copy = { ...dictionary };
  copy.key7 = i;
  copies.push(copy);
}
churn();

let lost = 0;
for (let i = 0; i < copies.length; i++) {
  let sum = 0;
  for (let j = 0; j < keys; j++) sum += copies[i]['key' + j];
  if (sum !== keys * (keys - 1) / 2 - 7 + i) lost++;
}
if (lost !== 0 || small.length !== 600 * 512) throw new Error(lost + ' copies of a dictionary lost entries');

// one more small object now and then, so that the two kinds of pages shift against each other
const count = 600000, all = new Array(count).fill(null);
let spare = null;
for (let i = 0; i < count; i++) {
  const o = { ...empty };
  all[i] = o;
  if (i % 2 === 0) {
    o.a = i;
    o.b = -i;
  }
  if (i % 512 === 0) spare = { ...empty };
}
churn();

lost = 0;
for (let i = 0; i < count; i += 2) if (all[i].a !== i || all[i].b !== -i) lost++;
if (lost !== 0) throw new Error(lost + ' objects lost their values');
