// local time in several zones, checked with offsets, the constructor and the zones of Intl
let failed = 0;
const check = (name, got, want) => {
  if (got === want || (got !== got && want !== want)) return;
  if (++failed < 30) console.log(`${name}: got ${String(got)}, expected ${String(want)}`);
};
const two = n => String(n).padStart(2, '0');
const DAYS = [ 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat' ];
const MONTHS = [ 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec' ];

// all local functions of a date, with its offset as the only thing to trust
const checkDate = (zone, t, intl) => {
  const d = new Date(t), offset = d.getTimezoneOffset(), u = new Date(t - offset * 60000);
  const name = zone + ' ' + d.toISOString();
  const y = d.getFullYear(), m = d.getMonth(), day = d.getDate(), h = d.getHours(), min = d.getMinutes(), s = d.getSeconds(), ms = d.getMilliseconds();
  check(`${name} fields`, `${y} ${m} ${day} ${h} ${min} ${s} ${ms} ${d.getDay()}`, `${u.getUTCFullYear()} ${u.getUTCMonth()} ${u.getUTCDate()} ${u.getUTCHours()} ${u.getUTCMinutes()} ${u.getUTCSeconds()} ${u.getUTCMilliseconds()} ${u.getUTCDay()}`);
  if (intl) check(`${name} intl`, intl.format(d), `${m + 1}/${day}/${y}, ${two(h)}:${two(min)}:${two(s)}`);

  const east = offset <= 0 ? '+' : '-', abs = Math.abs(offset);
  const dateText = `${DAYS[d.getDay()]} ${MONTHS[m]} ${two(day)} ${y}`, timeText = `${two(h)}:${two(min)}:${two(s)} GMT${east}${two(Math.floor(abs / 60))}${two(abs % 60)} (`;
  check(`${name} date text`, d.toDateString(), dateText);
  check(`${name} time text`, d.toTimeString().slice(0, timeText.length), timeText);
  check(`${name} text`, d.toString(), dateText + ' ' + d.toTimeString());
  check(`${name} parsed`, Date.parse(d.toString()), t - ms);

  // of a repeated hour the first one counts
  const made = new Date(y, m, day, h, min, s, ms), back = made.getTime();
  if (back !== t) {
    check(`${name} repeated`, back < t && t - back === (offset - made.getTimezoneOffset()) * 60000, true);
    check(`${name} repeated hours`, `${made.getDate()} ${made.getHours()} ${made.getMinutes()}`, `${day} ${h} ${min}`);
    return;
  }

  // setters do what the constructor does with the other fields
  const set = (name, call, ...fields) => {
    const e = new Date(t), r = call(e), want = new Date(...fields).getTime();
    check(`${zone} ${d.toISOString()} ${name}`, e.getTime(), want);
    check(`${zone} ${d.toISOString()} ${name}, result`, r, want);
  };
  const k = (t / 60000) % 97;
  set('setMilliseconds', e => e.setMilliseconds(k * 100), y, m, day, h, min, s, k * 100);
  set('setSeconds', e => e.setSeconds(k), y, m, day, h, min, k, ms);
  set('setSeconds 2', e => e.setSeconds(k, 7), y, m, day, h, min, k, 7);
  set('setMinutes', e => e.setMinutes(k), y, m, day, h, k, s, ms);
  set('setMinutes 3', e => e.setMinutes(k, 1, 2), y, m, day, h, k, 1, 2);
  set('setHours', e => e.setHours(k), y, m, day, k, min, s, ms);
  set('setHours 4', e => e.setHours(0, 0, 0, 0), y, m, day);
  set('setHours 2', e => e.setHours(2, 30), y, m, day, 2, 30, s, ms);
  set('setDate', e => e.setDate(day + k), y, m, day + k, h, min, s, ms);
  set('setDate back', e => e.setDate(-k), y, m, -k, h, min, s, ms);
  set('setMonth', e => e.setMonth(m + k), y, m + k, day, h, min, s, ms);
  set('setMonth 2', e => e.setMonth(k - 50, 31), y, k - 50, 31, h, min, s, ms);
  set('setFullYear', e => e.setFullYear(y - k), y - k, m, day, h, min, s, ms);
  set('setFullYear 3', e => e.setFullYear(2024, 1, 29), 2024, 1, 29, h, min, s, ms);
};

const offsets = {
  'UTC': [ 0, 0 ],
  'Europe/Berlin': [ -60, -120 ],
  'America/New_York': [ 300, 240 ],
  'America/St_Johns': [ 210, 150 ],
  'Asia/Kathmandu': [ -345, -345 ],
  'Australia/Lord_Howe': [ -660, -630 ],
  'America/Sao_Paulo': [ 180, 180 ],
  'Pacific/Chatham': [ -825, -765 ],
  'Pacific/Kiritimati': [ -840, -840 ],
};
for (const zone in offsets) {
  process.env.TZ = zone;
  check(`${zone} in January`, new Date(2024, 0, 15).getTimezoneOffset(), offsets[zone][0]);
  check(`${zone} in July`, new Date(2024, 6, 15).getTimezoneOffset(), offsets[zone][1]);
  const intl = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  // every 11 hours and a bit, then every 15 minutes around the changes
  const start = Date.UTC(2022, 11, 1), end = Date.UTC(2025, 1, 1);
  let last = new Date(start).getTimezoneOffset();
  for (let t = start; t < end; t += 40271 * 1000 + 13) {
    checkDate(zone, t, intl);
    const offset = new Date(t).getTimezoneOffset();
    if (offset !== last) for (let near = Math.floor(t / 900000) * 900000 - 57600000; near < t + 14400000; near += 900000) checkDate(zone, near, intl);
    last = offset;
  }
}

// hours that are skipped or repeated
process.env.TZ = 'Europe/Berlin';
const parts = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${two(d.getMinutes())} ${d.getTimezoneOffset()}`;
check('skipped', parts(new Date(2024, 2, 31, 2, 30)), '2024-3-31 3:30 -120');
check('before', parts(new Date(2024, 2, 31, 1, 59)), '2024-3-31 1:59 -60');
check('after', parts(new Date(2024, 2, 31, 3)), '2024-3-31 3:00 -120');
check('repeated', parts(new Date(2024, 9, 27, 2, 30)), '2024-10-27 2:30 -120');
check('the second time', parts(new Date(Date.UTC(2024, 9, 27, 1, 30))), '2024-10-27 2:30 -60');
check('text without an offset', parts(new Date('2024-03-31T02:30')), '2024-3-31 3:30 -120');
check('one day later', (() => { const d = new Date(2024, 2, 30, 12); d.setDate(d.getDate() + 1); return parts(d); })(), '2024-3-31 12:00 -120');
check('one hour later', (() => { const d = new Date(2024, 2, 31, 1, 30); d.setHours(d.getHours() + 1); return parts(d); })(), '2024-3-31 3:30 -120');
check('days between', Math.round((new Date(2024, 3, 1) - new Date(2024, 2, 1)) / 86400000), 31);
check('hours between', (new Date(2024, 3, 1) - new Date(2024, 2, 1)) / 3600000, 743);

// midnight can be missing too, and whole days
process.env.TZ = 'Africa/Cairo';
check('no midnight', parts(new Date(2024, 3, 26)), '2024-4-26 1:00 -180');
process.env.TZ = 'Pacific/Apia';
check('no December 30th', parts(new Date(2011, 11, 30, 12)), '2011-12-31 12:00 -840');
check('the day before', parts(new Date(2011, 11, 29, 12)), '2011-12-29 12:00 600');

// the zone changes while the program runs
const fixed = new Date(1.7e12);
process.env.TZ = 'Asia/Tokyo';
check('Tokyo', parts(fixed), '2023-11-15 7:13 -540');
process.env.TZ = 'America/New_York';
check('New York', parts(fixed), '2023-11-14 17:13 300');
check('New York, locale', fixed.toLocaleString('en-GB'), '14/11/2023, 17:13:20');
process.env.TZ = 'Asia/Tokyo';
check('Tokyo again', parts(fixed), '2023-11-15 7:13 -540');
check('Tokyo, locale', fixed.toLocaleString('en-GB'), '15/11/2023, 07:13:20');

// the ends of the range and dates that aren't valid
for (const zone of [ 'Pacific/Kiritimati', 'America/Los_Angeles' ]) {
  process.env.TZ = zone;
  const west = zone[0] === 'A';
  const last = new Date(8.64e15), first = new Date(-8.64e15);
  check(`${zone} last`, parts(last), west ? '275760-9-12 17:00 420' : '275760-9-13 14:00 -840');
  check(`${zone} last text`, last.toString().slice(0, 33), west ? 'Fri Sep 12 275760 17:00:00 GMT-07' : 'Sat Sep 13 275760 14:00:00 GMT+14');
  check(`${zone} last, made`, new Date(last.getFullYear(), last.getMonth(), last.getDate(), last.getHours()).getTime(), 8.64e15);
  check(`${zone} too late`, new Date(last.getFullYear(), last.getMonth(), last.getDate(), last.getHours(), 0, 0, 1).getTime(), NaN);
  check(`${zone} first year`, first.getFullYear(), -271821);
  check(`${zone} invalid`, new Date(NaN).getFullYear() + new Date(NaN).getHours(), NaN);
  check(`${zone} invalid offset`, new Date(NaN).getTimezoneOffset(), NaN);
  const d = new Date(NaN);
  check(`${zone} setFullYear`, d.setFullYear(2024), new Date(2024, 0, 1).getTime());
}

if (failed) throw new Error(`${failed} checks failed`);
console.log('ok');
