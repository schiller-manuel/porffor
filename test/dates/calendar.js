// dates in UTC against a calendar that counts the days of each month, over the whole range
let failed = 0;
const check = (name, got, want) => {
  if (got === want || (got !== got && want !== want)) return;
  if (++failed < 20) console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};
const MAX = 8.64e15;
const DAYS = [ 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat' ];
const MONTHS = [ 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec' ];
const digits = (n, count) => String(n).padStart(count, '0');
const isLeap = y => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
const lengthOf = (y, m) => m === 1 ? isLeap(y) ? 29 : 28 : m === 3 || m === 5 || m === 8 || m === 10 ? 30 : 31;
const firstDay = y => 365 * (y - 1970) + Math.floor((y - 1969) / 4) - Math.floor((y - 1901) / 100) + Math.floor((y - 1601) / 400);
const isoYear = y => y < 0 ? '-' + digits(-y, 6) : y > 9999 ? '+' + digits(y, 6) : digits(y, 4);
const anyYear = y => y < 0 ? '-' + digits(-y, 4) : digits(y, 4);

let seed = 7;
const random = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const years = [ -271821, -100000, -99999, -10000, -9999, -400, -101, -100, -99, -5, -4, -1, 0, 1, 4, 99, 100, 101, 999, 1000, 1582, 1600, 1700, 1899, 1900, 1968, 1969, 1970, 1971, 1972, 1999, 2000, 2001, 2023, 2024, 2025, 2026, 2100, 2400, 9999, 10000, 99999, 100000, 275760 ];
for (let i = 0; i < 40; i++) years.push(random(547581) - 271821);
for (const y of years) {
  let day = firstDay(y);
  for (let m = 0; m < 12; m++) {
    for (let d = 1; d <= lengthOf(y, m); d++, day++) {
      const h = (day & 1023) % 24, min = (day & 255) % 60, s = d + m, ms = (day & 2047) % 1000;
      const t = day * 86400000 + h * 3600000 + min * 60000 + s * 1000 + ms;
      const date = new Date(t);
      if (Math.abs(t) > MAX) {
        check('out of range', date.getTime(), NaN);
        check('out of range, fields', Date.UTC(y, m, d, h, min, s, ms), NaN);
        continue;
      }
      const week = ((day + 4) % 7 + 7) % 7, clock = digits(h, 2) + ':' + digits(min, 2) + ':' + digits(s, 2);
      const iso = isoYear(y) + '-' + digits(m + 1, 2) + '-' + digits(d, 2) + 'T' + clock + '.' + digits(ms, 3) + 'Z';
      check('year', date.getUTCFullYear(), y);
      check('month', date.getUTCMonth(), m);
      check('date', date.getUTCDate(), d);
      check('week day', date.getUTCDay(), week);
      check('hours', date.getUTCHours(), h);
      check('minutes', date.getUTCMinutes(), min);
      check('seconds', date.getUTCSeconds(), s);
      check('milliseconds', date.getUTCMilliseconds(), ms);
      check('iso', date.toISOString(), iso);
      check('json', JSON.stringify(date), '"' + iso + '"');
      check('utc text', date.toUTCString(), DAYS[week] + ', ' + digits(d, 2) + ' ' + MONTHS[m] + ' ' + anyYear(y) + ' ' + clock + ' GMT');
      check('parse', Date.parse(iso), t);
      check('constructor', new Date(iso).getTime(), t);
      if (y < 0 || y > 99) {
        check('Date.UTC', Date.UTC(y, m, d, h, min, s, ms), t);
        check('Date.UTC, 12 months more', Date.UTC(y - 1, m + 12, d, h, min, s, ms), y === 100 || y === -271821 ? Date.UTC(y - 1, m + 12, d, h, min, s, ms) : t);
      }
      const set = new Date(86399999);
      set.setUTCFullYear(y, m, d);
      set.setUTCHours(h, min, s, ms);
      if (y > -271821 && y < 275760) check('setters', set.getTime(), t);
    }
  }
}

// the ends of the range
check('last', new Date(MAX).toISOString(), '+275760-09-13T00:00:00.000Z');
check('first', new Date(-MAX).toISOString(), '-271821-04-20T00:00:00.000Z');
check('after the last', new Date(MAX + 1).getTime(), NaN);
check('before the first', new Date(-MAX - 1).getTime(), NaN);
check('day and time cancel out', Date.UTC(275760, 8, 14, -24), MAX);
check('day and time cancel out below', Date.UTC(-271821, 3, 19, 24), -MAX);

// two-digit years, fractions, missing and strange arguments
check('99', Date.UTC(99, 0), Date.UTC(1999, 0));
check('99.9', Date.UTC(99.9, 0), Date.UTC(1999, 0));
check('-0.5', Date.UTC(-0.5, 0), Date.UTC(1900, 0));
check('100', new Date(Date.UTC(100, 0)).getUTCFullYear(), 100);
check('fractions', Date.UTC(2024.9, 1.9, 3.9, 4.9, 5.9, 6.9, 7.9), Date.UTC(2024, 1, 3, 4, 5, 6, 7));
check('negative fractions', Date.UTC(2024, 1, 3, -0.9, -0.9, -0.9, -0.9), Date.UTC(2024, 1, 3));
check('time with a fraction', new Date(5.9).getTime(), 5);
check('negative time with a fraction', new Date(-5.9).getTime(), -5);
check('minus zero', Object.is(new Date(-0).getTime(), 0), true);
check('only the year', Date.UTC(2024), Date.UTC(2024, 0, 1));
check('nothing', Date.UTC(), NaN);
check('undefined', Date.UTC(2024, undefined), NaN);
check('undefined at the end', Date.UTC(2024, 1, 1, 1, 1, 1, undefined), NaN);
check('null', Date.UTC(2024, null, null), Date.UTC(2023, 11, 31));
check('text', Date.UTC('2024', '3', ' 5 '), Date.UTC(2024, 3, 5));
check('more than seven', Date.UTC(2024, 1, 1, 1, 1, 1, 1, NaN), Date.UTC(2024, 1, 1, 1, 1, 1, 1));
for (const x of [ NaN, Infinity, -Infinity, 1e300, 1e21, 'x', undefined, {} ]) {
  for (let k = 0; k < 7; k++) {
    const a = [ 2024, 1, 2, 3, 4, 5, 6 ];
    a[k] = x;
    check(`Date.UTC, ${String(x)} at ${k}`, Date.UTC(...a), NaN);
    check(`Date, ${String(x)} at ${k}`, new Date(...a).getTime(), NaN);
  }
}
check('lengths', `${Date.length} ${Date.UTC.length} ${Date.prototype.setHours.length} ${Date.prototype.setUTCMonth.length}`, '7 7 4 2');

// invalid dates stay invalid, but setFullYear starts at 0
for (const name of [ 'setMilliseconds', 'setSeconds', 'setMinutes', 'setHours', 'setDate', 'setMonth', 'setUTCMilliseconds', 'setUTCSeconds', 'setUTCMinutes', 'setUTCHours', 'setUTCDate', 'setUTCMonth' ]) {
  for (let n = 0; n < 5; n++) {
    const date = new Date(NaN), args = [ 1, 2, 3, 4 ].slice(0, n);
    check(`${name} of an invalid date with ${n}`, date[name](...args), NaN);
    check(`${name} of an invalid date with ${n}, value`, date.getTime(), NaN);
  }
  const date = new Date(5);
  check(`${name} without arguments`, date[name](), NaN);
  check(`${name} without arguments, value`, date.getTime(), NaN);
}
const invalid = new Date(NaN);
check('setUTCFullYear of an invalid date', invalid.setUTCFullYear(2024), Date.UTC(2024, 0, 1));
check('text of an invalid date', `${new Date(NaN)}|${new Date(NaN).toUTCString()}|${new Date(NaN).toDateString()}|${new Date(NaN).toJSON()}`, 'Invalid Date|Invalid Date|Invalid Date|null');
let message = '';
try {
  new Date(NaN).toISOString();
} catch (e) {
  message = `${e.name}: ${e.message}`;
}
check('toISOString of an invalid date', message, 'RangeError: Invalid time value');

// each argument is converted once, from the first to the last, before anything else
let log = '';
const arg = (name, value) => ({ valueOf() { log += name; return value; } });
check('Date.UTC', Date.UTC(arg('y', 2024), arg('m', 1), arg('d', 2), arg('h', 3), arg('n', 4), arg('s', 5), arg('i', 6)), Date.UTC(2024, 1, 2, 3, 4, 5, 6));
check('order', log, 'ymdhnsi');
log = '';
check('Date', new Date(arg('y', NaN), arg('m', 1), arg('d', 2), arg('h', 3), arg('n', 4), arg('s', 5), arg('i', 6)).getTime(), NaN);
check('order of Date', log, 'ymdhnsi');
log = '';
const changed = new Date(Date.UTC(2024, 1, 2, 3, 4, 5, 6));
check('setter', changed.setUTCHours({ valueOf() { changed.setTime(0); return 7; } }, arg('n', 8), arg('s', 9), arg('i', 10)), Date.UTC(2024, 1, 2, 7, 8, 9, 10));
check('written by the setter', changed.getTime(), Date.UTC(2024, 1, 2, 7, 8, 9, 10));
check('order of a setter', log, 'nsi');
log = '';
check('invalid', new Date(NaN).setUTCMinutes(arg('n', 8), arg('s', 9), arg('i', 10)), NaN);
check('order for an invalid date', log, 'nsi');
let thrown = '';
try {
  new Date(2024, 1n);
} catch (e) {
  thrown = e.constructor.name;
}
check('bigint', thrown, 'TypeError');

// text that is and isn't a date
const parses = {
  '2024': Date.UTC(2024, 0), '2024-02': Date.UTC(2024, 1), '2024-02-29': Date.UTC(2024, 1, 29), '2023-02-29': Date.UTC(2023, 2, 1), '2024-13-01': NaN, '2024-00-01': NaN, '2024-01-32': NaN,
  '2024-01-01T24:00Z': Date.UTC(2024, 0, 2), '2024-01-01T24:00:01Z': NaN, '2024-01-01T23:60Z': NaN, '2024-01-01T10:20:30.1Z': Date.UTC(2024, 0, 1, 10, 20, 30, 100), '2024-01-01T10:20:30.1239Z': Date.UTC(2024, 0, 1, 10, 20, 30, 123),
  '2024-01-01T10:20:30.99999999999999999999999999999999999Z': Date.UTC(2024, 0, 1, 10, 20, 30, 999), '2024-01-01T10:20:30.Z': NaN, '2024-01-01T10:20+01:30': Date.UTC(2024, 0, 1, 8, 50), '2024-01-01T10:20-0130': Date.UTC(2024, 0, 1, 11, 50),
  '2024-01-01t10:20:30z': Date.UTC(2024, 0, 1, 10, 20, 30), '-000001-01-01T00:00Z': -62198755200000, '+275760-09-13T00:00:00.001Z': NaN, 'Fri, 05 Jan 2024 10:20:30 GMT': Date.UTC(2024, 0, 5, 10, 20, 30),
  'Fri Jan 05 2024 10:20:30 GMT+0200 (EET)': Date.UTC(2024, 0, 5, 8, 20, 30), 'Jan 5 2024 12:20 AM UTC': Date.UTC(2024, 0, 5, 0, 20), '': NaN, 'abc': NaN, '20240101x': NaN, '2024-01-01T10:20:30Z\u0100': NaN, '2024_': NaN,
  'Jan\u202f5\u20032024 10:20 PM\u00a0UTC': Date.UTC(2024, 0, 5, 22, 20),
};
for (const text in parses) {
  check(`parse ${text}`, Date.parse(text), parses[text]);
  check(`new Date ${text}`, new Date(text).getTime(), parses[text]);
}

if (failed) throw new Error(`${failed} checks failed`);
console.log('ok');
