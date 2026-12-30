// call and apply on what is only found at runtime
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
class Row { constructor(n) { this.n = n; } add(k) { return new Row(this.n + k); } get twice() { return this.n * 2; } }
const view = { title: 'T', size: 3, tell() { return this.title + arguments.length; }, sum(a, b = 5) { return a + b + this.size; }, row: new Row(1), list: [ 1, 2 ], none: null, all(...x) { return x.length + ':' + x.join('|'); }, bound: function (x) { return this.title + x; }.bind({ title: 'B' }) };
const names = [ 'title', 'size', 'tell', 'sum', 'row', 'list', 'none', 'all', 'bound', 'toString', 'hasOwnProperty', 'valueOf', 'missing' ];
const what = v => v === view ? 'view' : v instanceof Row ? 'row ' + v.twice : v === null || typeof v !== 'object' ? String(v) : Array.isArray(v) ? 'list ' + v.length : 'object';
const isFunction = x => typeof x === 'function';
for (const n of names) {
  let v = view[n];
  if (isFunction(v)) v = v.call(view);
  say(n, what(v), view.row.add(1).n);
}
for (const n of names) { const v = view[n]; if (isFunction(v)) say(n, what(v.call(view, 7)), what(v.call(view, 'size', 2)), what(v.apply(view, [ 4 ])), what(v.apply(view, [ 'n', 9, 1 ])), what(v.apply(view)), what(v.apply(view, null)), what(Reflect.apply(v, view, [ 1, 2 ]))); }
for (const n of names) { let r; try { r = what(view[n].call(view, 1)); } catch (e) { r = e.name; } say(n, r); }
for (const n of names) { let r; try { r = what(view[n].apply(view, names)); } catch (e) { r = e.name; } say(n, r); }
const pick = [ (x, y) => x.n + y.n, (x, y) => x.add(y.n), Math.max, function () { return this.n; }, (...l) => l.map(x => x.n).join(), (a, b, c) => typeof c ];
const p = new Row(3), q = new Row(4);
pick.forEach((f, k) => say(k, what(f.call(p, p, q)), what(f.apply(q, [ p, q ])), what(Reflect.apply(f, p, [ q, q ]))));
say(p.add(1).twice, q.n, Object.keys(p).join());
const how = [ Function.prototype.call, Function.prototype.apply, Function.prototype.bind ];
say(what(how[0].call(view.sum, view, 1, 2)), what(how[1].call(view.sum, view, [ 1, 2 ])), what(how[2].call(view.sum, view, 1)(4)), how.map(f => f.name).join());
try { view.sum.apply(view, 5); } catch (e) { say(e.name); }
say(what(view.all.apply(null, { length: 2, 0: 'x', 1: 'y' })), what(view.sum.apply(view, new Uint8Array([ 3, 4 ]))));
(function () { for (const n of [ 'tell', 'sum', 'all' ]) say(what(view[n].apply(view, arguments))); })(6, 7, 8);
delete p.n; p.__proto__ = { n: 'up' }; say(what(pick[3].call(p)), what(pick[3].apply(p, [])));
// one of several functions that unknown code has too
const other = process.argv.length > 5, kinds = (x, y, z) => [ x, y, z ].map(v => typeof v + v).join(), mixed = [ 1, 'm', null ];
say(Reflect.apply(kinds, null, [ 2 ]), (other ? Math.max : kinds).apply(null, mixed));
say((other ? Math.max : kinds).call(null, 'a', 1, null));

const want = [
  'title T 2',
  'size 3 2',
  'tell T0 2',
  'sum NaN 2',
  'row row 2 2',
  'list list 2 2',
  'none null 2',
  'all 0: 2',
  'bound Bundefined 2',
  'toString [object Object] 2',
  'hasOwnProperty false 2',
  'valueOf view 2',
  'missing undefined 2',
  'tell T1 T2 T1 T3 T0 T0 T2',
  'sum 15 size23 12 n93 NaN NaN 6',
  'all 1:7 2:size|2 1:4 3:n|9|1 0: 0: 2:1|2',
  'bound B7 Bsize B4 Bn Bundefined Bundefined B1',
  'toString [object Object] [object Object] [object Object] [object Object] [object Object] [object Object] [object Object]',
  'hasOwnProperty false true false false false false false',
  'valueOf view view view view view view view',
  'title TypeError',
  'size TypeError',
  'tell T1',
  'sum 9',
  'row TypeError',
  'list TypeError',
  'none TypeError',
  'all 1:1',
  'bound B1',
  'toString [object Object]',
  'hasOwnProperty false',
  'valueOf view',
  'missing TypeError',
  'title TypeError',
  'size TypeError',
  'tell T13',
  'sum titlesize3',
  'row TypeError',
  'list TypeError',
  'none TypeError',
  'all 13:title|size|tell|sum|row|list|none|all|bound|toString|hasOwnProperty|valueOf|missing',
  'bound Btitle',
  'toString [object Object]',
  'hasOwnProperty true',
  'valueOf view',
  'missing TypeError',
  '0 7 7 8',
  '1 row 14 row 14 row 16',
  '2 NaN NaN NaN',
  '3 3 4 3',
  '4 3,4 3,4 4,4',
  '5 undefined undefined undefined',
  '8 4 n',
  '6 6 8 call,apply,bind',
  'TypeError',
  '2:x|y 10',
  'T3',
  '16',
  '3:6|7|8',
  'up up',
  'number2,undefinedundefined,undefinedundefined number1,stringm,objectnull',
  'stringa,number1,objectnull'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
