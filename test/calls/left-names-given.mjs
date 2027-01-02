// the same through functions which are given the object, through held functions and in objects of the runtime
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
import { EventEmitter } from 'node:events';
const late = process.argv.length; // 2, only known at runtime
const pick = (a, b) => late > 1 ? b : a;
const show = (label, ...list) => say([ label, ...list.map(x => JSON.stringify(x) ?? String(x)) ].join(' '));

const m = new EventEmitter();
const heard = [];
if (late > 1) m.on(pick('no', 'yes'), x => heard.push(x));
m.emit('yes', 1);
m.emit('no', 2);
const yes = m.listenerCount('yes'), no = m.listenerCount('no');
show('events', heard, yes, no);

class Own extends EventEmitter { on = 1; other = 2; }
const own = new Own();
own[pick('on', 'other')] = late + 1;
const ownOn = own.on, ownOther = own.other, ownOnce = typeof own.once;
show('own class', ownOn, ownOther, ownOnce);

process[pick('first', 'second')] = 7;
const p1 = process.first, p2 = process.second, pp = typeof process.nextTick;
show('process', p1, p2, pp);

if (late > 1) Object.assign(process, { third: late });
const p3 = process.third, p4 = process.fourth;
show('process again', p3, p4);

const define = Object.defineProperty, t = { v: 1 };
if (late > 1) define(t, 'v', { value: 8 });
const tv = t.v;
show('held', tv);

const u = { v: 1 };
if (late > 1) Reflect.set(u, pick('w', 'v'), 9);
const uv = u.v;
show('Reflect', uv);

const put = (to, name, value) => { to[name] = value; return to; };
const d = { p: 1 };
if (late > 1) put(d, pick('q', 'p'), 40);
const dp = d.p;
show('given', dp, d);

const want = [
  'events [1] 1 0',
  'own class 1 3 "function"',
  'process undefined 7 "function"',
  'process again 2 undefined',
  'held 8',
  'Reflect 9',
  'given 40 {"p":40}'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
