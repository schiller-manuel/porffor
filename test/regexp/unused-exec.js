// exec calls whose value nothing uses build no match array, but keep every other effect
const log = [];
const re = /(\w)(\d)?/g;
re.exec('a1 b2 c3');
log.push(re.lastIndex);
re.exec('a1 b2 c3');
log.push(re.lastIndex, RegExp.$1, RegExp.$2, RegExp.lastMatch, RegExp.leftContext, RegExp.rightContext);
re.exec('   ');
log.push(re.lastIndex, RegExp.$1);
true && re.exec('zz');
log.push(re.lastIndex);
for (let i = 0; i < 2; re.exec('zzz'), i++) log.push(re.lastIndex);

const sticky = /b/y;
sticky.lastIndex = 1;
sticky.exec('ab');
log.push(sticky.lastIndex);
sticky.exec('ab');
log.push(sticky.lastIndex);

// the input is converted once, and may throw
let calls = 0;
const input = { toString() { calls++; return 'xyz'; } };
/y/.exec(input);
/q/.exec(input);
log.push(calls);
try { re.exec(Symbol()); } catch (e) { log.push(e.constructor.name); }

// anything else with an exec method
const other = { exec(x) { calls += x; return 1; } };
other.exec(5);
log.push(calls);
let missing;
try { missing.exec('a'); } catch (e) { log.push(e.constructor.name); }
const own = /a/;
own.exec = () => { calls = 100; };
own.exec('a');
log.push(calls);
class Counting extends RegExp { exec(x) { calls++; return super.exec(x); } }
const counting = new Counting('a', 'g');
counting.exec('aa');
log.push(calls, counting.lastIndex);

const got = JSON.stringify(log);
const want = '[2,5,"b","2","b2","a1 "," c3",0,"b",1,1,2,2,0,2,"TypeError",7,"TypeError",100,101,1]';
if (got !== want) throw new Error('got ' + got + ', want ' + want);
