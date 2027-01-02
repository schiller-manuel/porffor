// an index as a key is kept as the number it is, and that can be the address of the name asked for
const names = o => [ o.first, o.second, o.third ].join();
const make = keys => { const o = JSON.parse('{}'); keys.forEach((k, i) => { o[k] = i; }); return o; };
// the names are looked for where they were in the last object
const found = names(make([ 0, 'first', 'second', 'third' ]));
if (found !== '1,2,3') throw new Error('names: ' + found);
for (let i = 0; i < 1 << 16; i++) {
  const found = names(make([ i + 3, i, i + 1, i + 2 ]));
  if (found !== ',,') throw new Error(`names next to ${i}: ${found}`);
}
