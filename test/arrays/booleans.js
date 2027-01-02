// lists of booleans in all the ways
const ok = (is, what) => { if (!is) throw new Error(what); };
const some = process.argv.length > 1;
const list = [ true, false, some, !some, true ];
ok(list.length === 5 && list[0] === true && list[1] === false && list[2] === true && list[3] === false && list[4], 'made');
const zeros = new Array(1000).fill(false);
zeros[999] = some; zeros[3] = some;
let n = 0;
for (let i = 0; i < zeros.length; i++) if (zeros[i]) n += i;
ok(n === 1002, 'filled ' + n);
const grown = [];
for (let i = 0; i < 300; i++) grown.push(i % 3 === 0);
ok(grown.filter(x => x).length === 100, 'grown');
ok(grown.length === 300 && grown.indexOf(false) === 1 && grown.lastIndexOf(true) === 297 && grown.includes(true), 'found');
ok(grown.slice(2, 7).join() === 'false,true,false,false,true', 'slice ' + grown.slice(2, 7).join());
ok(JSON.stringify(grown.slice(0, 4)) === '[true,false,false,true]', 'json');
ok([ ...grown.slice(0, 3), ...list ].map(Number).join('') === '10010101', 'spread ' + [ ...grown.slice(0, 3), ...list ].map(Number).join(''));
const copy = grown.concat(list);
ok(copy.length === 305 && copy[304] === true && copy[301] === false, 'concat');
copy.reverse(); ok(copy[0] === true && copy[1] === false, 'reverse');
ok(copy.pop() === true && copy.pop() === false && copy.length === 303, 'pop');
const removed = copy.splice(1, 3, some, some);
ok(removed.length === 3 && copy.length === 302 && copy[1] && copy[2], 'splice');
let c = 0; for (const x of copy) c += x ? 1 : 0;
ok(c === copy.reduce((a, x) => a + +x, 0), 'for of');
copy.length = 10; ok(copy.length === 10, 'shorter');
copy.unshift(!some); ok(copy[0] === false && copy.length === 11, 'unshift');
copy.sort(); ok(copy[0] === false && copy[10] === true, 'sort');
// a queue
const queue = []; let inn = 0, out = 0, sum = 0;
for (let r = 0; r < 2000; r++) { queue.push(inn++ % 5 === 0); queue.push(inn++ % 5 === 0); if (r % 3) { const x = queue.shift(); if (x !== (out++ % 5 === 0)) throw new Error('queue ' + r); sum += x ? 1 : 0; } }
while (queue.length) { const x = queue.shift(); if (x !== (out++ % 5 === 0)) throw new Error('rest ' + out); sum += x ? 1 : 0; }
ok(out === 4000 && sum === 800, 'queue ' + out + ' ' + sum);
ok(queue.shift() === undefined, 'empty');
// lists of them
const grid = Array.from({ length: 20 }, () => new Array(30).fill(false));
for (let y = 0; y < 20; y++) for (let x = 0; x < 30; x++) if ((x * y) % 7 === 3) grid[y][x] = true;
ok(grid.flat().filter(Boolean).length === grid.reduce((a, r) => a + r.reduce((b, x) => b + (x ? 1 : 0), 0), 0), 'grid');
ok(grid.map(r => r.map(x => x ? '#' : '.').join('')).join('\n').length === 20 * 31 - 1, 'text');
// in an object, next to other things
class Cell { constructor(a, b) { this.on = a; this.at = b; this.seen = [ a, !a ]; } flip() { this.on = !this.on; this.seen.push(this.on); return this; } }
const cells = []; for (let i = 0; i < 50; i++) cells.push(new Cell(i % 2 === 0, i));
for (const x of cells) x.flip().flip().flip();
ok(cells.every((x, i) => x.seen.length === 5 && x.on === (i % 2 === 1) && x.seen[2] === (i % 2 === 1) && x.at === i), 'cells');
// with holes and other values
const sparse = new Array(5); sparse[2] = some; ok(!(0 in sparse) && 2 in sparse && sparse[1] === undefined && sparse[2] === true, 'sparse');
const mixed = [ true, 1, 'x', null ]; ok(mixed[0] === true && mixed[1] === 1, 'mixed');
const bytes = new Uint8Array([ true, false, some ]); ok(bytes.join() === '1,0,1', 'bytes');
const big = []; for (let i = 0; i < 100000; i++) big[i] = (i & 1) === 1;
let odd = 0; for (let i = 0; i < big.length; i++) odd += big[i] ? 1 : 0; ok(odd === 50000, 'big');
big[100010] = true; ok(big.length === 100011 && big[100005] === undefined, 'gap');
const keep = [ true, true, false, true ]; let text = ''; for (const i in keep) text += i + keep[i]; ok(text === '0true1true2false3true', 'keys ' + text);
ok(Object.entries([ false, some ]).join('|') === '0,false|1,true', 'entries');
console.log('ok', n, c, sum);
