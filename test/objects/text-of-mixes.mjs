// what conversions run changes what comes later
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
let n = 0;
class A { constructor() { this.v = 1; } toString() { n++; return 'A' + n; } }
class B { constructor() { this.w = 1; } }
const any = JSON.parse('{"k":1}'), pick = i => i % 3 === 0 ? new A() : i % 3 === 1 ? new B() : any;
let out = '';
for (let i = 0; i < 9; i++) { const x = pick(i); out += x + '|' + String(x) + '|' + `${x}` + '|' + isNaN(x) + '|' + 'z'.concat(x, x) + '\n'; }
B.prototype.toString = () => 'late';
for (let i = 0; i < 6; i++) { const x = pick(i); out += x + '|' + [ x, x ] + '|' + Object.prototype.toString.call(x) + '|' + Object.keys(x) + '\n'; }
Object.prototype.toString = function () { return 'all' + Object.keys(this).length; };
for (let i = 0; i < 6; i++) { const x = pick(i); out += x + '|' + [ x, x ] + '|' + Object.keys(x) + '\n'; }
say(out, n);

const want = [
  "A1|A2|A3|true|zA5A6\n[object Object]|[object Object]|[object Object]|true|z[object Object][object Object]\n[object Object]|[object Object]|[object Object]|true|z[object Object][object Object]\nA7|A8|A9|true|zA11A12\n[object Object]|[object Object]|[object Object]|true|z[object Object][object Object]\n[object Object]|[object Object]|[object Object]|true|z[object Object][object Object]\nA13|A14|A15|true|zA17A18\n[object Object]|[object Object]|[object Object]|true|z[object Object][object Object]\n[object Object]|[object Object]|[object Object]|true|z[object Object][object Object]\nA19|A20,A21|[object Object]|v\nlate|late,late|[object Object]|w\n[object Object]|[object Object],[object Object]|[object Object]|k\nA22|A23,A24|[object Object]|v\nlate|late,late|[object Object]|w\n[object Object]|[object Object],[object Object]|[object Object]|k\nA25|A26,A27|v\nlate|late,late|w\nall1|all1,all1|k\nA28|A29,A30|v\nlate|late,late|w\nall1|all1,all1|k\n 30"
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
