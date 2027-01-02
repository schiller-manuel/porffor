// variables named like those the builtins keep for themselves
let deleteCount = 5, newSlots = 'slots', shapeTable = [ 1 ], shapeCount = {}, underlyingStore = 'store', copyPlans = null;
let icEpoch = 'epoch', publicEpoch = -1, watched = 3, pendingRejections = { list: 1 }, printDepth = 'deep', groupLevel = [ 2 ];
var boundIdx = 'bound', countMap = 'counts', idleHook = 'hook';
const expect = (name, got, want) => {
  if (got !== want) throw new Error(`${name}: got ${String(got)}, expected ${String(want)}`);
};

const proto = { x: 1 };
const read = o => o.x;
for (let i = 0; i < 20; i++) expect('inherited', read(Object.create(proto)), 1);
delete proto.x;
expect('deleted', read(Object.create(proto)), undefined);
Object.prototype.x = 'from Object';
expect('added above', read(Object.create(proto)), 'from Object');
delete Object.prototype.x;
expect('deleted above', read(Object.create(proto)), undefined);

const f = function (a) { return this.y + a; };
f.kept = 'own property';
expect('bound', f.bind({ y: 1 })(2), 3);
expect('function property', f.kept, 'own property');
expect('copied', { ...{ a: 1, b: 2 } }.b, 2);
const count = [ 3, 1, 2 ];
count.name = 'array property';
expect('array property', count.name, 'array property');

const values = () => JSON.stringify([ deleteCount, newSlots, shapeTable, shapeCount, underlyingStore, copyPlans, icEpoch, publicEpoch, watched, pendingRejections, printDepth, groupLevel, boundIdx, countMap, idleHook ]);
const all = '[5,"slots",[1],{},"store",null,"epoch",-1,3,{"list":1},"deep",[2],"bound","counts","hook"]';
expect('values', values(), all);

Promise.reject(new Error('caught later')).catch(e => e.message).then(message => {
  expect('rejection', message, 'caught later');
  expect('values after promises', values(), all);
  deleteCount += 1;
  watched = [ watched ];
  delete { a: 1 }.a;
  expect('written', deleteCount + ' ' + watched[0], '6 3');
  console.log('ok');
});
