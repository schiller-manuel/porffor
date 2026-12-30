// top-level statements run while compiling; one that can't is undone and runs at startup
const check = (name, got, want) => { if (got !== want) throw new Error(`${name}: ${got} instead of ${want}`); };
const later = () => Date.now() > 0;

const map = new Map([ [ 'a', 1 ], [ 'b', 2 ], [ 'c', 3 ] ]), set = new Set([ 1, 2, 3 ]);
map.set('d', 4);
set.add(4);
{
  map.delete('a');
  map.set('a', map.get('b'));
  map.set('b', 5);
  set.delete(set.size - 3);
  set.add(set.size);
  later();
}
check('undone', [ ...map ].join(), 'b,5,c,3,d,4,a,2');
check('undone set', [ ...set ].join(), '2,3,4');
map.set('e', map.size);
{
  map.set('e', map.get('e') + 1);
  later();
}
check('undone again', [ ...map ].join(), 'b,5,c,3,d,4,a,2,e,5');

const seen = [];
for (const [ k, v ] of map) {
  seen.push(k + v);
  if (k === 'd') { map.delete('b'); map.set('b', 6); map.delete('e'); }
}
check('changed in for of', seen.join(), 'b5,c3,d4,a2,b6');
seen.length = 0;
map.forEach((v, k) => {
  seen.push(k + v);
  if (k === 'c') { map.delete('d'); map.set('f', 7); }
});
check('changed in forEach', seen.join(), 'c3,a2,b6,f7');

const many = new Map(), all = new Set();
for (let i = 0; i < 30000; i++) { many.set(i * 7, i); all.add(i % 1000); }
let sum = 0;
for (let i = 0; i < 60000; i++) sum += many.get(i) ?? 0;
check('many', `${many.size} ${all.size} ${sum}`, `30000 1000 ${8571 * 8572 / 2}`);
