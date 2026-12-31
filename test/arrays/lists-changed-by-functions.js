// functions given to array methods change the list they are called for: what is read and written stays inside
const later = x => Math.random() < 0 ? 0 : x;
const said = [];
let k = 0;
const changes = {
  cut: l => { if (k++ === 1) l.length = 3; },
  empty: l => { if (k++ === 1) l.length = 0; },
  shift: l => { if (k++ < 3) l.shift(); },
  splice: l => { if (k++ === 1) l.splice(1, 2); },
  grow: l => { if (k++ < 3) l.push(l[0]); },
  far: l => { if (k++ === 1) l[12] = l[0]; },
  write: l => { if (k++ === 1) l[4] = l[0]; },
  gap: l => { if (k++ === 1) { l.length = 4; l.length = 6; } }
};

const objects = change => {
  const show = x => x === undefined ? '-' : String(x.n);
  const list = () => { const l = []; for (let i = 0; i < 6; i++) l.push({ n: i + later(1) }); k = 0; return l; };
  const line = [];
  const say = (name, x, l) => { line.push(`${name} ${x} ${l.length}:${l.map(show).join('')}`); };
  let l = list(), seen = '';
  say('map', l.map(x => { change(l); return show(x); }).join(''), l);
  l = list();
  say('filter', l.filter(x => { change(l); return x.n & 1; }).map(show).join(''), l);
  l = list();
  l.forEach(x => { change(l); seen += show(x); });
  say('forEach', seen, l);
  l = list();
  say('some', l.some(x => { change(l); return x.n > 5; }), l);
  l = list();
  say('every', l.every(x => { change(l); return x.n < 6; }), l);
  l = list();
  say('find', show(l.find(x => { change(l); return x !== undefined && x.n > 4; })), l);
  l = list();
  say('findIndex', l.findIndex(x => { change(l); return x === undefined; }), l);
  l = list();
  say('findLast', show(l.findLast(x => { change(l); return x !== undefined && x.n < 2; })), l);
  l = list();
  say('findLastIndex', l.findLastIndex(x => { change(l); return x === undefined; }), l);
  l = list();
  say('flatMap', l.flatMap(x => { change(l); return [ show(x), 0 ]; }).join(''), l);
  l = list();
  say('reduce', l.reduce((r, x) => { change(l); return r + show(x); }, ''), l);
  l = list();
  say('reduceRight', l.reduceRight((r, x) => { change(l); return r + show(x); }, ''), l);
  l = list();
  say('sort', l.sort((a, b) => { change(l); return b.n - a.n; }).length, l);
  l = list();
  say('toSorted', l.toSorted((a, b) => { change(l); return b.n - a.n; }).map(show).join(''), l);
  return line.join(', ');
};

const numbers = change => {
  const list = () => { const l = []; for (let i = 0; i < 6; i++) l.push(i + later(0.5)); k = 0; return l; };
  const line = [];
  const say = (name, x, l) => { line.push(`${name} ${x} ${l.length}:${l.join()}`); };
  let l = list();
  say('map', l.map(x => { change(l); return x * 2; }).join(), l);
  l = list();
  say('filter', l.filter(x => { change(l); return x > 1; }).join(), l);
  l = list();
  say('reduce', l.reduce((r, x) => { change(l); return r + x; }, 0), l);
  l = list();
  say('reduceRight', l.reduceRight((r, x) => { change(l); return r * 3 + x; }, 0), l);
  l = list();
  say('findLastIndex', l.findLastIndex(x => { change(l); return x < 1; }), l);
  l = list();
  say('sort', l.sort((a, b) => { change(l); return b - a; }).length, l);
  return line.join(', ');
};

for (const name in changes) said.push(`${name}: ${objects(changes[name])}`, `${name}: ${numbers(changes[name])}`);

