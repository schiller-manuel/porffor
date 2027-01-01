// results of map and splice over lists with holes keep them apart from undefined
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const show = a => a.length + ':' + Array.from({ length: a.length }, (_, i) => i in a ? String(a[i]) : '-').join();
const mixed = [ 1, 'a', null, , undefined, { v: 3 }, 2n, true, , ];
say(show(mixed.map(x => x)), show(mixed.map(() => undefined)), show([ 1, , 2 ].map(x => x)));
const cut = mixed.slice(), out = cut.splice(2, 4);
say(show(out), show(cut));
const f = (n) => { const l = [ n, , undefined, 'x', , ]; const m = l.map(x => x); return show(m) + ' ' + show(m.map(x => x === n ? undefined : x)) + ' ' + show(l.splice(0, 3)) + ' ' + show(l); };
say(f(3), f(4.5), 1 in [ 1, , 'a', undefined, null ].map(x => x));

const want = [
  '9:1,a,null,-,undefined,[object Object],2,true,- 9:undefined,undefined,undefined,-,undefined,undefined,undefined,undefined,- 3:1,-,2',
  '4:null,-,undefined,[object Object] 5:1,a,2,true,-',
  '5:3,-,undefined,x,- 5:undefined,-,undefined,x,- 3:3,-,undefined 2:x,- 5:4.5,-,undefined,x,- 5:undefined,-,undefined,x,- 3:4.5,-,undefined 2:x,- false'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
