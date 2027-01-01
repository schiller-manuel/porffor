// shift moves the start of the entries up instead of moving the elements down; the collector has to find their block from there
function check(name, got, want) {
  if (!Object.is(got, want)) throw new Error(name + ': got ' + String(got) + ', want ' + String(want));
}
const show = list => list.length + ':' + list.map(x => typeof x === 'object' && x !== null ? 'o' + x.id : typeof x === 'bigint' ? x + 'n' : String(x)).join();

// garbage of several sizes, so that a block that was freed by mistake is used again
let kept = [];
function churn(rounds) {
  for (let i = 0; i < rounds; i++) {
    const row = [];
    for (let j = 0; j < 40; j++) row.push({ id: i, text: 'x' + j });
    kept[i % 7] = row;
    kept[7 + i % 3] = new Array(1 + i % 90).fill('filler' + i);
  }
}

// short arrays, down to empty and up again
function drain(list) {
  let out = '';
  while (list.length > 0) out += String(list.shift()) + ';';
  out += String(list.shift()) + list.length;
  list.push('a', 'b');
  return out + ' ' + show(list) + ' ' + String(list.shift()) + show(list);
}
for (let i = 0; i < 3; i++) {
  check('literal', drain([ 1, 2, 3 ]), '1;2;3;undefined0 2:a,b a1:b');
  check('one', drain([ 'x' ]), 'x;undefined0 2:a,b a1:b');
  check('none', drain([]), 'undefined0 2:a,b a1:b');
  check('slice', drain([ 1, 2, 3, 4, 5, 6, 7, 8, 9 ].slice(3)), '4;5;6;7;8;9;undefined0 2:a,b a1:b');
  check('grown', drain([ 1, 2 ].concat([ 3, 4, 5, 6, 7 ])), '1;2;3;4;5;6;7;undefined0 2:a,b a1:b');
}

// what is left behind shift must be gone, and what comes after it must be in place
{
  const list = [ 0, 1, 2, 3, 4, 5, 6, 7 ];
  list.shift(); list.shift(); list.shift();
  check('after', show(list), '5:3,4,5,6,7');
  check('past the end', list[5], undefined);
  list.length = 8;
  check('longer', String(5 in list) + String(7 in list) + show(list), 'falsefalse8:3,4,5,6,7,,,');
  list[9] = 9;
  check('further', list.length + String(8 in list) + list[9] + list[0], '10false93');
  list.length = 2;
  list.unshift('u');
  check('unshift', show(list), '3:u,3,4');
  list.splice(1, 1, 'p', 'q', 'r');
  check('splice', show(list), '5:u,p,q,r,4');
  list.shift();
  list.reverse();
  check('reverse', show(list), '4:4,r,q,p');
  list.shift();
  list.sort();
  check('sort', show(list), '3:p,q,r');
  check('copy', show([ ...list, list.shift() ]) + show(list.slice()) + show(list.concat(list)), '4:p,q,r,p2:q,r4:q,r,q,r');
}

// a queue with a changing length: objects, strings and bigints that only the queue holds
function queue(make, id, rounds, most) {
  const list = [];
  let first = 0, next = 0, sum = 0;
  for (let i = 0; i < rounds; i++) {
    const add = i % 97 < 60 ? 2 : 0;
    for (let j = 0; j < add; j++) list.push(make(next++));
    if (list.length > most || i % 97 >= 40) {
      const x = list.shift();
      if (x !== undefined) {
        if (id(x) !== first) throw new Error('queue: got ' + id(x) + ', want ' + first);
        sum += first++;
      }
    }
    if (i % 400 === 0) churn(6);
    if (list.length !== next - first) throw new Error('queue length');
  }
  for (let i = 0; i < list.length; i++) if (id(list[i]) !== first + i) throw new Error('queue rest at ' + i);
  while (list.length) if (id(list.shift()) !== first++) throw new Error('queue end');
  check('queue end', first, next);
  return sum;
}
for (const most of [ 3, 50, 4000 ]) {
  queue(i => ({ id: i }), x => x.id, 20000, most);
  queue(i => 'text ' + i, x => +x.slice(5), 20000, most);
  queue(i => BigInt(i) - 5000n, x => Number(x) + 5000, 20000, most);
  queue(i => i, x => x, 20000, most);
  queue(i => [ i, [ i ] ], x => x[1][0], 20000, most);
}

