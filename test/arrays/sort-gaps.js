// functions that change a list with gaps while it is sorted: gaps go last, what was added stays behind them
const said = [];
const later = x => Math.random() < 0 ? 0 : x;
const show = l => { let s = l.length + ':'; for (let i = 0; i < l.length; i++) s += i in l ? ' ' + l[i] : ' _'; return s; };
let asked = 0;
const list = (n, room) => { const l = []; for (let i = 0; i < n; i++) l.push(i * 7 % 10 + later(1)); l.length = room; asked = 0; return l; };

let l = list(4, 8); l.sort((a, b) => a - b);
said.push(`nothing ${show(l)}`);
l = list(12, 20); l[19] = 3; l.sort((a, b) => b - a);
said.push(`nothing ${show(l)}, ${show(l.toSorted((a, b) => a - b))}`);
l = list(4, 8); l.sort((a, b) => { if (asked++ < 2) l.push(50); return a - b; });
said.push(`push ${show(l)}`);
l = list(4, 8); l.sort((a, b) => { if (asked++ === 1) l[10] = 9; return b - a; });
said.push(`far away ${show(l)}`);
l = list(4, 8); l.sort((a, b) => { if (asked++ === 1) l.length = 6; return b - a; });
said.push(`shorter ${show(l)}`);
l = list(4, 8); l.sort((a, b) => { if (asked++ === 1) l.length = 2; return b - a; });
said.push(`too short ${show(l)}`);
l = list(4, 8); l.sort((a, b) => { if (asked++ === 1) l.length = 0; return b - a; });
said.push(`empty ${show(l)}`);
l = list(4, 8); l.sort((a, b) => { if (asked++ === 1) l[6] = 9; return b - a; });
said.push(`gap ${show(l)}`);

const want = [
  'nothing 8: 1 2 5 8 _ _ _ _',
  'nothing 20: 10 9 8 8 7 6 5 4 3 3 2 1 1 _ _ _ _ _ _ _, 20: 1 1 2 3 3 4 5 6 7 8 8 9 10 undefined undefined undefined undefined undefined undefined undefined',
  'push 10: 1 2 5 8 _ _ _ _ 50 50',
  'far away 11: 8 5 2 1 _ _ _ _ _ _ 9',
  'shorter 6: 8 5 2 1 _ _',
  'too short 4: 8 5 2 1',
  'empty 4: 8 5 2 1',
  'gap 8: 8 5 2 1 _ _ _ _'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
