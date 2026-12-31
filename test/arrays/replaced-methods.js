// methods of arrays the program replaced are only called where the language calls them
const said = [];
let calls = 0;
const later = x => Math.random() < 0 ? 0 : x;
const { push, pop } = Array.prototype;
Array.prototype.push = function (...a) { calls++; return push.apply(this, a); };
Array.prototype.pop = function () { calls += 10; return pop.call(this); };
const say = (name, l) => { said[said.length] = `${name} ${l.join()} (${calls})`; calls = 0; };

const l = [ later(3), 1, 2 ];
l.sort((a, b) => a - b);
say('sort', l);
l.splice(1, 1, 5, 6);
say('splice with more', l);
l.splice(1, 2);
say('splice', l);
l.unshift(4);
say('unshift', l);
say('concat', l.concat([ 1 ], 2));
l.sort((a, b) => { l.length = 1; return a - b; });
say('sort of a list that is cut', l);
say('toSorted', l.toSorted((a, b) => b - a));

const want = [
  'sort 1,2,3 (0)',
  'splice with more 1,5,6,3 (0)',
  'splice 1,3 (0)',
  'unshift 4,1,3 (0)',
  'concat 4,1,3,1,2 (0)',
  'sort of a list that is cut 1,3,4 (0)',
  'toSorted 4,3,1 (0)'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