// a drained array is as full as before, its neighbours in memory keep what they have
{
  const rows = [];
  for (let i = 0; i < 400; i++) rows.push([ { id: i }, { id: i + 1 }, { id: i + 2 }, { id: i + 3 } ]);
  for (let i = 0; i < 400; i += 2) {
    for (let j = 0; j < 4; j++) if (rows[i].shift().id !== i + j) throw new Error('drained ' + i);
    rows[i].push({ id: i }, { id: i + 1 });
  }
  churn(1500);
  for (let i = 0; i < 400; i++) {
    if (rows[i].length !== (i % 2 ? 4 : 2)) throw new Error('neighbour length ' + i);
    for (let j = 0; j < rows[i].length; j++) if (rows[i][j].id !== i + j) throw new Error('neighbour ' + i + ' ' + j);
  }
}

// old arrays with new values: collections of new blocks only start above 8 MB, then they look just at what was written to
{
  const ballast = 'x'.repeat(12000000);
  const lists = [], want = [], small = [];
  let id = 0;
  for (let i = 0; i < 600; i++) small.push([ { id: i }, { id: i }, { id: i }, { id: i }, { id: i }, { id: i } ]);
  const add = i => { lists[i].push({ id }); want[i].push(id++); };
  for (let i = 0; i < 120; i++) {
    lists.push([]); want.push([]);
    for (let j = 0; j < i * 13 % 700; j++) add(i);
  }
  for (let round = 0; round < 4; round++) {
    churn(9000);
    // drained and filled again next to ones that get new values where they are, then ones that lose one and get new values
    for (let i = 0; i < 600; i++) {
      const list = small[i], drain = i < 300 && i % 2 === 0, once = i >= 300;
      if (list.length !== (once ? 6 - round : 6)) throw new Error('small length ' + i);
      for (let j = 0; j < list.length; j++) if (list[j].id !== i + round) throw new Error('small ' + round + ' ' + i + ' ' + j);
      if (once) list.shift();
      if (drain) {
        for (let j = 0; j < 7; j++) list.shift();
        for (let j = 0; j < 6; j++) list.push({ id: i + round + 1 });
      } else for (let j = 0; j < list.length; j++) list[j] = { id: i + round + 1 };
    }
    for (let i = 0; i < 120; i++) {
      const list = lists[i], ids = want[i];
      if (list.length !== ids.length) throw new Error('old length ' + i);
      for (let j = 0; j < ids.length; j++) if (list[j].id !== ids[j]) throw new Error('old ' + round + ' ' + i + ' ' + j);
      const grow = i * 7 % 300, gone = Math.min(ids.length, i * (round + 3) * 5 % 400);
      if (i % 3 !== 0) for (let j = 0; j < grow; j++) add(i);
      for (let j = 0; j < gone; j++) if (list.shift().id !== ids.shift()) throw new Error('old shift ' + i);
      if (i % 3 !== 1) for (let j = 0; j < grow; j++) add(i);
      if (i % 2) for (let j = 0; j < ids.length; j += 50) { list[j] = { id }; ids[j] = id++; }
      list.length += 30;
      for (let j = ids.length; j < list.length; j++) if (j in list) throw new Error('old end ' + i + ' ' + j);
      list.length = ids.length;
    }
  }
  check('ballast', ballast.length, 12000000);
}

