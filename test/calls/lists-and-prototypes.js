// reading arguments asks the prototypes for what the caller didn't give
const pick = {};
const by = k => pick[k];
let said = '';
const show = (...x) => { said += '\n' + JSON.stringify(x); };
Object.prototype[5] = 'of objects';
pick.deep = (...list) => [ list[1], list[5], list[6], list.length ];
pick.deepOf = function () { return [ arguments[1], arguments[5], arguments[6], arguments.length ]; };
pick.key = (k, ...list) => list[k];
pick.keyOf = function (k) { return arguments[k]; };
pick.taken = (...list) => { const [ a, , , , , f, g ] = list; return [ a, f, g ]; };
pick.each = function (...list) { const out = []; for (const x of list) out.push(x); for (let i = 0; i < 7; i++) out.push(list[i]); return out; };
for (const list of [ [], [ 1, 2, 3 ], [ 1, 2, 3, 4, 5, 6 ], [ 1, 2, 3, 4, 5, 6, 7, 8 ] ]) {
  for (const k of [ 'deep', 'deepOf', 'taken', 'each' ]) show(k, by(k)(...list));
  for (const k of [ 'key', 'keyOf' ]) show(k, by(k)(5, ...list), by(k)('5', ...list), by(k)(0, ...list));
}
const known = function (...list) { return [ list[0], list[5] ]; };
show(known(), known(1), known(1, 2, 3, 4, 5, 6));
const want = `
["deep",[null,"of objects",null,0]]
["deepOf",[null,"of objects",null,0]]
["taken",[null,null,null]]
["each",[null,null,null,null,null,"of objects",null]]
["key","of objects","of objects",null]
["keyOf","of objects","of objects",0]
["deep",[2,"of objects",null,3]]
["deepOf",[2,"of objects",null,3]]
["taken",[1,null,null]]
["each",[1,2,3,1,2,3,null,null,"of objects",null]]
["key","of objects","of objects",1]
["keyOf","of objects","of objects",0]
["deep",[2,6,null,6]]
["deepOf",[2,6,null,6]]
["taken",[1,6,null]]
["each",[1,2,3,4,5,6,1,2,3,4,5,6,null]]
["key",6,6,1]
["keyOf",5,5,0]
["deep",[2,6,7,8]]
["deepOf",[2,6,7,8]]
["taken",[1,6,7]]
["each",[1,2,3,4,5,6,7,8,1,2,3,4,5,6,7]]
["key",6,6,1]
["keyOf",5,5,0]
[[null,"of objects"],[1,"of objects"],[1,6]]`;
if (said !== want) { const a = said.split('\n'), b = want.split('\n'), i = a.findIndex((x, i) => x !== b[i]); throw new Error(`line ${i} is ${a[i]} instead of ${b[i]}`); }
