// methods of functions the program replaced aren't called by the functions of the language
const said = [];
let calls = 0;
const later = x => Math.random() < 0 ? 0 : x;
const { apply } = Reflect;
Function.prototype.call = function (t, ...a) { calls++; return apply(this, t, a); };
const say = (name, x) => { said[said.length] = `${name} ${x} (${calls})`; calls = 0; };

const l = [ later(3), 1, 2 ], by = { k: later(2) };
say('map', l.map(function (x) { return this.k * x; }, by).join());
say('filter', l.filter(function (x) { return this.k > x; }, by).join());
say('some', l.some(function (x) { return this.k === x; }, by));
let sum = 0;
l.forEach(function (x) { sum += this.k * x; }, by);
say('forEach', sum);
say('from', Array.from(l, function (x) { return this.k * x; }, by).join());
say('from a length', Array.from({ length: 3 }, function (x, i) { return this.k * i; }, by).join());
say('call itself', function (x) { return this.k * x; }.call(by, later(4)));

const want = [
  'map 6,2,4 (0)',
  'filter 1 (0)',
  'some true (0)',
  'forEach 12 (0)',
  'from 6,2,4 (0)',
  'from a length 0,2,4 (0)',
  'call itself 8 (1)'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
