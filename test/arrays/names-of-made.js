// arrays that methods make can get properties too
import assert from 'node:assert';
const later = process.argv[9] ?? '', s = 'a,b,a' + later, numbers = [ 3, 1, 2 + later.length ];

// a function each, so that each has a layout of its own
const made = {
  split: () => { const a = s.split(','); a.size = 'x'; return [ a.size, a.length, a[1] ]; },
  splitByRegex: () => { const a = s.split(/,/); a.size = 'x'; return [ a.size, a.length, a[1] ]; },
  splitWithGroups: () => { const a = s.split(/(,)/); a.size = 'x'; return [ a.size, a.length, a[1] ]; },
  units: () => { const a = s.split(''); a.size = 'x'; return [ a.size, a.length, a[1] ]; },
  matches: () => { const a = s.match(/\w/g); a.size = 'x'; return [ a.size, a.length, a[1] ]; },
  match: () => { const a = s.match(/(b),/); a.size = 'x'; return [ a.size, a.length, a[1] ]; },
  matchWithIndex: () => { const a = s.match(/(b),/); a.size = 'x'; return [ a.size, a.length, a[1], a.index, a.input ]; },
  exec: () => { const a = /(b),/.exec(s); a.size = 'x'; return [ a.size, a.length, a[1] ]; },
  slice: () => { const a = numbers.slice(1); a.size = 'x'; return [ a.size, a.length, a[1] ]; },
  sized: () => { const a = Array(numbers.length + 40); a.size = 'x'; return [ a.size, a.length, a[1] ]; }
};
const wanted = {
  split: 'x,3,b', splitByRegex: 'x,3,b', splitWithGroups: 'x,5,,', units: 'x,5,,', matches: 'x,3,b',
  match: 'x,2,b', matchWithIndex: 'x,2,b,2,a,b,a', exec: 'x,2,b', slice: 'x,2,2', sized: 'x,43,'
};
for (const name in made) assert.equal(made[name]().join(), wanted[name], name);

// not given to all of them, and what was in their place before is garbage
const kept = [];
for (let i = 0; i < 60000; i++) {
  const text = i + ',' + i % 7, a = text.split(','), m = text.match(/,(\d)/);
  if (i % 3 === 0) { a.late = [ i ]; m.late = text; }
  if (i % 100 < 2) kept.push([ i, a, m ]);
}
for (const [ i, a, m ] of kept) {
  assert.equal(a.late?.[0], i % 3 === 0 ? i : undefined);
  assert.equal(m.late, i % 3 === 0 ? i + ',' + i % 7 : undefined);
  assert.equal(a[1] + m[1] + m.length, '' + i % 7 + i % 7 + 2);
}
console.log('ok');
