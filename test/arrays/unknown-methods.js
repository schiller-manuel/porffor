// methods with a callback on values nothing is known about: arrays of every kind, what only looks like one, and what the callback does meanwhile
const show = x => typeof x === 'string' ? `'${x}'` : typeof x === 'bigint' ? `${x}n` : typeof x === 'symbol' ? x.toString() : Object.is(x, -0) ? '-0'
  : typeof x === 'function' ? 'function' : x === null || typeof x !== 'object' ? String(x)
  : Array.isArray(x) ? `[${Array.from({ length: x.length }, (_, i) => i in x ? show(x[i]) : 'hole').join(' ')}]` : `{${Object.keys(x).map(k => `${k}:${show(x[k])}`).join(' ')}}`;
let failed = 0;
const is = (what, got, want) => {
  if (typeof got !== 'string') got = show(got);
  if (got !== want) { failed++; console.log(`${what}: ${got} instead of ${want}`); }
};
const error = f => { try { return show(f()); } catch (e) { return e instanceof Error ? e.constructor.name : 'thrown ' + show(e); } };
const data = JSON.parse('{"people":[{"name":"Ann","age":30},{"name":"Bob","age":25,"tags":["x"]},{"age":41,"name":"Cyd"},{"name":"Dan","age":19}],"mixed":[1,"two",null,true,[3],{"four":4},-0.5],"empty":[],"numbers":[3,1,2],"texts":["b","a"]}');
const { people, mixed, empty, numbers, texts } = data;
const twice = f => { const r = []; for (let i = 0; i < 2; i++) r.push(f()); return show(r[0]) === show(r[1]) ? r[0] : r; };

is('map', twice(() => people.map(p => p.name)), "['Ann' 'Bob' 'Cyd' 'Dan']");
is('map to objects', twice(() => people.map(({ name, age }, i) => ({ i, name, old: age > 28 }))), "[{i:0 name:'Ann' old:true} {i:1 name:'Bob' old:false} {i:2 name:'Cyd' old:true} {i:3 name:'Dan' old:false}]");
is('map mixed', twice(() => mixed.map(x => x)), "[1 'two' null true [3] {four:4} -0.5]");
is('map to nothing', twice(() => mixed.map(() => {})), '[undefined undefined undefined undefined undefined undefined undefined]');
is('map to signed zeros', twice(() => numbers.map((x, i) => i % 2 ? -0 : 0)), '[0 -0 0]');
is('map with the array', twice(() => numbers.map((x, i, all) => all[all.length - 1 - i] - x)), '[-1 0 1]');
is('filter', twice(() => people.filter(p => p.age > 26).map(p => p.name)), "['Ann' 'Cyd']");
is('filter by what is there', twice(() => people.filter(p => p.tags).length), '1');
is('filter mixed', twice(() => mixed.filter(x => x)), "[1 'two' true [3] {four:4} -0.5]");
is('find', twice(() => people.find(p => p.age === 41)), "{age:41 name:'Cyd'}");
is('find nothing', twice(() => people.find(p => p.age === 42)), 'undefined');
is('findIndex', twice(() => people.findIndex(p => p.name === 'Dan')), '3');
is('findLast', twice(() => people.findLast(p => p.age > 20)), "{age:41 name:'Cyd'}");
is('findLastIndex', twice(() => people.findLastIndex(p => p.name === 'x')), '-1');
is('some and every', twice(() => [ people.some(p => p.age > 40), people.every(p => p.age > 40), empty.some(x => x), empty.every(x => x) ]), '[true false false true]');
is('reduce', twice(() => people.reduce((s, p) => s + p.age, 0)), '115');
is('reduce to a text', twice(() => people.reduce((s, p) => s + p.name, '')), 'AnnBobCydDan');
is('reduce without a start', twice(() => numbers.reduce((a, b) => Math.max(a, b))), '3');
is('reduce texts without a start', twice(() => texts.reduce((a, b) => a + b)), 'ba');
is('reduce nothing', error(() => empty.reduce((a, b) => a + b)), 'TypeError');
is('reduce nothing with a start', twice(() => empty.reduce((a, b) => a + b, 7)), '7');
is('reduceRight', twice(() => people.reduceRight((s, p) => s + p.name[0], '')), 'DCBA');
is('forEach', twice(() => { const r = []; people.forEach((p, i) => r.push(p.name + i)); return r; }), "['Ann0' 'Bob1' 'Cyd2' 'Dan3']");
is('forEach gives', twice(() => people.forEach(p => p)), 'undefined');
is('flatMap', twice(() => people.flatMap(p => p.tags ?? [ p.age, p.age + 1 ])), "[30 31 'x' 41 42 19 20]");
is('chain', twice(() => people.filter(p => p.age < 40).map(p => p.age * 2).reduce((a, b) => a + b, 0)), '148');
is('optional', twice(() => [ data.people?.map(p => p.age), data.missing?.map(p => p.age), data.numbers.map?.(x => -x) ]), '[[30 25 41 19] undefined [-3 -1 -2]]');
is('fewer and more arguments', twice(() => [ numbers.map((x, i, a, more) => more), numbers.map(function () { return arguments.length; }) ]), '[[undefined undefined undefined] [3 3 3]]');
is('this', twice(() => numbers.map(function (x) { return this.by * x; }, { by: 10 })), '[30 10 20]');
is('natives', twice(() => [ mixed.map(String).join(), numbers.map(Math.sqrt)[1], mixed.filter(Boolean).length, mixed.some(Array.isArray) ]), "['1,two,null,true,3,[object Object],-0.5' 1 6 true]");
is('no function', [ 1, null, undefined, 'x', {} ].map(f => error(() => people.map(f))).join(), 'TypeError,TypeError,TypeError,TypeError,TypeError');

