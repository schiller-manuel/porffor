// a view whose length goes through its constructor, in a program with classes of its own
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Table { constructor(size) { this.size = size; this.at = new Uint32Array(size); } fill(f) { for (let i = 0; i < this.size; i++) this.at[i] = f(i); return this; } }
class Sum extends Table { constructor() { super(256); this.fill(i => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }); } of(bytes) { let c = -1; for (let i = 0; i < bytes.length; i++) c = this.at[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; } }
const by = {}; for (const f of [ Table, Sum ]) by[f.name] = f;
const names = Object.keys(by), sums = names.map(n => new by[n](256));
const bytes = Uint8Array.from('123456789', x => x.charCodeAt(0));
say(sums[1].of(bytes).toString(16), sums[1].of(bytes.subarray(3)).toString(16), bytes.slice(2, 5).join(), sums.map(x => x.constructor.name + ' ' + x.at.constructor.name).join());
function Old(a) { this.a = a; } Old.prototype.sub = function (n) { return this.a.subarray(n, n + 3); };
say(new Old(bytes).sub(2).length, new Old(bytes).constructor === Old, new Old(bytes).sub(4).constructor === Uint8Array, bytes.map(x => x + 1)[0], bytes.filter(x => x & 1).length);
class Mine extends Uint8Array { twice() { return this.map(x => x * 2); } }
const m = new Mine([ 1, 2, 3 ]); say(m.twice().constructor.name, m.subarray(1) instanceof Mine, m.twice().twice().join(), m.slice(1).twice()[1]);
bytes.constructor = Mine; say(bytes.subarray(1).constructor.name, bytes.subarray(1).twice()[0]);
Uint16Array.prototype.constructor = { [Symbol.species]: Uint8Array }; say(new Uint16Array([ 1, 300 ]).map(x => x).constructor === Uint8Array, new Uint16Array(4).subarray(1).length);

const want = [
  'cbf43926 fb16b375 51,52,53 Table Uint32Array,Sum Uint32Array',
  '3 true true 50 5',
  'Mine true 4,8,12 6',
  'Mine 100',
  'true 3'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
