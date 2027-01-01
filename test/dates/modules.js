// dates that are made, read and written in different modules
import { Day, daysBetween, key, monthOf } from './modules/calendar.js';
import { label, load, record, save, setZone } from './modules/text.js';

const check = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${got}, expected ${want}`);
};
setZone('Europe/Berlin');
for (let i = 0; i < 3; i++) {
  const start = new Day(2024, 1, 28), next = start.next(), after = next.next();
  check('days', [ start, next, after ].map(key).join(), '2024-02-28,2024-02-29,2024-03-01');
  check('kind', `${after instanceof Day} ${after.constructor.name} ${after > next} ${next - start}`, 'true Day true 86400000');
  check('between', daysBetween(new Date(2024, 0, 1), new Date(2025, 0, 1)), 366);
  check('month', monthOf(after).length + monthOf(after)[30], '312024-03-31');
  check('json', save([ record('a', start), record('b', new Date(NaN)) ]), '[{"name":"a","at":"2024-02-27T23:00:00.000Z"},{"name":"b","at":null}]');
  const back = load(save(record('c', after)));
  check('loaded', `${back.at instanceof Date} ${key(back.at)} ${back.at - after}`, 'true 2024-03-01 0');
  check('label', label(back.at, 'de'), '2024-03-01 1.3.2024 00:00:00');
  setZone('America/New_York');
  check('other zone', label(back.at, 'en-US'), '2024-02-29 2/29/2024 6:00:00 PM');
  setZone('Europe/Berlin');
  check('first zone', label(back.at, 'en-GB'), '2024-03-01 01/03/2024 00:00:00');
}
console.log('ok');
