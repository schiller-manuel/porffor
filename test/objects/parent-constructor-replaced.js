// a class that calls another constructor than the one it was written with
const said = [];
const say = (...x) => { said.push(x.map(String).join(' ')); };
const later = x => process.argv.length > 99 ? null : x;
const tried = f => { try { return String(f()); } catch (e) { return e.constructor.name; } };
class Base { hello() { return 'hello'; } }
class Made extends Base { constructor(...args) { super(...args); } }
Object.setPrototypeOf(Made, later(1) ? Map : Base);
const list = JSON.parse(later('[1,[2,3],"x"]'));
list.push(new Made(), new Map([ [ 1, later(2) ] ]));
for (const x of list) say(typeof x, tried(() => x.get(1)), tried(() => x.has(1)), tried(() => x.hello()));

const want = [
  'number TypeError TypeError TypeError',
  'object TypeError TypeError TypeError',
  'string TypeError TypeError TypeError',
  'object TypeError TypeError hello',
  'object 2 true TypeError'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
