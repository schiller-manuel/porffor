// queues of one kind of element: shift moves their start, which push, the other methods and the collector have to know about
function check(name, got, want) {
  if (!Object.is(got, want)) throw new Error(name + ': got ' + String(got) + ', want ' + String(want));
}
let seed = 7;
const random = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff, (seed >>> 8) % n);

// a number for every place in the queue says what was put there
function integers(rounds, more) {
  const q = [];
  let first = 0, next = 0;
  for (let i = 0; i < rounds; i++) {
    const r = random(10);
    if (r < more) q.push(next++);
      else if (r < 9) check('integer', q.shift(), first < next ? first++ : undefined);
      else check('last integer', q.pop(), first < next ? --next : undefined);
    if (q.length !== next - first) throw new Error('integers: length ' + q.length);
  }
  for (let i = 0; i < q.length; i++) check('kept integer', q[i], first + i);
  while (q.length) check('rest of integers', q.shift(), first++);
  check('integers', first, next);
}
function doubles(rounds) {
  const q = [ 0.5 ];
  let first = 0.5, next = 1.5;
  for (let i = 0; i < rounds; i++) {
    if (random(3)) q.push(next++);
    if (random(3) && q.length) check('double', q.shift(), first++);
  }
  for (const x of q) check('rest of doubles', x, first++);
  check('doubles', first, next);
}
function booleans(rounds) {
  const q = [];
  let first = 0, next = 0;
  for (let i = 0; i < rounds; i++) {
    if (random(7) < 4) q.push(next++ % 3 === 0);
    if (random(7) < 3 && q.length) check('boolean', q.shift(), first++ % 3 === 0);
  }
  check('booleans', q.length, next - first);
}
function texts(rounds) {
  const q = [];
  let first = 0, next = 0;
  for (let i = 0; i < rounds; i++) {
    if (random(7) < 4) q.push('n' + next++);
    if (random(7) < 3) check('text', q.shift(), first < next ? 'n' + first++ : undefined);
  }
  while (q.length) check('rest of texts', q.shift(), 'n' + first++);
  check('texts', first, next);
}
const any = i => i % 4 === 0 ? i : i % 4 === 1 ? 's' + i : i % 4 === 2 ? i + 0.5 : i % 8 === 3;
function mixed(rounds) {
  const q = [];
  let first = 0, next = 0;
  for (let i = 0; i < rounds; i++) {
    if (random(5) < 3) q.push(any(next++));
    if (random(5) < 3 && q.length) check('mixed', q.shift(), any(first++));
  }
  while (q.length) check('rest of mixed', q.shift(), any(first++));
  check('mixed', first, next);
}
function objects(rounds) {
  const q = [];
  let first = 0, next = 0;
  for (let i = 0; i < rounds; i++) {
    if (random(7) < 4) q.push({ id: next++, text: 't' + i });
    if (random(7) < 3) {
      const x = q.shift();
      if (x) check('object', x.id, first++);
        else check('no object', first, next);
    }
  }
  while (q.length) check('rest of objects', q.shift().id, first++);
  check('objects', first, next);
}
integers(30000, 6);
integers(30000, 5);
integers(3000, 3);
doubles(30000);
booleans(30000);
texts(30000);
mixed(30000);
objects(30000);

// breadth first
class Item {
  constructor(depth) { this.depth = depth; this.kids = []; }
}
{
  const root = new Item(0), level = [ root ];
  while (level.length) {
    const x = level.shift();
    if (x.depth < 7) for (let i = 0; i < 3; i++) {
      const kid = new Item(x.depth + 1);
      x.kids.push(kid);
      level.push(kid);
    }
  }
  const q = [ root ];
  let seen = 0, sum = 0;
  while (q.length > 0) {
    const x = q.shift();
    seen++;
    sum += x.depth;
    q.push(...x.kids);
  }
  check('tree', seen + ' ' + sum, '3280 21324');
}

// in a field, and of the program's text
class Queue {
  items = [];
  add(x) { this.items.push(x); return this; }
  next() { return this.items.shift(); }
  get size() { return this.items.length; }
}
{
  const q = new Queue();
  for (let i = 0; i < 100; i++) q.add(i).add('x' + i);
  let text = '';
  while (q.size > 3) text += q.next();
  check('field', text.length + ' ' + q.size + q.next(), '472 3x98');
}
const fixed = [ 1, 2, 3, 4, 5 ], words = [ 'a', 'b', 'c', 'd' ];
{
  let out = '';
  for (let i = 0; i < 9; i++) {
    out += fixed.shift();
    if (i % 2) fixed.push(9);
  }
  check('fixed', out + ' ' + fixed.join(), '123459999 ');
  check('none', fixed.shift(), undefined);
  check('words', words.shift() + words.join() + words.concat(words).join(), 'ab,c,db,c,d,b,c,d');
}

// other methods and lengths after it
{
  const a = [ 1, 2, 3, 4, 5, 6 ];
  a.shift(); a.shift();
  a.unshift(7);
  check('others', a.join() + ' ' + a.indexOf(4) + ' ' + a.slice(1).join() + ' ' + a.splice(1, 2).join() + ' ' + a.join(), '7,3,4,5,6 2 3,4,5,6 3,4 7,5,6');
  a.shift();
  a.length = 10;
  check('longer', a.length + ' ' + a.shift() + a.shift() + a.shift() + JSON.stringify(a), '10 56undefined[null,null,null,null,null,null,null]');
  a[2] = 5;
  a[12] = 6;
  check('further', JSON.stringify(a), '[null,null,5,null,null,null,null,null,null,null,null,null,6]');
  while (a.length) a.shift();
  a.push(1);
  check('again', JSON.stringify(a), '[1]');
  const holes = [ 1, , 3, , 5 ];
  check('holes', '' + holes.shift() + holes.shift() + (0 in holes) + (1 in holes) + holes.length, '1undefinedtruefalse3');
  holes.push(6);
  check('holes', '' + holes.shift() + holes.shift() + holes.shift() + holes.shift() + holes.shift(), '3undefined56undefined');
}

// old ones with new elements: those of new blocks are found through what was written to
{
  const lists = [], ballast = [];
  for (let i = 0; i < 20; i++) ballast.push(new Float64Array(1 << 17).fill(i));
  for (let i = 0; i < 40; i++) lists.push([]);
  for (let round = 0; round < 600; round++) for (const list of lists) {
    list.push({ round, at: [ round ] });
    if (list.length > 50) check('old', list.shift().at[0], round - 50);
  }
  for (const list of lists) for (let i = 0; i < 50; i++) check('old rest', list[i].at[0], 550 + i);
  check('ballast', ballast[19][5] + ballast.length, 39);
}

// ones that lose only a few of many small ones
{
  const lists = [], boxes = [];
  for (let i = 0; i < 1000; i++) {
    const a = [], b = [];
    for (let j = 0; j < 9; j++) {
      a.push({ id: i * 10 + j });
      b.push(j % 2 ? 'b' + j : { id: j });
    }
    lists.push(a);
    boxes.push(b);
  }
  let kept = [];
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < 1000; i++) {
      check('small', lists[i].shift().id, i * 10 + round);
      const x = boxes[i].shift();
      check('small', typeof x === 'string' ? x : 'o' + x.id, (round % 2 ? 'b' : 'o') + round);
    }
    for (let i = 0; i < 100000; i++) {
      kept.push({ id: i, text: 'n' + i });
      if (kept.length > 1000) kept = [];
    }
  }
  for (let i = 0; i < 1000; i++) for (let j = 0; j < 5; j++) check('small rest', lists[i][j].id, i * 10 + 4 + j);
}
