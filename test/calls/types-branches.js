// a var whose declaration didn't run has no value, whatever is written there
const failed = [];
const same = (name, got, want) => { if (got !== want) failed.push(`${name}: ${got} instead of ${want}`); };
const seen = x => [ typeof x, x === undefined, x == null, !x, x?.length, String(x) ].join();
const none = 'undefined,true,true,true,,undefined';
const no = Math.min(0, 1), fail = () => { throw 1; };

if (no) var object = { length: 1 };
same('object', [ typeof object, object === undefined, object == null, !object, object?.length, String(object) ].join(), none);
if (no) { var list = [ 1 ]; } else { same('list in else', typeof list, 'undefined'); }
same('list', [ typeof list, list === undefined, list == null, !list, list?.length, String(list) ].join(), none);
if (no) var number = 5;
same('number', [ typeof number, number === undefined, number == null, !number, number + 1 ].join(), 'undefined,true,true,true,NaN');
if (no) var text = 'text';
same('text', [ typeof text, text === undefined, text?.length, text + 1 ].join(), 'undefined,true,,NaN');
if (no) var fn = function () { return 1; };
same('function', [ typeof fn, !fn, fn?.() ].join(), 'undefined,true,');

try { fail(); var tried = { length: 1 }; } catch { same('in catch', typeof tried, 'undefined'); }
same('try', [ typeof tried, tried?.length ].join(), 'undefined,');
switch (no) { case 1: var chosen = new Map(); }
same('switch', [ typeof chosen, chosen?.size ].join(), 'undefined,');
out: { if (!no) break out; var after = { length: 1 }; }
same('label', [ typeof after, after?.length ].join(), 'undefined,');
no && (() => { var inner = {}; })();
for (const x of []) var looped = { length: 1 };
same('loop', [ typeof looped, looped?.length ].join(), 'undefined,');

// functions made afterwards
same('in a function', (() => [ typeof object, object?.length ].join())(), 'undefined,');
function hoisted() { return [ typeof tried, tried?.length ].join(); }
same('in a declared one', hoisted(), 'undefined,');

// where it did run
if (!no) { var there = { length: 3 }; same('inside', [ typeof there, there.length ].join(), 'object,3'); }
same('there', [ typeof there, there?.length, seen(there) ].join(), 'object,3,object,false,false,false,3,[object Object]');
var twice = [ 1 ];
if (no) var twice = 'text';
same('twice', [ typeof twice, twice.length ].join(), 'object,1');

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
