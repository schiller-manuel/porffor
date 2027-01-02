// what is read from the lists, and what the objects have afterwards
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const any = JSON.parse('{"a":1,"b":"two"}');
const make = n => ({ a: n, b: 'b' + n, c: [ n ] });
let sum = 0, text = '';
for (let i = 0; i < 6; i++) {
  const o = i % 3 === 0 ? any : i % 3 === 1 ? make(i) : { a: i, d: { e: i } };
  for (const k of Object.keys(o)) text += k + ' ';
  for (const v of Object.values(o)) text += typeof v + ' ';
  for (const [ k, v ] of Object.entries(o)) { text += k + ':'; if (typeof v === 'number') sum += v; else if (typeof v === 'object') text += Object.keys(v).length; }
  for (const k in o) if (Object.prototype.hasOwnProperty.call(o, k)) sum += k.length;
  if (o.hasOwnProperty('d')) sum += o.d.e;
  if (Object.hasOwn(o, 'c')) sum += o.c[0];
  o.a++;
  o.more = 1;
  text += Object.keys(o).length + ';';
}
say(sum, text, JSON.stringify(any));

const want = [
  '46 a b number string a:b:3;a b c number string object a:b:c:14;a d number object a:d:13;a b more number string number a:b:more:3;a b c number string object a:b:c:14;a d number object a:d:13; {"a":3,"b":"two","more":1}'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
