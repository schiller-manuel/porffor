// long programs are cut into functions that get what they still need, also after conditions that compare with what is only known on one way
const run = JSON.parse('true');
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: got ${actual}, expected ${expected}`); };
class Item { constructor(n) { this.n = n; this.self = this; this.next = null; this.names = [ 'n' + n, 'm' + n ]; } }
const list = JSON.parse('[ 3, 1, 2 ]').map(n => new Item(n)), byName = new Map(), found = [];
for (const x of list) { byName.set(x.names[0], x); x.next = list[x.n % 3]; }
const count = (n, what) => { check(found.length, n, what); found.length = 0; };

for (const x of list) if (run && x.n + 0 > 0 && x.self === x && byName.get(x.names[0]) === x) found.push(x.next.n + 0);
count(3, 'the same one, part 0');
for (let i = 0; i < 3; i++) { const x = list[i], y = x.next, one = y.n > 0 && y === list[x.n % 3], none = one && x.next.next === x.next; if (one && !none) found.push(`${x.n} ${y.n} 0`); }
count(list.filter(x => x.next.next !== x.next).length, 'the next one, part 0');
for (const [ name, x ] of byName) { const at = list.indexOf(x), same = at >= 0 && list[at].names[0] === name && x.names[1] !== name; check(same ? x.n + at : -1, x.n + at, 'by name, part 0'); }
for (const x of list) if (run && x.n + 1 > 1 && x.self === x && byName.get(x.names[0]) === x) found.push(x.next.n + 1);
count(3, 'the same one, part 1');
for (let i = 0; i < 3; i++) { const x = list[i], y = x.next, one = y.n > 0 && y === list[x.n % 3], none = one && x.next.next === x.next; if (one && !none) found.push(`${x.n} ${y.n} 1`); }
count(list.filter(x => x.next.next !== x.next).length, 'the next one, part 1');
for (const [ name, x ] of byName) { const at = list.indexOf(x), same = at >= 0 && list[at].names[0] === name && x.names[1] !== name; check(same ? x.n + at : -1, x.n + at, 'by name, part 1'); }
for (const x of list) if (run && x.n + 2 > 2 && x.self === x && byName.get(x.names[0]) === x) found.push(x.next.n + 2);
count(3, 'the same one, part 2');
for (let i = 0; i < 3; i++) { const x = list[i], y = x.next, one = y.n > 0 && y === list[x.n % 3], none = one && x.next.next === x.next; if (one && !none) found.push(`${x.n} ${y.n} 2`); }
count(list.filter(x => x.next.next !== x.next).length, 'the next one, part 2');
for (const [ name, x ] of byName) { const at = list.indexOf(x), same = at >= 0 && list[at].names[0] === name && x.names[1] !== name; check(same ? x.n + at : -1, x.n + at, 'by name, part 2'); }
for (const x of list) if (run && x.n + 3 > 3 && x.self === x && byName.get(x.names[0]) === x) found.push(x.next.n + 3);
count(3, 'the same one, part 3');
for (let i = 0; i < 3; i++) { const x = list[i], y = x.next, one = y.n > 0 && y === list[x.n % 3], none = one && x.next.next === x.next; if (one && !none) found.push(`${x.n} ${y.n} 3`); }
count(list.filter(x => x.next.next !== x.next).length, 'the next one, part 3');
for (const [ name, x ] of byName) { const at = list.indexOf(x), same = at >= 0 && list[at].names[0] === name && x.names[1] !== name; check(same ? x.n + at : -1, x.n + at, 'by name, part 3'); }
for (const x of list) if (run && x.n + 4 > 4 && x.self === x && byName.get(x.names[0]) === x) found.push(x.next.n + 4);
count(3, 'the same one, part 4');
for (let i = 0; i < 3; i++) { const x = list[i], y = x.next, one = y.n > 0 && y === list[x.n % 3], none = one && x.next.next === x.next; if (one && !none) found.push(`${x.n} ${y.n} 4`); }
count(list.filter(x => x.next.next !== x.next).length, 'the next one, part 4');
for (const [ name, x ] of byName) { const at = list.indexOf(x), same = at >= 0 && list[at].names[0] === name && x.names[1] !== name; check(same ? x.n + at : -1, x.n + at, 'by name, part 4'); }
for (const x of list) if (run && x.n + 5 > 5 && x.self === x && byName.get(x.names[0]) === x) found.push(x.next.n + 5);
count(3, 'the same one, part 5');
for (let i = 0; i < 3; i++) { const x = list[i], y = x.next, one = y.n > 0 && y === list[x.n % 3], none = one && x.next.next === x.next; if (one && !none) found.push(`${x.n} ${y.n} 5`); }
count(list.filter(x => x.next.next !== x.next).length, 'the next one, part 5');
for (const [ name, x ] of byName) { const at = list.indexOf(x), same = at >= 0 && list[at].names[0] === name && x.names[1] !== name; check(same ? x.n + at : -1, x.n + at, 'by name, part 5'); }
for (const x of list) if (run && x.n + 6 > 6 && x.self === x && byName.get(x.names[0]) === x) found.push(x.next.n + 6);
count(3, 'the same one, part 6');
for (let i = 0; i < 3; i++) { const x = list[i], y = x.next, one = y.n > 0 && y === list[x.n % 3], none = one && x.next.next === x.next; if (one && !none) found.push(`${x.n} ${y.n} 6`); }
count(list.filter(x => x.next.next !== x.next).length, 'the next one, part 6');
for (const [ name, x ] of byName) { const at = list.indexOf(x), same = at >= 0 && list[at].names[0] === name && x.names[1] !== name; check(same ? x.n + at : -1, x.n + at, 'by name, part 6'); }
for (const x of list) if (run && x.n + 7 > 7 && x.self === x && byName.get(x.names[0]) === x) found.push(x.next.n + 7);
count(3, 'the same one, part 7');
for (let i = 0; i < 3; i++) { const x = list[i], y = x.next, one = y.n > 0 && y === list[x.n % 3], none = one && x.next.next === x.next; if (one && !none) found.push(`${x.n} ${y.n} 7`); }
count(list.filter(x => x.next.next !== x.next).length, 'the next one, part 7');
for (const [ name, x ] of byName) { const at = list.indexOf(x), same = at >= 0 && list[at].names[0] === name && x.names[1] !== name; check(same ? x.n + at : -1, x.n + at, 'by name, part 7'); }
console.log('ok');
