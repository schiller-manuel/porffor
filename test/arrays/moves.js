// values that a method moves inside of an array are still found by a collection that only looks at what was written
const make = n => n % 3 === 0 ? { id: n } : n % 3 === 1 ? 'text ' + n : [ n, { id: n } ];
const id = v => typeof v === 'string' ? Number(v.slice(5)) : Array.isArray(v) ? v[1].id : v.id;

let old = [];
const churn = rounds => {
  for (let i = 0; i < rounds; i++) {
    const row = [];
    for (let j = 0; j < 40; j++) row.push(make(-1 - j * 3 % 7));
    old[i % 11] = row;
    old[11 + i % 5] = 'garbage ' + i;
  }
};

const methods = {
  reverse: list => { list.reverse(); },
  shift: list => { for (let i = 0; i < 90; i++) list.shift(); },
  unshift: list => { list.unshift(make(1), make(2), make(3)); },
  'splice out': list => { list.splice(5, 130); },
  'splice in': list => { list.splice(5, 1, ...list.slice(0, 80)); },
  copyWithin: list => { list.copyWithin(0, list.length - 100); },
  sort: list => { list.sort((a, b) => id(b) - id(a)); },
  swap: list => { for (let i = 0, j = list.length - 1; i < j; i++, j--) [ list[i], list[j] ] = [ list[j], list[i] ]; },
  fill: list => { list.fill(make(4), 3, 120); }
};

// minor collections start above 8 MB
const ballast = 'x'.repeat(12000000);
const lists = [];
for (const name in methods) for (let i = 0; i < 12; i++) {
  const list = [];
  for (let j = 0; j < 150 + i * 60; j++) list.push(make(j));
  lists.push({ name, list });
}

let next = 1000;
for (let round = 0; round < 4; round++) {
  churn(7000);
  const want = lists.map(({ name, list }) => {
    // new values at one end only, so that they move to where nothing was written
    for (let i = 0; i < 40; i++) {
      if (round % 2) list[i] = make(next++);
        else list[list.length - 1 - i] = make(next++);
    }
    methods[name](list);
    return list.map(id);
  });
  churn(7000);
  for (let i = 0; i < lists.length; i++) {
    const { name, list } = lists[i];
    if (list.length !== want[i].length) throw new Error(name + ': length ' + list.length + ', want ' + want[i].length);
    for (let j = 0; j < list.length; j++) if (id(list[j]) !== want[i][j]) throw new Error(name + ': round ' + round + ', element ' + j + ' is lost');
    while (list.length < 150) list.push(make(next++));
  }
}
if (ballast.length !== 12000000) throw new Error('ballast');
