// what an async function gives can be undefined or a NaN made of it, for those that only know it's a promise
const P = JSON.parse('[ 0.5, 7, 0, 1 ]'), far = P[1] | 0, no = P[2] | 0, yes = P[3] | 0;
const list = [ +P[0], +P[0] ], miss = list[far];
const box = JSON.parse('{ "a": 1 }'), key = Object.keys(box)[0];
const holds = v => ({ v }), both = [ holds(miss), holds(miss * 2) ];
async function now(n) { return both[n].v; }
async function later(n) { await 1; return both[n].v; }

const got = [], tell = n => { Promise.resolve(box[key]).then(x => { got[n] = String(x); }); };
box[key] = now(no); tell(0);
box[key] = now(yes); tell(1);
box[key] = later(no); tell(2);
box[key] = later(yes); tell(3);
setTimeout(() => { if (got.join() !== 'undefined,NaN,undefined,NaN') throw new Error(got.join()); });
