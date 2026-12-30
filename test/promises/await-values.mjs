// the program itself waits for what is no promise while there are jobs
const n = process.argv.length > 5 ? 2 : 1, log = [];
const later = x => { Promise.resolve().then(() => log.push(x)); };
later('one');
log.push(await (n * 5));
later('two');
log.push(await (n * 1e20));
later('three');
log.push(await `text ${n}`, await n > 0);
later('four');
log.push((await { n }).n, await undefined, await null);
log.push(await (n * 7));

const got = log.map(String).join(' '), want = 'one 5 two 100000000000000000000 three text 1 true four 1 undefined null 7';
if (got !== want) throw new Error(`${got}\ninstead of\n${want}`);
