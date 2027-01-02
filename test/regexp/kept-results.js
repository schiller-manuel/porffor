// index, input, groups and indices of results that live through many collections
const check = (got, want, what) => {
  if (got !== want) throw new Error(what + ': ' + got + ' instead of ' + want);
};

const kept = [];
let garbage = 0;
const fill = n => {
  for (let i = 0; i < n; i++) garbage += [ i, { i }, 'text ' + i ].length;
};

const plain = /(\d+)-(\w+)/;
const named = /(?<number>\d+)-(?<word>\w+)/;
const withIndices = /(?<number>\d+)-(?<word>\w+)/d;
for (let i = 0; i < 3000; i++) {
  const input = 'item ' + i + '-w' + i;
  const re = i % 3 == 0 ? plain : i % 3 == 1 ? named : withIndices;
  const m = i % 2 ? re.exec(input) : input.match(re);
  if (i % 5 == 0) m.extra = { value: 'extra ' + i };
  kept.push(m);
  fill(100);
}

// the arrays are old by now, their new properties are not
for (let i = 0; i < 3000; i += 7) kept[i].late = [ 'late ' + i ];
fill(300000);

for (let i = 0; i < 3000; i++) {
  const m = kept[i];
  check(m.length, 3, 'length of ' + i);
  check(m[0], i + '-w' + i, 'match of ' + i);
  check(m[2], 'w' + i, 'capture of ' + i);
  check(m.index, 5, 'index of ' + i);
  check(m.input, 'item ' + i + '-w' + i, 'input of ' + i);
  if (i % 3 == 0) check(m.groups, undefined, 'groups of ' + i);
    else check(m.groups.number + m.groups.word, i + 'w' + i, 'groups of ' + i);
  if (i % 3 == 2) check(m.indices[2].join() + m.indices.groups.word.join(), (6 + String(i).length + ',' + m.input.length).repeat(2), 'indices of ' + i);
  if (i % 5 == 0) check(m.extra.value, 'extra ' + i, 'extra of ' + i);
  if (i % 7 == 0) check(m.late[0], 'late ' + i, 'late of ' + i);
  check(Object.keys(m).join(), '0,1,2,index,input,groups' + (i % 3 == 2 ? ',indices' : '') + (i % 5 == 0 ? ',extra' : '') + (i % 7 == 0 ? ',late' : ''), 'keys of ' + i);
}

// each result has its own
const a = plain.exec('1-a'), b = plain.exec('22-b');
a.index = 7;
a.groups = 'changed';
delete b.input;
a.length = 1;
check(b.index + ' ' + b.groups + ' ' + b.input + ' ' + a.input + ' ' + a.length + ' ' + b.length, '0 undefined undefined 1-a 1 3', 'changed results');
const c = plain.exec('333-c');
check(c.index + ' ' + c.groups + ' ' + c.input + ' ' + c.length, '0 undefined 333-c 3', 'result after changed ones');

const property = JSON.stringify(Object.getOwnPropertyDescriptor(c, 'index'));
check(property, '{"value":0,"writable":true,"enumerable":true,"configurable":true}', 'descriptor of index');
check(JSON.stringify(Object.getOwnPropertyDescriptor(c, 'length')), '{"value":3,"writable":true,"enumerable":false,"configurable":false}', 'descriptor of length');
