// getters among the elements of an array run in the order of the keys, and what they change is seen
const hide = x => new Proxy({ x }, {}).x;
const seen = [];
const make = (at, change) => {
  const list = hide([ 1, 2, 3 ]);
  list.name = 'n';
  Object.defineProperty(list, at, { get() { seen.push(at); change(list); return 'g'; }, enumerable: true, configurable: true });
  Object.defineProperty(list, 2, { get() { seen.push(2); return 'last'; }, enumerable: true, configurable: true });
  return list;
};
const changes = {
  nothing: () => {},
  deletes: x => { delete x[1]; },
  hides: x => { Object.defineProperty(x, 1, { enumerable: false }); },
  writes: x => { x[1] = 'new'; },
  'writes the last': x => { Object.defineProperty(x, 2, { value: 5 }); },
  adds: x => { x[3] = 4; x.more = 5; },
  'deletes the name': x => { delete x.name; },
  'changes the name': x => { x.name = 'm'; },
};
const ways = {
  values: x => Object.values(x), entries: x => Object.entries(x), assign: x => Object.assign({}, x), 'assign to a list': x => Object.entries(Object.assign([ 7 ], x)),
  spread: x => ({ ...x }), 'spread after others': x => ({ name: 0, 1: 1, ...x }), rest: x => { const { 5: a, ...rest } = x; return rest; }, 'rest without one': x => { const { name, ...rest } = x; return rest; },
};
const out = [];
for (const change in changes) for (const way in ways) out.push(change + ', ' + way + ': ' + JSON.stringify(ways[way](make(0, changes[change]))) + ' ' + seen.splice(0).join(''));
const expected = `nothing, values: ["g",2,"last","n"] 02
nothing, entries: [["0","g"],["1",2],["2","last"],["name","n"]] 02
nothing, assign: {"0":"g","1":2,"2":"last","name":"n"} 02
nothing, assign to a list: [["0","g"],["1",2],["2","last"],["name","n"]] 02
nothing, spread: {"0":"g","1":2,"2":"last","name":"n"} 02
nothing, spread after others: {"0":"g","1":2,"2":"last","name":"n"} 02
nothing, rest: {"0":"g","1":2,"2":"last","name":"n"} 02
nothing, rest without one: {"0":"g","1":2,"2":"last"} 02
deletes, values: ["g","last","n"] 02
deletes, entries: [["0","g"],["2","last"],["name","n"]] 02
deletes, assign: {"0":"g","2":"last","name":"n"} 02
deletes, assign to a list: [["0","g"],["2","last"],["name","n"]] 02
deletes, spread: {"0":"g","2":"last","name":"n"} 02
deletes, spread after others: {"0":"g","1":1,"2":"last","name":"n"} 02
deletes, rest: {"0":"g","2":"last","name":"n"} 02
deletes, rest without one: {"0":"g","2":"last"} 02
hides, values: ["g","last","n"] 02
hides, entries: [["0","g"],["2","last"],["name","n"]] 02
hides, assign: {"0":"g","2":"last","name":"n"} 02
hides, assign to a list: [["0","g"],["2","last"],["name","n"]] 02
hides, spread: {"0":"g","2":"last","name":"n"} 02
hides, spread after others: {"0":"g","1":1,"2":"last","name":"n"} 02
hides, rest: {"0":"g","2":"last","name":"n"} 02
hides, rest without one: {"0":"g","2":"last"} 02
writes, values: ["g","new","last","n"] 02
writes, entries: [["0","g"],["1","new"],["2","last"],["name","n"]] 02
writes, assign: {"0":"g","1":"new","2":"last","name":"n"} 02
writes, assign to a list: [["0","g"],["1","new"],["2","last"],["name","n"]] 02
writes, spread: {"0":"g","1":"new","2":"last","name":"n"} 02
writes, spread after others: {"0":"g","1":"new","2":"last","name":"n"} 02
writes, rest: {"0":"g","1":"new","2":"last","name":"n"} 02
writes, rest without one: {"0":"g","1":"new","2":"last"} 02
writes the last, values: ["g",2,5,"n"] 0
writes the last, entries: [["0","g"],["1",2],["2",5],["name","n"]] 0
writes the last, assign: {"0":"g","1":2,"2":5,"name":"n"} 0
writes the last, assign to a list: [["0","g"],["1",2],["2",5],["name","n"]] 0
writes the last, spread: {"0":"g","1":2,"2":5,"name":"n"} 0
writes the last, spread after others: {"0":"g","1":2,"2":5,"name":"n"} 0
writes the last, rest: {"0":"g","1":2,"2":5,"name":"n"} 0
writes the last, rest without one: {"0":"g","1":2,"2":5} 0
adds, values: ["g",2,"last","n"] 02
adds, entries: [["0","g"],["1",2],["2","last"],["name","n"]] 02
adds, assign: {"0":"g","1":2,"2":"last","name":"n"} 02
adds, assign to a list: [["0","g"],["1",2],["2","last"],["name","n"]] 02
adds, spread: {"0":"g","1":2,"2":"last","name":"n"} 02
adds, spread after others: {"0":"g","1":2,"2":"last","name":"n"} 02
adds, rest: {"0":"g","1":2,"2":"last","name":"n"} 02
adds, rest without one: {"0":"g","1":2,"2":"last"} 02
deletes the name, values: ["g",2,"last"] 02
deletes the name, entries: [["0","g"],["1",2],["2","last"]] 02
deletes the name, assign: {"0":"g","1":2,"2":"last"} 02
deletes the name, assign to a list: [["0","g"],["1",2],["2","last"]] 02
deletes the name, spread: {"0":"g","1":2,"2":"last"} 02
deletes the name, spread after others: {"0":"g","1":2,"2":"last","name":0} 02
deletes the name, rest: {"0":"g","1":2,"2":"last"} 02
deletes the name, rest without one: {"0":"g","1":2,"2":"last"} 02
changes the name, values: ["g",2,"last","m"] 02
changes the name, entries: [["0","g"],["1",2],["2","last"],["name","m"]] 02
changes the name, assign: {"0":"g","1":2,"2":"last","name":"m"} 02
changes the name, assign to a list: [["0","g"],["1",2],["2","last"],["name","m"]] 02
changes the name, spread: {"0":"g","1":2,"2":"last","name":"m"} 02
changes the name, spread after others: {"0":"g","1":2,"2":"last","name":"m"} 02
changes the name, rest: {"0":"g","1":2,"2":"last","name":"m"} 02
changes the name, rest without one: {"0":"g","1":2,"2":"last"} 02`.split('\n');
for (let i = 0; i < Math.max(out.length, expected.length); i++) if (out[i] !== expected[i]) throw new Error(`got ${out[i]}\n    for ${expected[i]}`);
console.log('ok');
