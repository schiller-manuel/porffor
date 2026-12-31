// the size of all maps or sets can be replaced
const same = (got, expected, what) => { if (!Object.is(got, expected)) throw new Error(`${what}: ${String(got)} instead of ${String(expected)}`); };
const list = JSON.parse('[ 3, 4, 5, 6 ]'), general = f => JSON.parse('[1]').map(f)[0];
const s = new Set(list), m = new Map([ [ 1, 2 ] ]), unknown = general(() => [ s, m ]);
const all = () => [ s.size, m.size, ...unknown.map(x => x.size), s[[ 'si', 'ze' ].join('')], Reflect.get(m, 'size') ].join();
same(all(), '4,1,4,1,4,1', 'as they were');

const size = Object.getOwnPropertyDescriptor(Set.prototype, 'size');
let asked = 0;
Object.defineProperty(Set.prototype, 'size', { configurable: true, get() { asked++; return size.get.call(this) + 100; } });
same(all(), '104,1,104,1,104,1', 'replaced for sets');
same(asked, 3, 'how often it was asked');
class Mine extends Set {}
same(new Mine(list).size, 104, 'of a class');

Object.defineProperty(Set.prototype, 'size', size);
same(all(), '4,1,4,1,4,1', 'as before');

delete Map.prototype.size;
same(all(), '4,,4,,4,', 'deleted for maps');
Object.prototype.size = 'of any object';
same(m.size, 'of any object', 'what is behind it');
same(unknown[1].size, 'of any object', 'what is behind it for an unknown one');
same(s.size, 4, 'sets still have theirs');
delete Object.prototype.size;
console.log('ok');
