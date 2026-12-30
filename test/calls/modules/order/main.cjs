const ran = globalThis.ran, say = x => { ran.push(x); return x; };
say('main');
const first = require('./first.cjs');
say('first is ' + first.name);

// lists: each where it's needed
const two = require('./two.cjs'), said = say('two is ' + two.name), three = require('./three.cjs');
exports.a = require('./a.cjs').name, say('between'), exports.b = require('./b.cjs').name;
say([ require('./c.cjs').name, say('c'), require('./d.cjs').name ].join());

// maybe never
if (JSON.parse('false')) require('./never.cjs');
const never = first.name === 'other' && require('./never.cjs');
exports.a ||= require('./never.cjs').name;
const unused = () => require('./never.cjs');

// by a function, then once more here
const late = () => require('./late.cjs').name;
say('before late');
say(late() + late());
const again = require('./late.cjs');

// before the statement that names it
const early = () => require('./early.cjs');
say('early is ' + early().name);
const known = require('./early.cjs');
say(known === early());

// one that throws isn't kept
for (const x of [ 1, 2, 3 ]) try { say(x + require('./throws.cjs').name); } catch (e) { say('caught ' + e.message); }
for (const x of [ 1, 2 ]) say(x + require('./loop.cjs').name);
if (process.env.NODE_ENV === 'production') module.exports.mode = require('./production.cjs'); else module.exports.mode = require('./development.cjs');

// a cycle: inner sees what outer has by then
const outer = require('./outer.cjs');
say('outer has ' + Object.keys(outer).join());
module.exports.done = say('end');