// what isn't an array, or an own one
const values = JSON.parse('[[1,2],"text",{"length":2,"0":5,"1":6},7,null]');
const others = [ values[0], values[1], values[2], values[3], values[4], undefined, new Uint8Array([ 1, 2, 300 ]), new Map([ [ 1, 2 ] ]), new Set([ 1, 2 ]), { map: f => 'own ' + f(1) } ];
is('receivers', others.map(o => error(() => o.map(x => x * 2))).join(), "[2 4],TypeError,TypeError,TypeError,TypeError,TypeError,{0:2 1:4 2:88},TypeError,TypeError,'own 2'");
is('forEach of others', others.map(o => error(() => { let s = ''; o.forEach((v, k) => { s += `${k}=${v} `; }); return s; })).join(), "'0=1 1=2 ',TypeError,TypeError,TypeError,TypeError,TypeError,'0=1 1=2 2=44 ','1=2 ','1=1 2=2 ',TypeError");
class List extends Array { sum() { let s = 0; for (const x of this) s += x; return s; } }
class Own extends Array { map(f) { return 'own ' + f(this.length); } }
const list = List.from([ 1, 2, 3 ]), own = Own.of(1, 2), named = [ 1, 2 ];
named.map = f => 'named ' + f(9);
const arrays = [ list, own, named, [ 1, 2 ] ];
is('subclasses', arrays.map(a => show(a.map(x => x + 1))).join(), "[2 3 4],'own 3','named 10',[2 3]");
is('species', arrays.map(a => a.filter(x => x > 1).constructor.name).join(), 'List,Own,Array,Array');
is('species result', arrays[0].map(x => x * 2).sum(), '12');
const odd = [ 1, 2, 3 ];
odd.constructor = { [Symbol.species]: function (n) { this.made = n; } };
is('own species', [ odd, [ 1 ] ].map(a => show(a.map(x => x))).join(), '{0:1 1:2 2:3 made:3},[1]');
(function () { is('arguments', show(Array.prototype.map.call(arguments, x => x + 1)), '[2 3]'); })(1, 2);
is('called with others', [ 'ab', { length: 2, 0: 5 }, [ 1 ] ].map(o => show(Array.prototype.map.call(o, x => x + x))).join(), "['aa' 'bb'],[10 hole],[2]");

