// methods of arrays the program replaced are only called where the language calls them
const said = [];
let calls = 0;
const later = x => Math.random() < 0 ? 0 : x;
const { slice, sort } = Array.prototype;
Array.prototype.slice = function (...a) { calls++; return slice.apply(this, a); };
Array.prototype.sort = function (...a) { calls += 10; return sort.apply(this, a); };
const say = (name, l) => { said[said.length] = `${name} ${l.join()} (${calls})`; calls = 0; };

const l = [ later(3), 1, 2 ];
say('concat', l.concat([ 1 ]));
say('toSorted', l.toSorted((a, b) => b - a));
say('toSorted as texts', l.toSorted());

const want = [
  'concat 3,1,2,1 (0)',
  'toSorted 3,2,1 (0)',
  'toSorted as texts 1,2,3 (0)'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