const want = [
  'cut: map 123 3:123, filter 13 3:123, forEach 123 3:123, some false 3:123, every true 3:123, find - 3:123, findIndex 3 3:123, findLast 1 3:123, findLastIndex 3 3:123, flatMap 102030 3:123, reduce 123 3:123, reduceRight 65321 3:123, sort 6 6:654321, toSorted 654321 3:123',
  'cut: map 1,3,5,,, 3:0.5,1.5,2.5, filter 1.5,2.5 3:0.5,1.5,2.5, reduce 4.5 3:0.5,1.5,2.5, reduceRight 594.5 3:0.5,1.5,2.5, findLastIndex 0 3:0.5,1.5,2.5, sort 6 6:5.5,4.5,3.5,2.5,1.5,0.5',
  'empty: map 12 0:, filter 1 0:, forEach 12 0:, some false 0:, every true 0:, find - 0:, findIndex 2 0:, findLast - 0:, findLastIndex 3 0:, flatMap 1020 0:, reduce 12 0:, reduceRight 65 0:, sort 6 6:654321, toSorted 654321 0:',
  'empty: map 1,3,,,, 0:, filter 1.5 0:, reduce 2 0:, reduceRight 21 0:, findLastIndex -1 0:, sort 6 6:5.5,4.5,3.5,2.5,1.5,0.5',
  'shift: map 135 3:456, filter 135 3:456, forEach 135 3:456, some false 3:456, every true 3:456, find 5 3:456, findIndex 3 3:456, findLast - 3:456, findLastIndex -1 3:456, flatMap 103050 3:456, reduce 135 3:456, reduceRight 666654 3:456, sort 6 6:654321, toSorted 654321 3:456',
  'shift: map 1,5,9,,, 3:3.5,4.5,5.5, filter 2.5,4.5 3:3.5,4.5,5.5, reduce 7.5 3:3.5,4.5,5.5, reduceRight 1997 3:3.5,4.5,5.5, findLastIndex -1 3:3.5,4.5,5.5, sort 6 6:5.5,4.5,3.5,2.5,1.5,0.5',
  'splice: map 1256 4:1456, filter 15 4:1456, forEach 1256 4:1456, some true 4:1456, every false 4:1456, find 5 4:1456, findIndex 4 4:1456, findLast 1 4:1456, findLastIndex -1 4:1456, flatMap 10205060 4:1456, reduce 1256 4:1456, reduceRight 656541 4:1456, sort 6 6:654321, toSorted 654321 4:1456',
  'splice: map 1,3,9,11,, 4:0.5,3.5,4.5,5.5, filter 1.5,4.5,5.5 4:0.5,3.5,4.5,5.5, reduce 12 4:0.5,3.5,4.5,5.5, reduceRight 1901 4:0.5,3.5,4.5,5.5, findLastIndex 0 4:0.5,3.5,4.5,5.5, sort 6 6:5.5,4.5,3.5,2.5,1.5,0.5',
  'grow: map 123456 9:123456111, filter 135 9:123456111, forEach 123456 9:123456111, some true 9:123456111, every false 9:123456111, find 5 9:123456111, findIndex -1 9:123456111, findLast 1 9:123456111, findLastIndex -1 9:123456111, flatMap 102030405060 9:123456111, reduce 123456 9:123456111, reduceRight 654321 9:123456111, sort 9 9:654321111, toSorted 654321 9:123456111',
  'grow: map 1,3,5,7,9,11 9:0.5,1.5,2.5,3.5,4.5,5.5,0.5,0.5,0.5, filter 1.5,2.5,3.5,4.5,5.5 9:0.5,1.5,2.5,3.5,4.5,5.5,0.5,0.5,0.5, reduce 18 9:0.5,1.5,2.5,3.5,4.5,5.5,0.5,0.5,0.5, reduceRight 1823 9:0.5,1.5,2.5,3.5,4.5,5.5,0.5,0.5,0.5, findLastIndex 0 9:0.5,1.5,2.5,3.5,4.5,5.5,0.5,0.5,0.5, sort 9 9:5.5,4.5,3.5,2.5,1.5,0.5,0.5,0.5,0.5',
  'far: map 123456 13:1234561, filter 135 13:1234561, forEach 123456 13:1234561, some true 13:1234561, every false 13:1234561, find 5 13:1234561, findIndex -1 13:1234561, findLast 1 13:1234561, findLastIndex -1 13:1234561, flatMap 102030405060 13:1234561, reduce 123456 13:1234561, reduceRight 654321 13:1234561, sort 13 13:6543211, toSorted 654321 13:1234561',
  'far: map 1,3,5,7,9,11 13:0.5,1.5,2.5,3.5,4.5,5.5,,,,,,,0.5, filter 1.5,2.5,3.5,4.5,5.5 13:0.5,1.5,2.5,3.5,4.5,5.5,,,,,,,0.5, reduce 18 13:0.5,1.5,2.5,3.5,4.5,5.5,,,,,,,0.5, reduceRight 1823 13:0.5,1.5,2.5,3.5,4.5,5.5,,,,,,,0.5, findLastIndex 0 13:0.5,1.5,2.5,3.5,4.5,5.5,,,,,,,0.5, sort 13 13:5.5,4.5,3.5,2.5,1.5,0.5,,,,,,,0.5',
  'write: map 123416 6:123416, filter 131 6:123416, forEach 123416 6:123416, some true 6:123416, every false 6:123416, find 6 6:123416, findIndex -1 6:123416, findLast 1 6:123416, findLastIndex -1 6:123416, flatMap 102030401060 6:123416, reduce 123416 6:123416, reduceRight 654321 6:123416, sort 6 6:654321, toSorted 654321 6:123416',
  'write: map 1,3,5,7,1,11 6:0.5,1.5,2.5,3.5,0.5,5.5, filter 1.5,2.5,3.5,5.5 6:0.5,1.5,2.5,3.5,0.5,5.5, reduce 14 6:0.5,1.5,2.5,3.5,0.5,5.5, reduceRight 1823 6:0.5,1.5,2.5,3.5,0.5,5.5, findLastIndex 0 6:0.5,1.5,2.5,3.5,0.5,5.5, sort 6 6:5.5,4.5,3.5,2.5,1.5,0.5',
  'gap: map 1234 6:1234, filter 13 6:1234, forEach 1234 6:1234, some false 6:1234, every true 6:1234, find - 6:1234, findIndex 4 6:1234, findLast 1 6:1234, findLastIndex -1 6:1234, flatMap 10203040 6:1234, reduce 1234 6:1234, reduceRight 654321 6:1234, sort 6 6:654321, toSorted 654321 6:1234',
  'gap: map 1,3,5,7,, 6:0.5,1.5,2.5,3.5,,, filter 1.5,2.5,3.5 6:0.5,1.5,2.5,3.5,,, reduce 8 6:0.5,1.5,2.5,3.5,,, reduceRight 1823 6:0.5,1.5,2.5,3.5,,, findLastIndex 0 6:0.5,1.5,2.5,3.5,,, sort 6 6:5.5,4.5,3.5,2.5,1.5,0.5'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
