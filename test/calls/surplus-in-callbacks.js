// functions of the language called back get an index and the list as well, which only those that look at them make text
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
let n = 0;
const counted = v => ({ valueOf() { n++; return v; }, toString() { n++; return `${v}`; } });
const known = [ counted(1), counted(20), counted(3) ], late = [];
for (const x of JSON.parse(process.argv.length ? '[1,20,3]' : '[]')) late.push(counted(x));
const show = (name, f) => {
  n = 0;
  let r;
  try { r = f(); } catch (e) { r = e.name; }
  const before = n;
  say(name, Array.isArray(r) ? r.map(x => typeof x === 'object' ? 'o' : typeof x === 'string' ? `'${x}'` : `${x}`).join() : typeof r === 'object' ? 'object' : `${r}`, before);
};
for (const l of [ known, late ]) {
  show('map String', () => l.map(String));
  show('map Number', () => l.map(Number));
  show('map parseInt', () => l.map(parseInt));
  show('map parseFloat', () => l.map(parseFloat));
  show('map Math.floor', () => l.map(Math.floor));
  show('map Math.max', () => l.map(Math.max));
  show('map isNaN', () => l.map(isNaN));
  show('map Boolean', () => l.map(Boolean));
  show('map BigInt', () => l.map(BigInt));
  show('map encodeURIComponent', () => l.map(encodeURIComponent));
  show('map Array.isArray', () => l.map(Array.isArray));
  show('map Object.keys', () => l.map(Object.keys).length);
  show('map String.fromCharCode', () => l.map(String.fromCharCode).length);
  show('filter Number.isInteger', () => l.filter(Number.isInteger).length);
  show('filter isFinite', () => l.filter(isFinite).length);
  show('some isNaN', () => l.some(isNaN));
  show('every isFinite', () => l.every(isFinite));
  show('find Number', () => typeof l.find(Number));
  show('findIndex isNaN', () => l.findIndex(isNaN));
  show('findLast Boolean', () => typeof l.findLast(Boolean));
  show('flatMap String', () => l.flatMap(String));
  show('forEach String', () => l.forEach(String));
  show('reduce Math.max', () => l.reduce(Math.max));
  show('reduceRight Math.min', () => l.reduceRight(Math.min, 5));
  show('from String', () => Array.from(l, String));
  show('from Number', () => Uint8Array.from(l, Number).join());
  show('sort Math.max', () => l.slice().sort(Math.max).length);
  show('a set of texts', () => new Set(l.map(String)).size);
  show('a map from a list', () => new Map(l.map((x, i) => [ i, x ])).size);
  show('replace String', () => '1-20'.replace(/\d+/g, String));
  show('replace Number', () => '1-20'.replace(/\d+/g, Number));
  show('String again', () => l.map(String).map(String).map(x => x.length));
}
// what they are called on, too
const texts = JSON.parse('["1","20","3"]');
show('texts as numbers', () => texts.map(Number));
show('texts as texts', () => texts.map(String));
show('texts of parseInt', () => texts.map(parseInt));
show('texts of one', () => texts.map(BigInt));

const want = [
  "map String '1','20','3' 3",
  'map Number 1,20,3 3',
  'map parseInt 1,NaN,NaN 3',
  'map parseFloat 1,20,3 3',
  'map Math.floor 1,20,3 3',
  'map Math.max NaN,NaN,NaN 12',
  'map isNaN false,false,false 3',
  'map Boolean true,true,true 0',
  'map BigInt 1,20,3 3',
  "map encodeURIComponent '1','20','3' 3",
  'map Array.isArray false,false,false 0',
  'map Object.keys 3 0',
  'map String.fromCharCode 3 12',
  'filter Number.isInteger 0 0',
  'filter isFinite 3 3',
  'some isNaN false 3',
  'every isFinite true 3',
  'find Number object 1',
  'findIndex isNaN -1 3',
  'findLast Boolean object 0',
  "flatMap String '1','20','3' 3",
  'forEach String undefined 3',
  'reduce Math.max NaN 9',
  'reduceRight Math.min NaN 12',
  "from String '1','20','3' 3",
  'from Number 1,20,3 3',
  'sort Math.max 3 4',
  'a set of texts 3 3',
  'a map from a list 3 0',
  'replace String 1-20 0',
  'replace Number 1-20 0',
  'String again 1,2,1 3',
  "map String '1','20','3' 3",
  'map Number 1,20,3 3',
  'map parseInt 1,NaN,NaN 3',
  'map parseFloat 1,20,3 3',
  'map Math.floor 1,20,3 3',
  'map Math.max NaN,NaN,NaN 12',
  'map isNaN false,false,false 3',
  'map Boolean true,true,true 0',
  'map BigInt 1,20,3 3',
  "map encodeURIComponent '1','20','3' 3",
  'map Array.isArray false,false,false 0',
  'map Object.keys 3 0',
  'map String.fromCharCode 3 12',
  'filter Number.isInteger 0 0',
  'filter isFinite 3 3',
  'some isNaN false 3',
  'every isFinite true 3',
  'find Number object 1',
  'findIndex isNaN -1 3',
  'findLast Boolean object 0',
  "flatMap String '1','20','3' 3",
  'forEach String undefined 3',
  'reduce Math.max NaN 9',
  'reduceRight Math.min NaN 12',
  "from String '1','20','3' 3",
  'from Number 1,20,3 3',
  'sort Math.max 3 4',
  'a set of texts 3 3',
  'a map from a list 3 0',
  'replace String 1-20 0',
  'replace Number 1-20 0',
  'String again 1,2,1 3',
  'texts as numbers 1,20,3 0',
  "texts as texts '1','20','3' 0",
  'texts of parseInt 1,NaN,NaN 0',
  'texts of one 1,20,3 0'
];
setTimeout(() => {
  want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
}, 50);