// holes, and arrays longer than what they store
const holes = [ 1, , 3, , ], long = JSON.parse('[1,2]');
long.length = 6;
const sparse = JSON.parse('[1]');
sparse[40] = 2;
is('holes, map', [ holes, long ].map(a => show(a.map(x => x * 2))).join(), '[2 hole 6 hole],[2 4 hole hole hole hole]');
is('holes, filter', [ holes, long, sparse ].map(a => show(a.filter(() => true))).join(), '[1 3],[1 2],[1 2]');
is('holes, forEach', [ holes, long, sparse ].map(a => { let s = ''; a.forEach((x, i) => { s += i; }); return s; }).join(), '02,01,040');
is('holes, find', [ holes, long, sparse ].map(a => { let n = 0; a.find(x => { n += x === undefined; }); return n; }).join(), '2,4,39');
is('holes, reduce', [ holes, long, sparse, [ , , 5 ] ].map(a => a.reduce((x, y) => x + y)).join(), '4,3,3,5');
is('holes, some', [ holes, long ].map(a => a.some(x => x === undefined)).join(), 'false,false');
is('sparse, map', [ sparse ].map(a => { const r = a.map(x => x); return r.length + show(Object.keys(r)); }).join(), "41['0' '40']");
const huge = JSON.parse('[1]');
huge.length = 3000000;
is('huge', huge.slice(0, 2000000).filter(x => x).length + show(huge.length = 2) + show(huge.map(x => x + 1)), '12[2 hole]');

