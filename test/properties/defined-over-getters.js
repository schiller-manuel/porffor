// values defined under a name only known at runtime take the place of getters
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const late = process.argv.length > 1 ? 'o' : 'a', out = [];
const show = (...a) => { out.push(a.join(' ')); };

const base = { go(x) { return 'first ' + x + this.id; } }, one = Object.create(base), two = Object.create(base);
one.id = 1; two.id = 2;
const go = o => o.go('-');
show(go(one), go(two));
let count = 0;
Object.defineProperty(base, 'go', { configurable: true, get() { count++; return function (x) { return 'second ' + x + this.id; }; } });
show(go(one), go(two), count);
Object.defineProperty(base, 'g' + late, { configurable: true, value(x) { return 'third ' + x + this.id; } });
show(go(one), go(two), count);

// the value comes first, the getter later
const box = { size: 1 }, size = o => o.size;
for (const k of [ 'si' + (late === 'o' ? 'ze' : 'xe') ]) Object.defineProperty(box, k, { configurable: true, enumerable: true, value: [ 1, 2 ] });
show(size(box));
Object.defineProperty(box, 'size', { configurable: true, get() { return { a: 'got' }.a; } });
show(size(box), typeof Object.getOwnPropertyDescriptor(box, 'size').get);
Object.defineProperty(box, 'size' + (late === 'o' ? '' : '!'), { configurable: true, writable: true, value: { toString: () => 'object' } });
show(size(box), typeof Object.getOwnPropertyDescriptor(box, 'size').value);
box.size = 5;
show(size(box), Object.keys(box).join());

// and a setter with nothing to read
class Only { set value(x) { this.seen = x; } }
const only = new Only();
only.value = 3;
show(only.value, only.seen);
Object.defineProperty(only, 'valu' + (late === 'o' ? 'e' : ''), { value: { n: 7 }, writable: true, configurable: true });
show(only.value.n, only.seen);
only.value = { n: 8 };
show(only.value.n, only.seen, Object.keys(only).join());
say(out.join('\n'));

const want = [
  "first -1 first -2\nsecond -1 second -2 2\nthird -1 third -2 2\n1,2\ngot function\nobject object\n5 size\n 3\n7 3\n8 3 seen"
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
