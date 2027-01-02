// Map.groupBy and Object.groupBy fill their groups without the push of the program
let calls = 0;
const { push } = Array.prototype;
Array.prototype.push = function (...a) { calls++; return push.apply(this, a); };
const list = [ Math.random() < 0 ? null : 1, 2, 3 ];

const by = Map.groupBy(list, x => x % 2), groups = Object.groupBy(list, x => x % 2 ? 'odd' : 'even');
const got = `${[ ...by.keys() ].join()} ${by.get(1).join()} ${by.get(0).join()} ${Object.keys(groups).join()} ${groups.odd.join()} ${groups.even.join()} ${calls}`;
if (got !== '1,0 1,3 2 odd,even 1,3 2 0') throw new Error(got);
