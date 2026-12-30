// what lodash does: a wrapper that counts how often it's called in a short time
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const HOT_COUNT = 800, HOT_SPAN = 16;
const nativeNow = Date.now;
function shortOut(func) {
  let count = 0, lastCalled = 0;
  return function () {
    const stamp = nativeNow(), remaining = HOT_SPAN - (stamp - lastCalled);
    lastCalled = stamp;
    if (remaining > 0) {
      if (++count >= HOT_COUNT) return arguments[0];
    } else count = 0;
    return func.apply(undefined, arguments);
  };
}
const defs = [];
const set = shortOut((f, name) => { f.title = name; defs.push(name); return f; });
const one = set(x => x + 1, 'one');
const two = set(x => x + 2, 'two');
for (let i = 0; i < 5; i++) set(x => x + i, 'n' + i);
const started = Date.now(), again = Date.now();
const o = { at: started, neg: -started, plus: +started, off: started - 1000, list: [ started, 1, started + 5 ] };
const box = { any: started }; if (process.argv.length > 50) box.any = 'text';
let kinds = [ typeof started, started > 0, started < 0, started === again, started !== again, started == null, started >= again, !started, started ? 'yes' : 'no', started === 5, 0 < started, started > 1e12, -started < 0 ];
const waited = () => Date.now() - started;
say(one(1), two(1), one.title, defs.join());
say(kinds.join());
say(again - started, o.at + o.neg, o.plus - o.at, o.off - o.at, o.list[2] - o.list[0], o.list.length);
say(waited() >= 0 && waited() < 5000, Math.abs(o.at - Date.now()) < 5000, new Date(o.at).getFullYear() > 2020, box.any === o.at, typeof box.any);
say(String(started).length, JSON.stringify({ at: started }).length, (started / 1000 | 0) !== 0, [ started ].map(x => x - o.at).join());

const want = [
  '2 3 one one,two,n0,n1,n2,n3,n4',
  'number,true,false,true,false,false,true,false,yes,false,true,true,true',
  '0 0 0 -1000 5 3',
  'true true true true number',
  '13 20 true 0'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
