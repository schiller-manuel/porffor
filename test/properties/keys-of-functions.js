// functions have length and name before all other keys
const said = [], log = (...x) => said.push(x.join(' '));
function f1 (a, b) { }
f1.x = 1;
Object.defineProperty(f1, 'name', { enumerable: true });
Object.defineProperty(f1, 'length', { enumerable: true });
f1.y = 2;
const f2 = (a) => { };
f2.x = 1;
Object.defineProperty(f2, 'length', { enumerable: true, value: 5 });
const show = x => log(x.length, x.join());
show(Object.keys(f1));
show(Object.keys(f2));
show(Object.getOwnPropertyNames(f2));
let all = '';
for (const k in f2) all += k + ' ';
log(all, JSON.stringify(Object.entries(f2)));

class A { static b = 1; static length = 7; static name = 'n'; static c = 2; static m() { } }
class B { static c = 2; static name() { } static length() { } }
const text = o => { let r = ''; for (const k in o) r += k + '=' + typeof o[k] + ' '; return r; };
for (const x of [ f1, f2, A, B ]) log(Object.keys(x).join(), '|', Object.getOwnPropertyNames(x).join(), '|', text(x));

const want = [
  '4 length,name,x,y',
  '2 length,x',
  '3 length,name,x',
  'length x  [["length",5],["x",1]]',
  'length,name,x,y | length,name,prototype,x,y | length=number name=string x=number y=number ',
  'length,x | length,name,x | length=number x=number ',
  'length,name,b,c | length,name,prototype,m,b,c | length=number name=string b=number c=number ',
  'c | length,name,prototype,c | c=number '
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