// arrays that change while the callback runs
const copy = a => JSON.parse(JSON.stringify(a));
const during = (what, want, name, change) => {
  const run = a => {
    const seen = [], f = (x, i) => { seen.push(x); change(a, i); return true; }, r = name === 'map' ? a.map(f) : a.filter(f);
    return `${show(seen)} ${show(r)} ${show(a)}`;
  };
  is(`${name}, ${what}`, run(copy([ 1, 2, 3, 4 ])), want);
  is(`${name}, ${what} again`, run(copy([ 1, 2, 3, 4 ])), want);
};
const doing = {
  shorter: (a, i) => { if (i === 1) a.length = 2; }, emptied: a => { a.length = 0; }, longer: (a, i) => { a.push(i); }, popped: a => { a.pop(); }, shifted: a => { a.shift(); },
  hole: (a, i) => { if (i === 0) delete a[2]; }, replaced: (a, i) => { a[i + 1] = 'new'; }, objects: (a, i) => { a[3] = { i }; }, cut: (a, i) => { if (i === 0) a.splice(1, 2); },
};
const wanted = {
  map: {
    shorter: '[1 2] [true true hole hole] [1 2]', emptied: '[1] [true hole hole hole] []', longer: '[1 2 3 4] [true true true true] [1 2 3 4 0 1 2 3]', popped: '[1 2] [true true hole hole] [1 2]', shifted: '[1 3] [true true hole hole] [3 4]',
    hole: '[1 2 4] [true true hole true] [1 2 hole 4]', replaced: "[1 'new' 'new' 'new'] [true true true true] [1 'new' 'new' 'new' 'new']", objects: '[1 2 3 {i:2}] [true true true true] [1 2 3 {i:3}]', cut: '[1 4] [true true hole hole] [1 4]',
  },
  filter: {
    shorter: '[1 2] [1 2] [1 2]', emptied: '[1] [1] []', longer: '[1 2 3 4] [1 2 3 4] [1 2 3 4 0 1 2 3]', popped: '[1 2] [1 2] [1 2]', shifted: '[1 3] [1 3] [3 4]',
    hole: '[1 2 4] [1 2 4] [1 2 hole 4]', replaced: "[1 'new' 'new' 'new'] [1 'new' 'new' 'new'] [1 'new' 'new' 'new' 'new']", objects: '[1 2 3 {i:2}] [1 2 3 {i:2}] [1 2 3 {i:3}]', cut: '[1 4] [1 4] [1 4]',
  },
};
for (const name in wanted) for (const what in wanted[name]) during(what, wanted[name][what], name, doing[what]);
is('find while it shrinks', twice(() => { const a = copy([ 1, 2, 3, 4 ]), r = []; a.find(x => { r.push(x); a.pop(); }); return r; }), '[1 2 undefined undefined]');
is('findLast while it shrinks', twice(() => { const a = copy([ 1, 2, 3, 4 ]), r = []; a.findLast(x => { r.push(x); a.length = 1; }); return r; }), '[4 undefined undefined 1]');
is('becomes more than an array', twice(() => { const a = copy([ 1, 2, 3 ]), r = []; a.forEach((x, i) => { r.push(x); if (i === 0) Object.defineProperty(a, 1, { get: () => 'got' }); }); return r; }), "[1 'got' 3]");
is('frozen', twice(() => { const a = Object.freeze(copy([ 1, 2 ])); return [ a.map(x => x + 1), a.filter(x => x > 1) ]; }), '[[2 3] [2]]');
is('reduce while it grows', twice(() => { const a = copy([ 1, 2 ]); return a.reduce((s, x) => { a.push(x); return s + x; }, 0) * 10 + a.length; }), '34');
is('thrown', error(() => people.map(p => { if (p.age > 40) throw p.name; return p; })), "thrown 'Cyd'");
is('nested', twice(() => people.map(p => numbers.map(n => p.age % n).filter(x => x).length)), '[0 2 2 2]');
is('recursive', twice(() => { const depth = x => Array.isArray(x) ? 1 + x.map(depth).reduce((a, b) => Math.max(a, b), 0) : 0; return depth(JSON.parse('[1,[2,[3,[]]],[4]]')); }), '4');
is('kept', twice(() => { const all = []; people.forEach(p => { const f = () => p.name; all.push(f); }); return all.map(f => f()); }), "['Ann' 'Bob' 'Cyd' 'Dan']");
is('a function from a list', twice(() => [ x => x + 1, x => x * 2, String ].map(f => numbers.map(f))), "[[4 2 3] [6 2 4] ['3' '1' '2']]");

// long results, objects made meanwhile
const many = JSON.parse('[' + Array.from({ length: 5000 }, (_, i) => `{"id":${i},"text":"t${i}"}`).join() + ']');
let sum = 0, letters = 0;
for (let r = 0; r < 20; r++) {
  const made = many.map(m => ({ id: m.id, at: [ m.text ] })), some = many.filter(m => m.id % 3 === r % 3), pairs = many.flatMap(m => [ m.text, m.id ]);
  for (const m of made) { sum += m.id; letters += m.at[0].length; }
  for (const m of some) sum -= m.id;
  if (some.length !== (r % 3 < 2 ? 1667 : 1666) || pairs.length !== 10000 || pairs[9998] !== 't4999' || pairs[9999] !== 4999) throw new Error('long results');
}
is('long results', `${sum} ${letters}`, '166631667 477800');

// methods and prototypes that are replaced only now
const { map } = Array.prototype;
Array.prototype.map = function (f) { return 'replaced ' + map.call(this, f).length; };
is('replaced', twice(() => people.map(p => p.name)), 'replaced 4');
Array.prototype.map = map;
is('put back', twice(() => numbers.map(x => x)), '[3 1 2]');
Array.prototype[3] = 'inherited';
is('inherited index', numbers.map(x => x).length + show([ 1, , 3, , ].map(x => x)), "3[1 hole 3 'inherited']");
delete Array.prototype[3];
if (failed) throw new Error(`${failed} wrong`);
