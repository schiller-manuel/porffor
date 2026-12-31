// objects in lists that become text
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const z = process.argv.length - 2, any = JSON.parse('{"l":[1,"b",null]}');
class P { constructor(x) { this.x = x; } get two() { return this.x * 2; } }
class T { constructor(x) { this.x = x; } toString() { return 'T' + this.x; } }
class V { constructor(x) { this.x = x; } valueOf() { return this.x; } }
class G { get [Symbol.toStringTag]() { return 'Gee'; } }
const pick = i => { const k = (i + z) % 9; return k === 0 ? { a: i } : k === 1 ? new P(i) : k === 2 ? any : k === 3 ? new T(i) : k === 4 ? new V(i) : k === 5 ? new G() : k === 6 ? [ { b: i }, new P(i) ] : k === 7 ? any.l : i; };
const text = x => `<${x}>`;
let s = 0;
for (let i = 0; i < 18; i++) {
  const l = [ i, pick(i), 'x' ];
  say(text(l), String(l), '' + l, l.join('-'), l + 1);
  const y = l[1];
  if (y instanceof P) s += y.two;
}
const plain = i => [ i % 2 ? { a: i } : new P(i), i ], other = i => i % 3 ? plain(i) : any.l;
for (let i = 0; i < 6; i++) { const l = other(i + z); say(text(l), String(l), l.join('+'), text(l.length)); if (l[0].a) s += l[0].a; if (l[0].two) s += l[0].two; }
const mixed = [ { a: 2 }, 'z', 10, new P(3), any, 9, [ { q: 1 } ] ];
if (z === 0) mixed.push(any.l);
mixed.sort();
say(mixed.map(x => typeof x).join(), s, mixed.length, mixed.toString());
const dict = {};
dict[plain(1)] = 1; dict[other(3)] = 2;
say(Object.keys(dict), 'a[object Object],1b'.split(plain(1)), 'abc'.concat(plain(2), other(3)), 'abc'.indexOf(plain(1)), isNaN(plain(1)), Number(plain(1)), +plain(1) || 0);

const want = [
  '<0,[object Object],x> 0,[object Object],x 0,[object Object],x 0-[object Object]-x 0,[object Object],x1',
  '<1,[object Object],x> 1,[object Object],x 1,[object Object],x 1-[object Object]-x 1,[object Object],x1',
  '<2,[object Object],x> 2,[object Object],x 2,[object Object],x 2-[object Object]-x 2,[object Object],x1',
  '<3,T3,x> 3,T3,x 3,T3,x 3-T3-x 3,T3,x1',
  '<4,[object Object],x> 4,[object Object],x 4,[object Object],x 4-[object Object]-x 4,[object Object],x1',
  '<5,[object Gee],x> 5,[object Gee],x 5,[object Gee],x 5-[object Gee]-x 5,[object Gee],x1',
  '<6,[object Object],[object Object],x> 6,[object Object],[object Object],x 6,[object Object],[object Object],x 6-[object Object],[object Object]-x 6,[object Object],[object Object],x1',
  '<7,1,b,,x> 7,1,b,,x 7,1,b,,x 7-1,b,-x 7,1,b,,x1',
  '<8,8,x> 8,8,x 8,8,x 8-8-x 8,8,x1',
  '<9,[object Object],x> 9,[object Object],x 9,[object Object],x 9-[object Object]-x 9,[object Object],x1',
  '<10,[object Object],x> 10,[object Object],x 10,[object Object],x 10-[object Object]-x 10,[object Object],x1',
  '<11,[object Object],x> 11,[object Object],x 11,[object Object],x 11-[object Object]-x 11,[object Object],x1',
  '<12,T12,x> 12,T12,x 12,T12,x 12-T12-x 12,T12,x1',
  '<13,[object Object],x> 13,[object Object],x 13,[object Object],x 13-[object Object]-x 13,[object Object],x1',
  '<14,[object Gee],x> 14,[object Gee],x 14,[object Gee],x 14-[object Gee]-x 14,[object Gee],x1',
  '<15,[object Object],[object Object],x> 15,[object Object],[object Object],x 15,[object Object],[object Object],x 15-[object Object],[object Object]-x 15,[object Object],[object Object],x1',
  '<16,1,b,,x> 16,1,b,,x 16,1,b,,x 16-1,b,-x 16,1,b,,x1',
  '<17,17,x> 17,17,x 17,17,x 17-17-x 17,17,x1',
  '<1,b,> 1,b, 1+b+ <3>',
  '<[object Object],1> [object Object],1 [object Object]+1 <2>',
  '<[object Object],2> [object Object],2 [object Object]+2 <2>',
  '<1,b,> 1,b, 1+b+ <3>',
  '<[object Object],4> [object Object],4 [object Object]+4 <2>',
  '<[object Object],5> [object Object],5 [object Object]+5 <2>',
  'object,number,number,object,object,object,object,string 40 8 1,b,,10,9,[object Object],[object Object],[object Object],[object Object],z',
  '["[object Object],1","1,b,"] ["a","b"] abc[object Object],21,b, -1 true NaN 0'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
