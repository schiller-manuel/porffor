// loops that add to a property or an entry: numbers at first, then a text makes it a text that grows, or an object is asked
const data = JSON.parse(`{"list":[1,2,3.5,-4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20],"mixed":[1,2,3,"four",5,6,7,8,9,10,11,12,null,14,15,true,17,18,[19],20],
  "o":{"x":1,"t":"","n":0,"deep":{"x":2}},"things":[{"m":1,"n":2},{"m":3,"n":4},{"m":5,"n":"6"},{"m":7,"n":8},{"m":9,"n":10},{"m":"a","n":11},{"m":12,"n":13},{"m":13,"n":14}]}`);
function adds(o, list) { for (let i = 0; i < list.length; i++) o.x += list[i]; return o.x; }
function addsOf(o, list) { for (const x of list) { o.n++; o.deep.x += x; } return [ o.n, o.deep.x ]; }
function texts(o, list) { for (const x of list) o.t += x; return o.t; }
function steps(things) { for (const t of things) { t.m++; --t.n; } return JSON.stringify(things); }
function each(list, by) { for (let i = 0; i < list.length; i++) list[i] += by; return list.join(); }
function halves(list, by) { for (let i = 0; i < list.length; i++) { list[i] -= by; list[i]++; } return list.join(); }
function later(o, list, by) { for (let i = 0; i < list.length; i++) o.x += i < 5 ? list[i] : by; return o.x; }

for (let n = 0; n < 6; n++) {
  console.log(adds(data.o, data.list), addsOf(data.o, data.list).join(), texts(data.o, data.list));
  console.log(steps(data.things), each(data.list, .5), halves(data.list, 2));
  const o = JSON.parse(JSON.stringify(data.o)), list = data.mixed.slice(n);
  console.log(adds(o, list), addsOf(o, list).join(), later(o, list, n % 2 ? 'z' : 1));
  console.log(each(list.slice(), 1), each(list.slice(), 'b'), halves(list.slice(), 2));
}

// the right side becomes a primitive only after the property was read
const o = JSON.parse('{"x":1}');
for (const by of [ 1, 'text', 2, { valueOf() { o.x = 100; return 5; } }, 3, null, undefined, 7n ]) {
  try { console.log(later(o, data.list, by)); } catch (e) { console.log(e.constructor.name); }
  if (by === 'text' || by === undefined) o.x = 0;
}

// BigInts count in steps of their own kind
const big = JSON.parse('{"list":[1,2,3,4,5,6,7,8],"things":[{"m":1,"n":2},{"m":3,"n":4},{"m":5,"n":6}]}');
console.log(steps(big.things), halves(big.list, 1));
big.list[5] = 9007199254740993n;
big.things[1].m = 9007199254740993n;
for (const t of big.things) { t.m++; --t.n; }
for (let i = 0; i < big.list.length; i++) big.list[i]++;
console.log(big.list.join(), big.things.map(t => t.m + ' ' + t.n).join());
