// getters under names the language has as well: one that gives something else than the numbers around it was asked again
const said = [];
let calls = 0;
const text = i => { calls++; return i === 3 ? '12' : i; };
class Named {
  constructor(i) { this.i = i; }
  get length() { return text(this.i); }
  get size() { return text(this.i); }
  get byteLength() { return text(this.i); }
  get lastIndex() { return text(this.i); }
  get flags() { return text(this.i); }
  get source() { return text(this.i); }
  get description() { return text(this.i); }
  get other() { return text(this.i); }
}
const list = JSON.parse('[]');
for (let i = 0; i < 6; i++) list.push(new Named(i));

const sums = {
  length: l => { let s = 0; for (let i = 0; i < 6; i++) s += l[i].length * 2; return s; },
  size: l => { let s = 0; for (let i = 0; i < 6; i++) s += l[i].size * 2; return s; },
  byteLength: l => { let s = 0; for (let i = 0; i < 6; i++) s += l[i].byteLength * 2; return s; },
  lastIndex: l => { let s = 0; for (let i = 0; i < 6; i++) s += l[i].lastIndex * 2; return s; },
  flags: l => { let s = 0; for (let i = 0; i < 6; i++) s += l[i].flags * 2; return s; },
  source: l => { let s = 0; for (let i = 0; i < 6; i++) s += l[i].source * 2; return s; },
  description: l => { let s = 0; for (let i = 0; i < 6; i++) s += l[i].description * 2; return s; },
  other: l => { let s = 0; for (let i = 0; i < 6; i++) s += l[i].other * 2; return s; }
};
for (const name in sums) {
  calls = 0;
  said.push(name + ' ' + sums[name](list) + ' ' + calls);
}

// asked before every round
const rounds = o => { let n = 0; for (let i = 0; i < o.length; i++) n += i; return n; };
for (const o of [ list[2], list[3], list[5] ]) {
  calls = 0;
  said.push(rounds(o) + ' ' + calls);
}

const want = [
  'length 48 6',
  'size 48 6',
  'byteLength 48 6',
  'lastIndex 48 6',
  'flags 48 6',
  'source 48 6',
  'description 48 6',
  'other 48 6',
  '1 3',
  '66 13',
  '10 6'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
