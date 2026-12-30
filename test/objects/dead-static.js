// objects made while compiling that nothing uses afterwards don't make those of the same constructor slower or different
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };

function List() { this.items = []; }
List.prototype.add = function (x) { this.items.push(x); return this; };
List.prototype.sum = function () { let s = 0; for (let i = 0; i < this.items.length; i++) s += this.items[i].value; return s; };
function Item(value, list) { this.value = value; this.list = list; this.lists = new List(); }

// each with an own list, all dropped at once
const warm = n => {
  let last = null;
  for (let i = 0; i < n; i++) { const l = new List(); last = new Item(i, l); l.add(last).add(new Item(i * 2, l)); last.lists.add(last); }
  return last;
};
const first = warm(120).value;
let kept = warm(70);
say(first, kept.value, kept.list.sum(), kept.lists.sum());

const later = n => { const l = new List(); for (let i = 0; i < n; i++) l.add(new Item(i + 0.5, l)); return l; };
const l = later(+process.argv.length + 98);
say(l.items.length > 90, l.sum() / l.items.length === l.items.length / 2, l.items[3].lists.items.length, l.items[4].list === l);

// a field only dropped ones have
function Node(next) { this.next = next; if (next === null) this.end = 'yes'; }
let chain = null;
for (let i = 0; i < 100; i++) chain = new Node(chain);
let count = 0;
for (let x = chain; x; x = x.next) count += x.end === undefined ? 1 : 1000;
chain = null;
say(count, new Node(process.argv).end, new Node(process.argv.length > 1000 ? 1 : null).end);

// one of them is only on an object of the language, under a name no code here has
function Note(text) { this.text = text; this.at = [ text ]; }
Array.prototype.message = new Note('on arrays');
const notes = [];
for (let i = 0; i < process.argv.length + 1; i++) notes.push(new Note('note ' + i));
say(notes[2].text, notes[1].at[0], notes[0].at.length, Object.keys(notes[0]).join());
const name = [ 'mess', 'age' ].slice(0, process.argv.length).join('');
say([][name].text, [][name].at[0], [][name] instanceof Note);
delete Array.prototype[name];
say([][name]);

const want = [
  '119 69 207 69',
  'true true 0 true',
  '1099 undefined yes',
  'note 2 note 1 1 text,at',
  'on arrays on arrays true',
  'undefined'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
