// weak maps and sets that are old already and grow while the collector is at work keep what they have
class Key { constructor(n) { this.n = n; } }
const count = Number(JSON.parse('16000')), keys = [], waste = [];
for (let i = 0; i < count + 14; i++) keys.push(new Key(i));
for (let i = 0; i < 100; i++) waste.push(i);

let lost = 0, garbage = null;
for (let round = 0; round < 6; round++) {
  const maps = [], sets = [];
  for (let k = 0; k < count; k++) {
    maps.push(new WeakMap());
    sets.push(new WeakSet());
  }
  for (let n = 0; n < 14; n++) for (let k = 0; k < count; k++) {
    // there is room for 6, 12, 24 of them
    if (n === 0 || n === 6 || n === 12) for (let i = 0; i < 8; i++) garbage = waste.slice();
    maps[k].set(keys[k + n], k - n);
    sets[k].add(keys[k + n]);
  }
  for (let k = 0; k < count; k++) for (let n = 0; n < 14; n++) {
    if (maps[k].get(keys[k + n]) !== k - n || !sets[k].has(keys[k + n])) lost++;
  }
}
if (lost !== 0 || garbage.length !== 100) throw new Error(`lost ${lost}`);
console.log('ok');
