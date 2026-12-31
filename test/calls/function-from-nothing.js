// new Function(''): whether a program can make functions from texts
const fail = [];
const is = (name, got, want) => { if (got !== want) fail.push(`${name}: ${String(got)} instead of ${String(want)}`); };

// asking and doing agree
const makes = () => { try { return new Function('return ' + [ 1, process.argv.length ].join(' + 0 * '))() === 1; } catch { return false; } };
const can = makes();
is('new', (() => { try { new Function(''); return true; } catch { return false; } })(), can);
is('call', (() => { try { Function(''); return true; } catch { return false; } })(), can);
is('one line', (() => { try { return new Function(''), true; } catch { return false; } })(), can);
is('two', (() => { try { return new Function(''), new Function('', ''), true; } catch { return false; } })(), can);
is('under another name', (() => { try { const F = Function; new F(''); return true; } catch { return false; } })(), can);

// what's needed is made
const empty = (() => { try { return new Function(''); } catch { return null; } })();
is('kept', typeof empty, 'function');
is('called', empty(), undefined);
is('constant', (() => { try { return new Function('a', 'return a + 1')(2); } catch { return null; } })(), 3);
new Function('');

if (fail.length) throw new Error(`${fail.length} failed\n${fail.join('\n')}`);
