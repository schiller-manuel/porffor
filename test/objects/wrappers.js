// wrapper objects, and tables whose functions are only found at runtime, with changes made later
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const out = [];
const show = (...l) => say(l.map(x => typeof x === 'object' && x !== null ? 'object' : String(x)).join(' '));
const words = [ 'valueOf', 'toString', 'constructor', 'hasOwnProperty', 'pick', 'wrap', '__lookupGetter__' ];
const tools = { pick(o) { return o; }, wrap(o) { return { o }; } };

// a wrapper from valueOf, through a call only known at runtime
function up(word, x) { return tools[word].call(x, 'length'); }
for (const x of [ 'abc', 12.5, true ]) for (const w of words) {
  let r; try { r = up(w, x); } catch (e) { show(w, typeof x, e.name); continue; }
  show(w, typeof x, typeof r, r === x, r == x, typeof r === 'object' && r !== null ? r.constructor?.name : '-', Object.prototype.toString.call(r));
}
const text = up('valueOf', 'abcd');
show(text.length, text[1], text['2'], text[9], text.at(-1), text.toUpperCase(), Object.keys(text).join(), 1 in text, 7 in text, 'length' in text, text + '!', `${text}`, JSON.stringify([ text ]), JSON.stringify({ text }));
let seen = ''; for (const k in text) seen += k; for (const c of text) seen += c; show(seen, [ ...text ].join('-'));
text.extra = { deep: 1 }; show(text.extra.deep, Object.keys(text).join(), delete text.extra, text.extra);
const num = up('valueOf', 41); show(num + 1, num > 40, num.toFixed(1), JSON.stringify(num), Object.keys(num).length, num.missing, [ 3, num, 1 ].map(Number).join());
const flag = up('valueOf', false); show(flag ? 'object is true' : 'no', flag.valueOf() ? 'yes' : 'value is false', JSON.stringify({ flag }), flag + 1);
try { text[0] = 'z'; show('silent', text[0]); } catch (e) { show(e.name); }
try { text.length = 0; show('silent', text.length); } catch (e) { show(e.name); }

// text conversion with effects
class Counted { constructor(n) { this.n = n; this.asked = 0; } toString() { this.asked++; this.last = 'text' + this.asked; return this.last; } }
const c = new Counted(3), byName = { text1: 'one', text2: 'two', hasOwn(x) { return x.n; } };
show(byName.hasOwnProperty(c), c.asked, byName[words[3]](c), c.asked, c.last, c.n, byName[words[3]]('text2'));

// functions given along
class View { constructor(name) { this.name = name; } }
const parts = { greet(text, render) { return 'hi ' + render(text) + ' ' + this.name; }, shout(text, render) { return render(text).toUpperCase(); } };
const view = new View('Ada');
for (const w of [ 'greet', 'shout', 'constructor', 'valueOf', '__defineGetter__' ]) {
  const r = parts[w].call(view, 'x{y}', t => (t ?? 'none').replace('{y}', view.name));
  show(w, typeof r, r === view, view.name, typeof r === 'object' ? r?.constructor?.name : r);
}
show(Object.keys(view).join(), Object.getOwnPropertyDescriptor(view, 'x{y}')?.enumerable, view['x{y}']);
parts.__defineSetter__('later', function (v) { this.name2 = v; }); parts.later = 5; show(parts.name2, parts.later);

// changed afterwards
class Point { constructor(x) { this.x = x; } get twice() { return this.x * 2; } }
const p = new Point(4), get = (o, w, k) => o[w](k);
show(get(p, words[3], 'x'), get(p, words[3], 'twice'), typeof get(p, words[6], 'twice'), get(p, words[6], 'twice').call({ x: 9 }), get(p, words[6], 'x'));
Object.defineProperty(p, 'x', { get() { return 11; }, configurable: true });
show(p.twice, get(p, words[3], 'x'), get(p, words[6], 'x').call(), get(p, 'valueOf') === p);
Object.setPrototypeOf(p, { valueOf() { return 'new parent'; }, hasOwnProperty: () => 'mine' });
show(get(p, words[0]), get(p, words[3], 'x'), p.twice, p instanceof Point);
Object.prototype.pick = function (k) { return 'from all ' + k; };
show(get({}, words[4], 1), get(tools, words[4], 2), get([], words[4], 3), get('s', words[4], 4));
delete Object.prototype.pick;
show({}[words[4]], typeof tools[words[4]]);
String.prototype.half = function () { return this.slice(0, this.length / 2) + typeof this; };
show('abcdef'.half(), up('valueOf', 'abcdef').half());
show(tools[words[4]].apply(view, [ 1, 2 ]), tools[words[0]].apply(view, []) === view, tools[words[1]].apply(view, [ 1 ]), tools[words[3]].apply(view, [ 'name' ]));

const want = [
  'valueOf string object false true String [object String]',
  'toString string string false false - [object String]',
  'constructor string object false false String [object String]',
  'hasOwnProperty string boolean false false - [object Boolean]',
  'pick string string false false - [object String]',
  'wrap string object false false Object [object Object]',
  '__lookupGetter__ string undefined false false - [object Undefined]',
  'valueOf number object false true Number [object Number]',
  'toString number string false false - [object String]',
  'constructor number object false false String [object String]',
  'hasOwnProperty number boolean false false - [object Boolean]',
  'pick number string false false - [object String]',
  'wrap number object false false Object [object Object]',
  '__lookupGetter__ number undefined false false - [object Undefined]',
  'valueOf boolean object false true Boolean [object Boolean]',
  'toString boolean string false false - [object String]',
  'constructor boolean object false false String [object String]',
  'hasOwnProperty boolean boolean false false - [object Boolean]',
  'pick boolean string false false - [object String]',
  'wrap boolean object false false Object [object Object]',
  '__lookupGetter__ boolean undefined false false - [object Undefined]',
  '4 b c undefined d ABCD 0,1,2,3 true false true abcd! abcd ["abcd"] {"text":"abcd"}',
  '0123abcd a-b-c-d',
  '1 0,1,2,3,extra true undefined',
  '42 true 41.0 41 0 undefined 3,41,1',
  'object is true value is false {"flag":false} 1',
  'silent a',
  'silent 4',
  'true 1 true 2 text2 3 true',
  'greet string false Ada hi xAda Ada',
  'shout string false Ada XADA',
  'constructor object false Ada String',
  'valueOf object true Ada View',
  '__defineGetter__ undefined false Ada undefined',
  'name,x{y} true none',
  '5 undefined',
  'true false function 18 undefined',
  '22 true 11 true',
  'new parent mine undefined false',
  'from all 1 2 from all 3 from all 4',
  'undefined function',
  'abcobject abcobject',
  '1 true [object Object] true'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
