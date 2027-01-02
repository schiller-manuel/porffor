// getters of objects that keep their layout, which give something else than what the loop around takes them for
let calls = 0;
class Half { constructor(i) { this.i = i; } get at() { calls++; return this.i === 3 ? 2.5 : this.i; } }
class Text { constructor(i) { this.i = i; } get at() { calls++; return this.i === 3 ? '2' : this.i; } }
class None { constructor(i) { this.i = i; } get at() { calls++; return this.i === 3 ? undefined : this.i; } }
const letters = [ 'a', 'b', 'c', 'd', 'e', 'f' ], numbers = [ 5, 6, 7, 8, 9, 10 ], bytes = new Uint8Array([ 1, 2, 3, 4, 5, 6 ]);
const halves = [], texts = [], nones = [];
for (let i = 0; i < 6; i++) { halves.push(new Half(i)); texts.push(new Text(i)); nones.push(new None(i)); }
const said = [];
const show = (name, f) => { calls = 0; const r = f(); said.push(`${name}: ${r} ${calls}`); };
show('half index', () => { let s = ''; for (let i = 0; i < 6; i++) s += letters[halves[i].at]; return s; });
show('half number', () => { let s = 0; for (let i = 0; i < 6; i++) s += halves[i].at * 2; return s; });
show('half bits', () => { let s = 0; for (let i = 0; i < 6; i++) s += halves[i].at | 0; return s; });
show('half bytes', () => { let s = 0; for (let i = 0; i < 6; i++) s += bytes[halves[i].at] ?? 100; return s; });
show('half list', () => { let s = 0; for (let i = 0; i < 6; i++) s += numbers[halves[i].at] ?? 100; return s; });
show('half count', () => { let s = 0; for (let i = 0; i < 6; i++) for (let k = 0; k < halves[i].at; k++) s++; return s; });
show('text index', () => { let s = ''; for (let i = 0; i < 6; i++) s += letters[texts[i].at]; return s; });
show('text number', () => { let s = 0; for (let i = 0; i < 6; i++) s += texts[i].at * 2; return s; });
show('text sum', () => { let s = 0; for (let i = 0; i < 6; i++) s += texts[i].at - 1; return s; });
show('none index', () => { let s = ''; for (let i = 0; i < 6; i++) s += letters[nones[i].at]; return s; });
show('none number', () => { let s = 0; for (let i = 0; i < 6; i++) s += (nones[i].at ?? 9) * 2; return s; });
show('none sum', () => { let s = 0; for (let i = 0; i < 6; i++) s += nones[i].at - 1; return s; });
show('none count', () => { let s = 0; for (let i = 0; i < 6; i++) for (let k = 0; k < nones[i].at; k++) s++; return s; });
show('sizes', () => { const a = []; for (let i = 0; i < 6; i++) a[halves[i].at] = i; return a.length + ' ' + a.join(); });
show('sums', () => { let k = 0; for (let i = 0; i < 6; i++) k += halves[i].at; return k; });
show('steps', () => { let k = 0, n = 0; while (k < 20) { k += halves[(k | 0) % 5 + 1].at; n++; } return k + ' ' + n; });
show('shift', () => { let k = 0; for (let i = 0; i < 6; i++) k = (k << 1) + halves[i].at; return k; });
show('char', () => { let k = 0; for (let i = 0; i < 6; i++) k += 'abcdef'.charCodeAt(halves[i].at); return k; });

const want = [
  'half index: abcundefinedef 6',
  'half number: 29 6',
  'half bits: 14 6',
  'half bytes: 117 6',
  'half list: 137 6',
  'half count: 15 21',
  'text index: abccef 6',
  'text number: 28 6',
  'text sum: 8 6',
  'none index: abcundefinedef 6',
  'none number: 42 6',
  'none sum: NaN 6',
  'none count: 12 18',
  'sizes: 6 0,1,2,,4,5 6',
  'sums: 14.5 6',
  'steps: 24.5 7 7',
  'shift: 53 6',
  'char: 596 6'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
