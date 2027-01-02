// what shapes refer to stays alive through minor collections: tables, descriptors, keys, and key indexes built long after the shape
const old = [];
for (let i = 0; i < 400; i++) {
  const o = {};
  for (let k = 0; k < 16; k++) o['key' + i + '_' + k] = i * 100 + k;
  old.push(o);
}
// enough that stays for collections of only what is new
const keep = [];
for (let i = 0; i < 150000; i++) keep.push({ a: i, b: [i, i + 1] });

let sum = 0;
const churn = n => {
  let last = null;
  for (let i = 0; i < n; i++) {
    const row = [i, i, i, i, i, i];
    last = { row, text: 'x' + i };
    sum += last.row.length;
  }
};

churn(200000);
let round = 0;
for (let from = 0; from < 400; from += 40) {
  // the first lookup by a computed key builds the index of an old shape
  for (let i = from; i < from + 40; i++) {
    const key = 'key' + i + '_' + (round % 16);
    if (old[i][key] !== i * 100 + round % 16) throw new Error('lookup of ' + key);
    if ((key + 'x') in old[i]) throw new Error('found ' + key + 'x');
  }
  // new shapes, children of old and of new ones
  for (let i = 0; i < 40; i++) {
    const o = { ['new' + round + '_' + i]: i };
    for (let k = 0; k < 14; k++) o['n' + round + '_' + i + '_' + k] = k;
    old.push(o);
  }
  churn(120000);
  for (let i = 0; i < from + 40; i++) for (let k = 0; k < 16; k += 5) {
    if (old[i]['key' + i + '_' + k] !== i * 100 + k) throw new Error('later lookup of key' + i + '_' + k);
  }
  round++;
}
for (let r = 0; r < round; r++) for (let i = 0; i < 40; i++) {
  const o = old[400 + r * 40 + i];
  if (Object.keys(o).length !== 15 || o['new' + r + '_' + i] !== i || o['n' + r + '_' + i + '_13'] !== 13) throw new Error('new shape ' + r + ' ' + i);
}
if (sum !== 1400000 * 6) throw new Error('sum ' + sum);
if (keep[149999].b[1] !== 150000) throw new Error('kept');
