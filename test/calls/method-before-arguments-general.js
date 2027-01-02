// what a call calls is read before the arguments, on values nothing is known about and in functions that wait
const said = [], say = (...x) => { said.push(x.join(' ')); };
const rounds = process.argv.length > 9 ? 3 : 2, later = x => process.argv.length > 99 ? null : x;

const call = (o, f, x) => o.work((f?.(), x));
const swap = (o, name, f) => () => { o[name] = f; };
for (let i = 0; i < rounds; i++) {
  const o = JSON.parse(`{ "n": ${i} }`);
  o.work = function (x) { return `work ${this.n} ${x}`; };
  say(call(o, null, 1), call(o, swap(o, 'work', function (x) { return `other ${this.n} ${x}`; }), 2), call(o, null, 3));
  say(call(o, swap(o, 'work', undefined), 4));
  let ran = 0;
  try { say(o.work((ran++, o.work = x => 'given ' + x, 5))); } catch (e) { say(e.name, ran); }
  say(call(o, null, 6));
  // by the type when it runs, here nothing replaces them
  const list = JSON.parse('[ 1, 2, 3 ]'), text = JSON.parse('"text"');
  say(list.indexOf(list.push(4) - 1), list.concat(list.length = 2).length, text.concat(o.n = 7), text.indexOf(call({ work: x => x }, null, 'x')));
}
{ // getters of all kinds of objects
  const log = [];
  const some = [
    { get work() { log.push('get 0'); return x => { log.push('call ' + x); return x; }; } },
    Object.defineProperty(JSON.parse('{}'), 'work', { get() { log.push('get 1'); return x => { log.push('call ' + x); return x + 1; }; } }),
    new class { get work() { log.push('get 2'); return x => { log.push('call ' + x); return x + 2; }; } }(),
    Object.assign(() => 1, { work(x) { log.push('no getter'); return x + 3; } })
  ];
  let sum = 0;
  for (let i = 0; i < 4 * rounds; i++) sum += some[i % 4].work((log.push('argument'), i));
  say(sum, log.join(', '));
}
{ // hasOwnProperty is asked in a way of its own
  const o = JSON.parse('{ "a": 1 }'), has = (o, f) => o.hasOwnProperty((f?.(), 'a'));
  say(has(o), has(o, () => { o.hasOwnProperty = () => 'mine'; }), has(o), has(JSON.parse('{ "b": 1 }')));
}
{ // on primitives
  String.prototype.twice = function () { return this + this; };
  Number.prototype.half = function (x) { return this / 2 + x; };
  const text = later('ab'), number = later(8);
  for (let i = 0; i < rounds; i++) {
    say(text.twice(String.prototype.twice = function (x) { return `${this}${typeof x}`; }), text.twice(1));
    say(number.half((Number.prototype.half = x => x, 1)), number.half(1));
  }
}
{ // values of which only some have a layout
  const some = [ { go: x => 'a' + x }, JSON.parse('{}'), { go: x => 'b' + x, more: 1 } ];
  some[1].go = x => 'c' + x;
  for (let i = 0; i < 3 * rounds; i++) { const o = some[i % 3]; say(o.go(((o.go = x => 'd' + x), i)), o.go(1)); }
}
const soon = x => new Promise(done => setTimeout(done, 0, x));
class Job {
  constructor(n) { this.n = n; this.end = x => `end ${n} ${x}`; }
  start(x) { return `start ${this.n} ${x}`; }
  get step() { this.n++; return x => `step ${this.n} ${x}`; }
}
const first = Job.prototype.start;
const run = async o => {
  const parts = [];
  parts.push(o.start(await soon((Job.prototype.start = function (x) { return `other ${this.n} ${x}`; }, 1))));
  parts.push(o.start(await soon((Job.prototype.start = first, 2))));
  parts.push(o.start(await soon(3)));
  parts.push(o.end(await soon((o.end = x => 'new ' + x, 4))), o.end(5));
  parts.push(o.step(await soon(o.n)), o.step(o.n));
  return parts.join(', ');
};
const steps = function* (o) {
  yield o.start(yield 'ready');
  yield o.end(yield o.n);
  yield o.step(yield o.n);
};
const main = async () => {
  for (let i = 0; i < rounds; i++) say(await run(new Job(i)));
  say(await run(Object.assign(JSON.parse('{ "n": 5 }'), { start: x => 'own ' + x, end: x => 'end ' + x, step: x => 'step ' + x })));
  const job = new Job(20), all = steps(job);
  say(all.next().value);
  Job.prototype.start = x => 'changed ' + x;
  say(all.next('a').value, all.next().value);
  job.end = x => 'changed ' + x;
  say(all.next('b').value, all.next().value);
  job.n = 40;
  say(all.next('c').value, all.next().done);
};
main().then(finish);

function finish() {
  const want = [
    'work 0 1 work 0 2 other 0 3',
    'other 0 4',
    'TypeError 1',
    'given 6',
    '2 3 text7 2',
    'work 1 1 work 1 2 other 1 3',
    'other 1 4',
    'TypeError 1',
    'given 6',
    '2 3 text7 2',
    '40 get 0, argument, call 0, get 1, argument, call 1, get 2, argument, call 2, argument, no getter, get 0, argument, call 4, get 1, argument, call 5, get 2, argument, call 6, argument, no getter',
    'true true mine false',
    'abab abnumber',
    '5 1',
    'abfunction abnumber',
    '1 1',
    'a0 d1',
    'c1 d1',
    'b2 d1',
    'd3 d1',
    'd4 d1',
    'd5 d1',
    'start 0 1, other 0 2, start 0 3, end 0 4, new 5, step 1 1, step 2 2',
    'start 1 1, other 1 2, start 1 3, end 1 4, new 5, step 2 2, step 3 3',
    'own 1, own 2, own 3, end 4, new 5, step 5, step 5',
    'ready',
    'start 20 a 20',
    'end 20 b 21',
    'step 40 c true'
  ];
  let wrong = 0;
  for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
  if (wrong) throw new Error(wrong + ' wrong');
}
