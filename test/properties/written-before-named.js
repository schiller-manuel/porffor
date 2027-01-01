// a name only known at runtime can be one the program writes later
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const late = process.argv.length > 1, out = [];
const show = (...a) => { out.push(a.join(' ')); };
const size = o => o.size, kind = o => typeof o.size;

const first = { a: 1 };
show(size(first), kind(first));
for (const k of [ late ? 'size' : 'x' ]) first[k] = 'text';
show(size(first), kind(first));
first.size = 5;
show(size(first), kind(first));

class Box { constructor(a) { this.a = a; } }
const boxes = [ new Box(1), new Box(2) ];
show(boxes.map(size).join(), boxes.map(kind).join());
boxes[0][late ? 'size' : 'x'] = [ 1, 2 ];
show(boxes.map(size).join('|'), boxes.map(kind).join());
boxes[1].size = 7;
show(boxes.map(size).join('|'), boxes.map(kind).join());

const fn = () => 1;
show(size(fn), kind(fn));
fn[late ? 'size' : 'x'] = { toString: () => 'object' };
show(size(fn), kind(fn));
fn.size = 1.5;
show(size(fn), kind(fn), Object.keys(fn).join());
say(out.join('\n'));

const want = [
  " undefined\ntext string\n5 number\n, undefined,undefined\n1,2| object,undefined\n1,2|7 object,number\n undefined\nobject object\n1.5 number size"
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
