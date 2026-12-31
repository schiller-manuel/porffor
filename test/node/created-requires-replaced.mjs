// names that hold a require only sometimes, and functions with effects that give one
import { createRequire } from 'node:module';
import { replaced, replace } from './modules/asked/requires.mjs';
import { require as mine } from './modules/asked/no-require.mjs';
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${actual}, not ${expected}`); };
const ask = createRequire(import.meta.url), other = x => 'other ' + x, kind = x => typeof x === 'string' ? x : typeof x.inspect;
let log = '';
const seen = () => { const x = log; log = ''; return x; };

function asks() { log += 'a'; return ask; }
check(kind(asks()('util')) + kind(asks()('util')) + seen(), 'functionfunctionaa', 'effects each time');
var effect = (() => { log += 'b'; return ask; })();
check(kind(effect('util')) + seen(), 'functionb', 'an effect once');
check(kind((log += 'c', ask)('util')) + seen(), 'functionc', 'an effect before');

var twice = ask;
const before = kind(twice('util'));
var twice = other;
check(before + kind(twice('util')), 'functionother util', 'declared twice');
var maybe = ask;
if (process.argv.length < 100) { var maybe = other; }
check(kind(maybe('util')), 'other util', 'declared again in a block');
var block = (() => { const r = other; if (process.argv.length < 100) { const r = ask; } return r; })();
check(kind(block('util')), 'other util', 'another one in a block');
var paren = ask, pattern = ask, looped = ask, given = ask;
(paren) = other;
[ pattern ] = [ other ];
for (looped of [ other ]);
({ given } = { given: other });
check([ paren, pattern, looped, given ].map(f => kind(f('util'))).join(), 'other util,other util,other util,other util', 'assigned in other ways');

function changes() { changes = () => other; return ask; }
check(kind(changes()('util')) + kind(changes()('util')), 'functionother util', 'a function that replaces itself');
var first = () => ask;
function second() { first = () => other; return ask; }
check([ () => first(), () => second(), () => first() ].map(f => kind(f()('util'))).join(), 'function,function,other util', 'a function that replaces another');
let set = ask;
const change = () => { set = other; };
const unchanged = kind(set('util'));
change();
check(unchanged + kind(set('util')), 'functionother util', 'replaced by a function');

var byDefault = ((r = other) => r)(), passed = ((r = other) => r)(ask), rest = ((...r) => r[0])(ask), self = (function f(n) { return n ? ask : f(1); })(0);
check([ byDefault, passed, rest, self ].map(f => kind(f('util'))).join(), 'other util,function,function,function', 'parameters');
let thrown;
try { thrown = (() => { if (typeof ask === 'function') throw new Error('no'); return ask; })(); } catch { thrown = other; }
check(kind(thrown('util')), 'other util', 'an error');
var shadowed = (createRequire => createRequire(1))(() => other), nothing = (r => r ?? other)(null), zero = (r => r || other)(0), last = (() => { let r = other; for (const x of [ ask ]) r = x; return r; })();
check([ shadowed, nothing, zero, last ].map(f => kind(f('util'))).join(), 'other util,other util,other util,function', 'other values');

const imported = kind(replaced('util'));
replace();
check(imported + kind(replaced('util')) + mine('util') + mine('./none.cjs'), 'functionreplaced utilmine utilmine ./none.cjs', 'imported');
check((require => require('./none.cjs'))(other) + (() => { const require = other; return require('none'); })(), 'other ./none.cjsother none', 'only named like it');
class Requires { static createRequire() { return other; } }
check(Requires.createRequire(import.meta.url)('./none.cjs'), 'other ./none.cjs', 'only made by something named like it');
