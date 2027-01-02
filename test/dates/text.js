// dates as text in the order and with the names of a locale: toLocaleString and its relatives, Intl.DateTimeFormat
let failed = 0;
const check = (name, got, want) => {
  if (got === want) return;
  if (++failed < 30) console.log(`${name}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
};
const thrown = fn => {
  try {
    fn();
  } catch (e) {
    return e.constructor.name;
  }
  return 'nothing';
};
process.env.TZ = 'Europe/Berlin';

const morning = new Date(2024, 0, 9, 7, 5, 3, 42), evening = new Date(2024, 10, 30, 17, 45, 33, 942), midnight = new Date(2024, 1, 29), noon = new Date(2024, 1, 29, 12);
const all = d => `${d.toLocaleDateString()} | ${d.toLocaleTimeString()} | ${d.toLocaleString()}`;
const allIn = (d, locale) => `${d.toLocaleDateString(locale)} | ${d.toLocaleTimeString(locale)} | ${d.toLocaleString(locale)}`;
for (let i = 0; i < 3; i++) {
  check('en-US morning', allIn(morning, 'en-US'), '1/9/2024 | 7:05:03 AM | 1/9/2024, 7:05:03 AM');
  check('en-US evening', allIn(evening, 'en-US'), '11/30/2024 | 5:45:33 PM | 11/30/2024, 5:45:33 PM');
  check('en-US midnight', allIn(midnight, 'en-US'), '2/29/2024 | 12:00:00 AM | 2/29/2024, 12:00:00 AM');
  check('en-US noon', allIn(noon, 'en-US'), '2/29/2024 | 12:00:00 PM | 2/29/2024, 12:00:00 PM');
  check('default', all(evening), allIn(evening, undefined));
  check('de', allIn(morning, 'de-DE'), '9.1.2024 | 07:05:03 | 9.1.2024, 07:05:03');
  check('en-GB', allIn(evening, 'en-GB'), '30/11/2024 | 17:45:33 | 30/11/2024, 17:45:33');
  check('sv', allIn(morning, 'sv'), '2024-01-09 | 07:05:03 | 2024-01-09 07:05:03');
  check('list of locales', allIn(morning, [ 'de', 'en' ]), '9.1.2024 | 07:05:03 | 9.1.2024, 07:05:03');
  check('locale object', allIn(morning, new Intl.Locale('de')), '9.1.2024 | 07:05:03 | 9.1.2024, 07:05:03');
  check('invalid date', allIn(new Date(NaN), 'de'), 'Invalid Date | Invalid Date | Invalid Date');
  check('wrong locale', thrown(() => morning.toLocaleDateString('x')) + thrown(() => morning.toLocaleString(5)) + thrown(() => morning.toLocaleString(null)), 'RangeErrornothingTypeError');
}

// options
const options = {
  'Jan 9, 2024': { year: 'numeric', month: 'short', day: 'numeric' },
  'Tuesday, January 9, 2024': { dateStyle: 'full' },
  'January 9, 2024': { dateStyle: 'long' },
  '1/9/24': { dateStyle: 'short' },
  '7:05 AM': { timeStyle: 'short' },
  'Tuesday, January 9, 2024 at 7:05:03 AM GMT+1': { dateStyle: 'full', timeStyle: 'long' },
  '01/09/2024, 07:05 AM': { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' },
  '01/09/2024, 07:05:03': { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false },
  'Tue': { weekday: 'short' },
  'T': { weekday: 'narrow' },
  'January 2024': { month: 'long', year: 'numeric' },
  '05:03.042': { minute: 'numeric', second: 'numeric', fractionalSecondDigits: 3 },
  '1/9/2024 AD': { era: 'short', year: 'numeric', month: 'numeric', day: 'numeric' },
  '7 in the morning': { hour: 'numeric', dayPeriod: 'long' },
  '1:05:03 AM EST': { hour: 'numeric', minute: 'numeric', second: 'numeric', timeZone: 'America/New_York', timeZoneName: 'short' },
  '1/9/2024, 11:50:03 AM': { timeZone: 'Asia/Kathmandu' },
};
for (let i = 0; i < 2; i++) {
  for (const want in options) {
    check(`options ${want}`, morning.toLocaleString('en-US', options[want]), want);
    check(`format ${want}`, new Intl.DateTimeFormat('en-US', options[want].era || !(options[want].timeZone && !options[want].hour) ? options[want] : { ...options[want], year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).format(morning), want);
  }
}

// format() gives what formatToParts() is made of, for all kinds of formatters
const formats = [
  {}, { dateStyle: 'full', timeStyle: 'full' }, { dateStyle: 'medium', timeStyle: 'medium' }, { dateStyle: 'short', timeStyle: 'short' }, { timeStyle: 'long', timeZone: 'UTC' }, { hour: 'numeric', hourCycle: 'h11' }, { hour: '2-digit', hourCycle: 'h12' }, { hour: 'numeric', minute: 'numeric', hourCycle: 'h23' },
  { hour: '2-digit', minute: '2-digit', hourCycle: 'h24' }, { year: '2-digit', month: 'narrow', day: '2-digit', weekday: 'long' }, { month: 'long' }, { second: 'numeric', fractionalSecondDigits: 1 }, { minute: '2-digit', second: '2-digit', fractionalSecondDigits: 2 }, { year: 'numeric', era: 'long' }, { hour: 'numeric', dayPeriod: 'short' },
  { timeZone: 'America/New_York', dateStyle: 'long', timeStyle: 'long' }, { timeZone: 'Asia/Kolkata', timeStyle: 'full' }, { timeZone: '+05:45', hour: 'numeric', minute: 'numeric', timeZoneName: 'longOffset' }, { calendar: 'buddhist' }, { calendar: 'iso8601' }, { calendar: 'japanese', era: 'short', year: 'numeric' }, { numberingSystem: 'arab' },
  { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Pacific/Kiritimati' },
];
const dates = [ morning, evening, midnight, noon, new Date(0), new Date(-1), new Date(1e13), new Date(-1e13), new Date(-6.1e13), new Date(-6.3e13), new Date(-1e14), new Date(8.64e15), new Date(-8.64e15), new Date(2.53e14), new Date(2.6e14) ];
for (let k = 0; k < 24; k++) dates.push(new Date(2024, k, 1 + k, k, k, k, k * 41));
for (const locale of [ 'en-US', 'en-GB', 'de', 'sv', 'en-CA' ]) {
  for (const o of formats) {
    const f = new Intl.DateTimeFormat(locale, o), format = f.format;
    for (const d of dates) {
      const parts = f.formatToParts(d).map(p => p.value).join('');
      check(`parts of ${locale} ${JSON.stringify(o)} ${d.getTime()}`, f.format(d), parts);
      check(`number for ${locale} ${JSON.stringify(o)} ${d.getTime()}`, format(d.getTime()), parts);
    }
  }
}
check('no date', new Intl.DateTimeFormat('en-US').format().split('/').length, 3);
check('invalid', thrown(() => new Intl.DateTimeFormat('en-US').format(NaN)) + thrown(() => new Intl.DateTimeFormat('en-US').format(8.64e15 + 1)) + thrown(() => new Intl.DateTimeFormat('en-US').format(1n)), 'RangeErrorRangeErrorTypeError');
check('object', new Intl.DateTimeFormat('de', { timeZone: 'UTC' }).format({ valueOf: () => 0 }), '1.1.1970');

// zones: names in any case, wrong ones, and the zone of the system changed while remembered formatters exist
const zoneOf = timeZone => new Intl.DateTimeFormat('en', { timeZone }).resolvedOptions().timeZone;
check('names', [ 'europe/berlin', 'AMERICA/NEW_YORK', 'utc', 'Asia/Calcutta', 'pacific/apia' ].map(zoneOf).join(), 'Europe/Berlin,America/New_York,UTC,Asia/Calcutta,Pacific/Apia');
check('wrong names', [ 'Foo', 'Europe', 'Berlin', '', 'Europe/Berlin ', 'Asia/Kolkata,Asia/Calcutta', 'Europe/Berlin,', '+25:00', 'Factory', 'Etc/Unknown' ].map(x => thrown(() => zoneOf(x))).join(), Array(10).fill('RangeError').join());
const kept = new Intl.DateTimeFormat('de', { dateStyle: 'short', timeStyle: 'short' });
const known = {
  'Asia/Tokyo': '9.1.2024, 15:05:03', 'America/New_York': '9.1.2024, 01:05:03', 'UTC': '9.1.2024, 06:05:03', 'Asia/Tehran': '9.1.2024, 09:35:03', 'Europe/Berlin': '9.1.2024, 07:05:03',
};
for (let i = 0; i < 2; i++) {
  for (const zone in known) {
    process.env.TZ = zone;
    check(`zone ${zone}`, morning.toLocaleString('de'), known[zone]);
    check(`zone ${zone}, name`, new Intl.DateTimeFormat('de').resolvedOptions().timeZone, zone);
    check(`zone ${zone}, formatter from before`, kept.format(morning), '09.01.24, 07:05');
  }
}

for (const zone of [ '', 'Factory' ]) {
  process.env.TZ = zone;
  check(`zone ${JSON.stringify(zone)}`, morning.toLocaleString('de') + morning.getHours(), '9.1.2024, 06:05:036');
}
process.env.TZ = 'Europe/Berlin';

// old offsets have seconds
const old = new Date(Date.UTC(1880, 0, 1, 12)), newYork = { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23', timeZoneName: 'longOffset' };
check('offset with seconds', old.toLocaleTimeString('en-US', newYork), '07:03:58 GMT-04:56:02');
check('offset with seconds, date', old.toLocaleString('de', { timeZone: 'America/New_York' }), '1.1.1880, 07:03:58');

// years count backwards before year 1, also without the name of the era
const early = [ 1, 0, -1, -27, -271000 ].map(year => new Date(new Date(Date.UTC(2000, 5, 1)).setUTCFullYear(year)));
check('early years', early.map(d => d.toLocaleDateString('en-US', { timeZone: 'UTC' })).join(), '6/1/1,6/1/1,6/1/2,6/1/28,6/1/271001');
check('early years, two digits', early.map(d => d.toLocaleDateString('en-US', { timeZone: 'UTC', year: '2-digit' })).join(), '01,01,02,28,01');
check('early years with era', early.map(d => d.toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', era: 'short' })).join(), '1 AD,1 BC,2 BC,28 BC,271001 BC');

// subclasses, changed methods, other receivers
class Day extends Date {}
check('subclass', new Day(0).toLocaleDateString('de', { timeZone: 'UTC' }), '1.1.1970');
check('not a date', thrown(() => Date.prototype.toLocaleDateString.call({})), 'TypeError');
let read = '';
const watched = new Proxy({}, { get(target, key) { read += String(key) + ' '; return undefined; } });
morning.toLocaleDateString('en', watched);
const first = read;
read = '';
morning.toLocaleDateString('en', watched);
check('options are read each time', read, first);
check('and in order', first.startsWith('localeMatcher calendar numberingSystem hour12 hourCycle timeZone weekday era year month day '), true);

if (failed) throw new Error(`${failed} checks failed`);
console.log('ok');
