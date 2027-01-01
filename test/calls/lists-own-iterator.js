// the language asks the iterator of arrays for what a rest parameter has, also when a program has its own
const pick = {};
const by = k => pick[k];
let said = '';
const show = (...x) => { said += '\n' + JSON.stringify(x); };
pick.taken = (...list) => { const [ a, b, ...more ] = list; return [ a, b, more ]; };
pick.each = function (...list) { const out = []; for (const x of list) out.push(x); return out; };
pick.copy = (...list) => [ 0, ...list ];
pick.on = (...list) => by('each')(...list);
pick.numbers = (...list) => [ list[0], list.length ];
const known = (...list) => { const out = []; for (const x of list) out.push(x); return out; };
const all = () => { for (const k of Object.keys(pick)) show(k, by(k)(), by(k)(1, 2, 3), by(k)('a', 'b', 'c', 'd', 'e', 'f')); show(known(), known(1, 2)); };
all();
const own = Array.prototype[Symbol.iterator];
Array.prototype[Symbol.iterator] = function* () { for (let i = this.length; i--;) yield [ this[i] ].length + ':' + this[i]; };
const reversed = [], keys = Object.keys(pick);
for (let i = 0; i < keys.length; i++) reversed.push(by(keys[i])(1, 2, 3), by(keys[i])('a', 'b', 'c', 'd', 'e', 'f'));
reversed.push(known(1, 2));
Array.prototype[Symbol.iterator] = own;
show(reversed);
all();
const want = `
["taken",[null,null,[]],[1,2,[3]],["a","b",["c","d","e","f"]]]
["each",[],[1,2,3],["a","b","c","d","e","f"]]
["copy",[0],[0,1,2,3],[0,"a","b","c","d","e","f"]]
["on",[],[1,2,3],["a","b","c","d","e","f"]]
["numbers",[null,0],[1,3],["a",6]]
[[],[1,2]]
[[["1:3","1:2",["1:1"]],["1:f","1:e",["1:d","1:c","1:b","1:a"]],["1:3","1:2","1:1"],["1:f","1:e","1:d","1:c","1:b","1:a"],[0,"1:3","1:2","1:1"],[0,"1:f","1:e","1:d","1:c","1:b","1:a"],["1:1:1","1:1:2","1:1:3"],["1:1:a","1:1:b","1:1:c","1:1:d","1:1:e","1:1:f"],[1,3],["a",6],["1:2","1:1"]]]
["taken",[null,null,[]],[1,2,[3]],["a","b",["c","d","e","f"]]]
["each",[],[1,2,3],["a","b","c","d","e","f"]]
["copy",[0],[0,1,2,3],[0,"a","b","c","d","e","f"]]
["on",[],[1,2,3],["a","b","c","d","e","f"]]
["numbers",[null,0],[1,3],["a",6]]
[[],[1,2]]`;
if (said !== want) { const a = said.split('\n'), b = want.split('\n'), i = a.findIndex((x, i) => x !== b[i]); throw new Error(`line ${i} is ${a[i]} instead of ${b[i]}`); }
