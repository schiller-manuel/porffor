// a loop at the top level of a module that leaves its fast version between two awaits: what comes after it runs once
const any = x => JSON.parse(Math.random() > 2 ? '1' : 'null') ?? x, order = [];
const same = (what, got, want) => { if (!Object.is(got, want)) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`); };
const wait = x => new Promise(done => setTimeout(() => { order.push(x); done(x); }, 1));
const list = [ 1, 2, 3, 4, 5, 6, 7, 8 ];
let sum = 0;
for (let i = 0; i < list.length; i++) sum += list[i] * 3;
same('before', sum, 108);
sum += await wait(1);
Promise.resolve().then(() => order.push('job'));
list[5] = any('6');
for (let r = 0; r < 2; r++) for (let i = 0; i < list.length; i++) sum += list[i] * 3;
same('text as a number', sum, 325);
for (const x of list) sum += x;
same('text', sum, '340678');
same('no job yet', order.join(), '1');
for await (const x of [ wait(2), 3, 4 ]) { let n = 0; for (let i = 0; i < 9; i++) n += list[i]; same('not there', String(n), '15678undefined'); order.push(n.length + x); }
list[2] = { valueOf() { order.push('asked'); return 2 ** 53; } };
let large = 0;
for (let i = 0; i < 5; i++) large += list[i];
same('large', large, 9007199254741004);
order.push(await wait(5));
export const last = order.join();
setTimeout(() => { same('order', last, '1,job,2,16,17,18,asked,5,5'); same('once', order.join(), last); console.log(last, sum, large); }, 1);
