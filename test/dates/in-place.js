// dates that are made, read, compared and converted where the compiler knows them
const n = process.argv.length; // 2, only known when it runs
process.env.TZ = 'Europe/Berlin';
let failed = 0;
const check = (name, got, want) => {
  if (Object.is(got, want)) return;
  failed++;
  console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};
const error = f => { try { return f(); } catch (e) { return e.name; } };

const d = new Date(Date.UTC(2024, 1, 29, 22 + n, 5, 6, 7)), bad = new Date(NaN);
check('utc', [ d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCDay(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds() ].join(), '2024,2,1,5,0,5,6,7');
check('local', [ d.getFullYear(), d.getMonth(), d.getDate(), d.getDay(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds() ].join(), '2024,2,1,5,1,5,6,7');
check('time', d.getTime(), 1709251506007);
check('value', d.valueOf(), 1709251506007);
check('offset', d.getTimezoneOffset(), -60);
for (const [ name, x ] of [ [ 'year', bad.getFullYear() ], [ 'month', bad.getMonth() ], [ 'date', bad.getDate() ], [ 'day', bad.getUTCDay() ], [ 'hours', bad.getUTCHours() ], [ 'time', bad.getTime() ], [ 'offset', bad.getTimezoneOffset() ], [ 'number', +bad ], [ 'minus', bad - d ] ]) check('invalid ' + name, x, NaN);
process.env.TZ = 'Asia/Tokyo';
check('other zone', d.getHours(), 9);
process.env.TZ = 'Europe/Berlin';
check('zone again', d.getHours(), 1);

// arguments
const time = (...x) => x[0].getTime();
check('number', time(new Date(n)), 2);
check('fraction', time(new Date(n + .9)), 2);
check('negative fraction', time(new Date(-n - .9)), -2);
check('zero', time(new Date(-0 * n)), 0);
check('largest', time(new Date(8.64e15)), 8.64e15);
check('too large', time(new Date(8.64e15 + n)), NaN);
check('undefined', time(new Date(undefined)), NaN);
check('null', time(new Date(null)), 0);
check('true', time(new Date(n === 2)), 1);
check('date', time(new Date(d)), 1709251506007);
check('invalid date', time(new Date(bad)), NaN);
check('text', time(new Date(`2024-0${n}-01`)), 1706745600000);
check('local text', time(new Date(`2024-0${n}-01T00:00`)), 1706742000000);
check('no date', time(new Date(`x${n}`)), NaN);
check('object', time(new Date({ valueOf: () => n })), 2);
check('object with text', time(new Date({ toString: () => '2024', valueOf: () => ({}) })), 1704067200000);
check('bigint', error(() => new Date(BigInt(n))), 'TypeError');
check('symbol', error(() => new Date(Symbol.iterator)), 'TypeError');
check('two', time(new Date(2024, n)), 1709247600000);
check('all', time(new Date(2024, n, 3, 4, 5, 6, 7)), 1709435106007);
check('more', time(new Date(2024, n, 3, 4, 5, 6, 7, 8)), 1709435106007);
check('texts', time(new Date('2024', `${n}`, null, true, '')), 1709164800000);
check('two digits', time(new Date(n + 97, 0)), 915145200000);
check('undefined month', time(new Date(2024, undefined)), NaN);
check('UTC year', Date.UTC(2024), 1704067200000);
check('UTC undefined', Date.UTC(2024, undefined), NaN);
check('UTC nothing', Date.UTC(), NaN);
check('UTC two digits', Date.UTC(n + 97, 0), 915148800000);
check('UTC far', Date.UTC(275760, 8, 13, 0, 0, 0, n), NaN);
const order = [];
const ask = (x, k) => ({ valueOf() { order.push(k); return x; } });
check('UTC order', Date.UTC(ask(2024, 1), ask(n, 2), ask(3, 3)) + order.join(), '17094240000001,2,3');
check('order', time(new Date(ask(2024, 4), ask(n, 5), ask(3, 6))) + order.join(), '17094204000001,2,3,4,5,6');
check('call', typeof Date(n), 'string');
const now = Date.now(), at = new Date().getTime();
check('now', at >= now && at - now < 6e4, true);

// numbers and texts
const e = new Date(d.getTime() + 864e5);
check('difference', e - d, 864e5);
check('minus', d - n, 1709251506005);
check('unary', +d, 1709251506007);
check('negative', -d, -1709251506007);
check('times', new Date(n) * 3, 6);
check('bits', new Date(n) | 5, 7);
check('Number', Number(d), 1709251506007);
check('Math.max', Math.max(d, e, n), 1709337906007);
check('Math.floor', Math.floor(new Date(n)), 2);
check('isNaN', isNaN(bad) && !isNaN(d), true);
check('less', d < e && !(e < d) && d <= e && !(d > e) && e >= d, true);
check('same', d <= new Date(d) && d >= new Date(d) && d != new Date(d) && d == d, true);
check('invalid less', bad < d || bad > d || bad <= bad, false);
check('less than text', new Date(n) < '3' && !(new Date(n) < 'x'), true);
check('plus', d + n, 'Fri Mar 01 2024 01:05:06 GMT+0100 (' + String(d).split('(')[1] + '2');
check('plus text', ('' + d).slice(0, 33), 'Fri Mar 01 2024 01:05:06 GMT+0100');
check('template', `${d}`, d.toString());
check('String', String(d), d.toString());
check('invalid text', `${bad}|${bad + 1}`, 'Invalid Date|Invalid Date1');
check('equal text', d == d.toString() && d != d.getTime(), true);
check('key', Object.keys({ [new Date(NaN)]: n }).join(), 'Invalid Date');
check('join', [ bad, n ].join(), 'Invalid Date,2');
check('json', JSON.stringify([ d, bad ]), '["2024-03-01T00:05:06.007Z",null]');
check('iso', d.toISOString(), '2024-03-01T00:05:06.007Z');
check('utc text', d.toUTCString(), 'Fri, 01 Mar 2024 00:05:06 GMT');
check('invalid iso', error(() => bad.toISOString()), 'RangeError');
let kept;
try { kept = 'before'; bad.toISOString(); kept = 'after'; } catch (e) { kept += ' ' + (e instanceof RangeError); }
check('caught', kept, 'before true');
let count = new Date(n);
count++;
check('increment', count, 3);

// with something else in the same place
const list = [ d, null, undefined, n, '7', true, { valueOf: () => 11 }, bad ];
check('numbers', list.map(x => x - 1).join(), '1709251506006,-1,NaN,1,6,0,10,NaN');
check('less than d', list.map(x => x < d).join(), 'false,true,false,true,true,true,true,false');
check('texts of all', list.map(x => `${x}`.slice(0, 7)).join(), 'Fri Mar,null,undefin,2,7,true,[object,Invalid');
const maybe = k => k % 2 ? new Date(k) : null;
for (let k = n; k < n + 4; k++) {
  const x = maybe(k);
  check('maybe ' + k, x?.getTime(), k % 2 ? k : undefined);
  check('maybe number ' + k, x - 0, k % 2 ? k : 0);
  check('maybe text ' + k, `${x}`.length > 9, k % 2 === 1);
  if (x) check('there ' + k, x.getUTCMilliseconds(), k);
  check('called on null ' + k, error(() => x.getTime()), k % 2 ? k : 'TypeError');
}
for (const x of [ {}, n, 'x', [] ]) check('wrong receiver', error(() => Date.prototype.getFullYear.call(x)), 'TypeError');
check('taken off', error(() => { const { getTime } = d; return getTime(); }), 'TypeError');
check('called', Date.prototype.getUTCDate.call(d) + Reflect.apply(Date.prototype.getUTCMonth, d, []), 3);

// setters
const s = new Date(Date.UTC(2024, 0, 31, n));
check('set month', s.setUTCMonth(1), 1709344800000);
check('month', s.getUTCMonth(), 2);
check('set date', s.setUTCDate(0), 1709172000000);
check('date', s.getUTCDate(), 29);
check('set hours', s.setUTCHours(5, undefined), NaN);
check('stays invalid', s.setUTCMinutes(1), NaN);
check('set year', s.setUTCFullYear(2023), 1672531200000);
check('set time', s.setTime(n) + s.getTime(), 4);
s.setHours({ valueOf() { s.setTime(1e12); return n; } });
check('set while setting', s.getTime(), 3600000 + 2);

// loops that expect integers
const months = list => { let sum = 0; for (let i = 0; i < list.length; i++) sum += list[i].getMonth(); return sum; };
const times = list => { let sum = 0; for (let i = 0; i < list.length; i++) sum += list[i].getTime() % 1e6; return sum; };
const perDay = list => { const c = [ 0, 0, 0, 0, 0, 0, 0 ]; for (const x of list) c[x.getUTCDay()]++; return c.join(); };
const latest = list => { let last = list[0]; for (const x of list) if (x > last) last = x; return last.getTime(); };
const days = (a, b) => Math.round((b - a) / 864e5);
const many = Array.from({ length: 50 }, (_, i) => new Date(Date.UTC(2020, i, i * n, 12, 0, 0, i)));
check('months', months(many), 272);
check('times', times(many), 19401225);
check('per day', perDay(many), '8,7,7,8,6,8,6');
check('latest', latest(many), Date.UTC(2024, 1, 98, 12, 0, 0, 49));
check('days', many.reduce((sum, x, i) => sum + days(many[0], x), 0), 39721);
many.push(bad);
check('months with an invalid one', months(many), NaN);
check('times with an invalid one', times(many), NaN);
check('per day with an invalid one', perDay(many), '8,7,7,8,6,8,6');
check('days with an invalid one', days(many[0], many[50]), NaN);
many.length = 50;
check('sorted', many.sort((a, b) => b - a)[0].getTime() - many[49], 1590 * 864e5 + 49);

if (failed) throw new Error(`${failed} failed`);
console.log('ok');
