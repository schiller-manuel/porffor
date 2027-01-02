// the iterator of all arrays is replaced, and records get one from Object.prototype
const said = [];
const say = (...x) => { said.push(x.map(String).join(' ')); };
const tried = f => { try { const r = f(); return Array.isArray(r) ? '[' + r.map(x => JSON.stringify(x)).join('/') + ']' : typeof r + ' ' + String(r); } catch (e) { return e.constructor.name; } };
const loop = v => { const r = []; for (const x of v) r[r.length] = x; return r; };
const pattern = v => { const [ a, b ] = v; return [ a, b ]; };
const values = JSON.parse('[[1, 2], {"a": 1}, "xy", 5, null, [[3, 4], [5]]]');
const all = () => { for (let i = 0; i < values.length; i++) say(tried(() => loop(values[i])), tried(() => pattern(values[i])), tried(() => [ ...values[i] ])); };
all();
const before = Array.prototype[Symbol.iterator];
Array.prototype[Symbol.iterator] = function* () { yield 'replaced'; yield this.length; };
all();
Array.prototype[Symbol.iterator] = before;
all();
Object.prototype[Symbol.iterator] = function* () { yield typeof this; };
all();
delete Object.prototype[Symbol.iterator];
all();
Object.prototype[1] = 'inherited';
{ const gaps = JSON.parse('[1, 2, 3]'); delete gaps[1]; say(tried(() => loop(gaps)), tried(() => pattern(gaps)), tried(() => [ ...gaps ])); }
delete Object.prototype[1];

const want = [
  '[1/2] [1/2] [1/2]',
  'TypeError TypeError TypeError',
  '["x"/"y"] ["x"/"y"] ["x"/"y"]',
  'TypeError TypeError TypeError',
  'TypeError TypeError TypeError',
  '[[3,4]/[5]] [[3,4]/[5]] [[3,4]/[5]]',
  '["replaced"/2] ["replaced"/2] ["replaced"/2]',
  'TypeError TypeError TypeError',
  '["x"/"y"] ["x"/"y"] ["x"/"y"]',
  'TypeError TypeError TypeError',
  'TypeError TypeError TypeError',
  '["replaced"/2] ["replaced"/2] ["replaced"/2]',
  '[1/2] [1/2] [1/2]',
  'TypeError TypeError TypeError',
  '["x"/"y"] ["x"/"y"] ["x"/"y"]',
  'TypeError TypeError TypeError',
  'TypeError TypeError TypeError',
  '[[3,4]/[5]] [[3,4]/[5]] [[3,4]/[5]]',
  '[1/2] [1/2] [1/2]',
  '["object"] ["object"/] ["object"]',
  '["x"/"y"] ["x"/"y"] ["x"/"y"]',
  '["object"] ["object"/] ["object"]',
  'TypeError TypeError TypeError',
  '[[3,4]/[5]] [[3,4]/[5]] [[3,4]/[5]]',
  '[1/2] [1/2] [1/2]',
  'TypeError TypeError TypeError',
  '["x"/"y"] ["x"/"y"] ["x"/"y"]',
  'TypeError TypeError TypeError',
  'TypeError TypeError TypeError',
  '[[3,4]/[5]] [[3,4]/[5]] [[3,4]/[5]]',
  '[1/"inherited"/3] [1/"inherited"] [1/"inherited"/3]'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