// arrays of the program's text, inside of others, and shifted ones that are kept without growing again
const fixed = [ 'a', 'b', 'c', 'd', 'e' ];
const nested = [ [ 1, 2, 3 ], [ { id: 1 }, { id: 2 }, { id: 3 }, { id: 4 } ], [ 'x', 'y' ] ];
{
  check('fixed', fixed.shift() + fixed.shift(), 'ab');
  nested[0].shift(); nested[1].shift(); nested[2].shift();
  fixed[1] = { id: 7 };
  nested[1][1] = { id: 8 };
  const shifted = [];
  for (let i = 0; i < 200; i++) {
    const list = [];
    for (let j = 0; j < i % 40 + 2; j++) list.push({ id: j });
    for (let j = 0; j < i % 40; j++) if (j % 3) list.shift();
    shifted.push(list);
  }
  churn(1500);
  check('fixed', show(fixed), '3:c,o7,e');
  check('nested', nested.map(show).join(' '), '2:2,3 3:o2,o8,o4 1:y');
  for (let i = 0; i < 200; i++) {
    const n = i % 40, gone = n - Math.ceil(n / 3), list = shifted[i];
    if (list.length !== n + 2 - gone) throw new Error('shifted length ' + i);
    for (let j = 0; j < list.length; j++) if (list[j].id !== gone + j) throw new Error('shifted ' + i + ' ' + j);
  }
  for (let i = 0; i < 100; i++) fixed.push({ id: 100 + i });
  fixed.shift(); fixed.shift();
  fixed[3] = { id: 9 };
  churn(1500);
  check('fixed', fixed.length + fixed[0] + fixed[1].id + ' ' + fixed[3].id + ' ' + fixed[100].id, '101e100 9 199');
}

// holes, lengths above what is stored, keys on the prototype
{
  const holes = [ , 1, , 3 ];
  check('hole', holes.shift(), undefined);
  check('holes', String(0 in holes) + String(1 in holes) + holes.length, 'truefalse3');
  const long = [ 1, 2 ];
  long.length = 50;
  check('long', long.shift(), 1);
  check('long', long.length + ' ' + long[0] + (1 in long) + (48 in long), '49 2falsefalse');
  long.shift();
  long.shift();
  check('long', long.length + ' ' + long[0] + (0 in long), '47 undefinedfalse');
  long[0] = 5;
  check('long', long.length + ' ' + long.shift() + (0 in long), '47 5false');
  const empty = new Array(5);
  check('only holes', empty.shift(), undefined);
  check('only holes', empty.length, 4);

  const named = [ 1, 2, 3 ];
  named.name = 'n';
  check('named', named.shift() + named.name + show(named), '1n2:2,3');

  Array.prototype[1] = 'proto';
  const inherits = [ 1, , 3 ];
  check('inherits', inherits.shift(), 1);
  check('inherits', show(inherits) + Object.hasOwn(inherits, 0), '2:proto,3true');
  delete Array.prototype[1];
}

// the same method on other values, or replaced
{
  const like = { length: 3, 0: 'a', 1: 'b', 2: 'c' };
  check('like', Array.prototype.shift.call(like) + like[0] + like.length + (2 in like), 'ab2false');
  const own = { shift: x => 'own' + x };
  const list = [ 1, 2 ];
  for (const x of [ own, list ]) check('any', String(x.shift(5)), x === own ? 'own5' : '1');
  class Queue extends Array { shift() { return 'q' + super.shift(); } }
  const q = new Queue();
  q.push(1, 2);
  check('subclass', q.shift() + q.length, 'q11');
}

// shift inside of a loop over the same array
{
  const list = [ 1, 2, 3, 4, 5, 6 ];
  let seen = '';
  for (const x of list) {
    seen += x;
    if (x % 2) list.shift();
  }
  check('for of', seen + show(list), '135' + '3:4,5,6');
  const work = [ 3 ];
  let steps = 0;
  for (let x = work.shift(); x !== undefined; x = work.shift()) {
    steps++;
    for (let i = 0; i < x; i++) work.push(i);
  }
  check('worklist', steps, 8);
}
