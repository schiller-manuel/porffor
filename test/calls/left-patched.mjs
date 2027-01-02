// what is left for runtime can use what the language's prototypes have without naming it. here all of that is put back at once
const at = Date.now(), said = [];
const { join } = Array.prototype, { set } = Map.prototype, { exec } = RegExp.prototype, { toISOString } = Date.prototype, { resolve } = Promise;

Array.prototype.join = function () { return 'joined'; };
said.push(String([ 1, at ]) + [ at ]);
Array.prototype.join = join;
said.push(String([ 1, at - at ]));

Map.prototype.set = function (k) { return set.call(this, k, 'mine'); };
said.push(new Map([ [ 1, at ] ]).get(1));
Map.prototype.set = set;
said.push(new Map([ [ 1, at ] ]).get(1) - at);

RegExp.prototype.exec = () => null;
said.push(/x/.test('x' + at));
RegExp.prototype.exec = exec;
said.push(/x/.test('x' + at));

Date.prototype.toISOString = function () { return this.getTime() - at; };
said.push(JSON.stringify([ new Date(at) ]), new Date(at + 1).toJSON());
Date.prototype.toISOString = toISOString;
said.push(JSON.stringify(new Date(at - at)));

Promise.resolve = function (v) { said.push('resolved'); return resolve.call(this, v); };
const all = Promise.all([ at ]);
Promise.resolve = resolve;
said.push(typeof all);

const want = 'joinedjoined|1,0|mine|0|false|true|[0]|1|"1970-01-01T00:00:00.000Z"|resolved|object';
if (said.join('|') !== want) throw new Error('got ' + said.join('|') + ', expected ' + want);
