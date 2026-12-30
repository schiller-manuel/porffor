// own keys read what is theirs, names left out by comparisons
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const late = process.argv.length > 1;
const out = [];
const tell = (...x) => out.push(x.map(y => typeof y === 'function' ? 'fn ' + y.name : typeof y === 'object' ? JSON.stringify(y) : String(y)).join(' '));
class Schema { constructor(n) { this.n = n; this.run = x => x; } toJSON() { return 'schema ' + this.n; } }
const finalize = (iss, ctx) => {
  const full = {};
  for (const k of Object.keys(iss)) {
    if (k === 'inst' || k === 'input' || k === '__proto__') continue;
    full[k] = iss[k];
  }
  if (ctx?.report) full.input = iss.input;
  return full;
};
const mk = n => ({ code: 'c' + n, path: ['a', n], inst: new Schema(n), input: { n, deep: [n] } });
for (let n = 0; n < 3; n++) tell(finalize(mk(n), n === 1 ? { report: true } : undefined));
// reads of own names
const rec = {}; for (const [i, w] of ['a', 'toString', 'constructor', 'b'].entries()) rec[w + (late ? '' : 'x')] = i;
let s = 0;
for (const k of Object.keys(rec)) { const v = rec[k]; s += v; tell(k, typeof v, v); }
for (const k of Reflect.ownKeys(rec)) tell(k, rec[k]);
for (const k of Object.getOwnPropertyNames(rec)) tell(k, rec[k] + 1);
tell(s);
// taken away between listing and reading
const gone = { a: 1, toString: 2, valueOf: 3, c: 4 };
for (const k of Object.keys(gone)) { if (k === 'a') { delete gone.toString; delete gone[late ? 'valueOf' : 'c']; } tell(k, typeof gone[k]); }
// another object with the same keys
const other = { a: 1 }, third = { b: 2 };
for (const k of Object.keys(late ? third : other)) tell(k, other[k], third[k]);
// keys changed on the way
for (let k of Object.keys(rec)) { if (k === 'a') k = 'hasOwnProperty'; tell(k, typeof rec[k]); }
// accessors and class instances
class P { constructor() { this.x = 1; this.y = 'two'; } get z() { return 9; } m() {} }
const p = new P(); Object.defineProperty(p, 'g', { enumerable: true, get() { return this.x + 41; } });
for (const k of Object.keys(p)) tell(k, p[k]);
for (const k of Reflect.ownKeys(P.prototype)) if (k !== 'constructor') tell(k, typeof p[k]);
// not equal by type, but the same name
const odd = { inst: 1, null: 2, 5: 3 };
for (const k of [['inst'], null, 5, 'inst']) { if (k === 'inst' || k === 'null' || k === '5') continue; const t = {}; t[k] = odd[k]; tell(t); }
say(out.join('\n'));

const want = [
  "{\"code\":\"c0\",\"path\":[\"a\",0]}\n{\"code\":\"c1\",\"path\":[\"a\",1],\"input\":{\"n\":1,\"deep\":[1]}}\n{\"code\":\"c2\",\"path\":[\"a\",2]}\na number 0\ntoString number 1\nconstructor number 2\nb number 3\na 0\ntoString 1\nconstructor 2\nb 3\na 1\ntoString 2\nconstructor 3\nb 4\n6\na number\ntoString function\nvalueOf function\nc number\nb undefined 2\nhasOwnProperty function\ntoString number\nconstructor number\nb number\nx 1\ny two\ng 42\nz number\nm function\n{\"inst\":1}\n{\"null\":2}\n{\"5\":3}"
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
