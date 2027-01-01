// functions of the language that a program replaces or takes away while it runs, in every way it can write that
const check = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`); };
const go = process.argv.length < 100;

if (go) parseFloat = () => 'own parseFloat';
check(parseFloat('1.5'), 'own parseFloat', 'assigned');
if (go) [ unescape ] = [ () => 'own unescape' ];
check(unescape('%41'), 'own unescape', 'from a list');
if (go) ({ a: escape } = { a: () => 'own escape' });
check(escape('ü'), 'own escape', 'from an object');
if (go) for (isNaN of [ () => 'own isNaN' ]);
check(isNaN(5), 'own isNaN', 'by a loop');
const change = () => { isFinite = () => 'own isFinite'; };
if (go) change();
check(isFinite(5), 'own isFinite', 'in a function');
if (go) eval('parseInt = () => "own parseInt"');
check(parseInt('5'), 'own parseInt', 'by eval');
if (go) globalThis.encodeURI = () => 'own encodeURI';
check(encodeURI('ü'), 'own encodeURI', 'on the global object');
if (go) Object.assign(globalThis, { decodeURI: () => 'own decodeURI' });
check(decodeURI('%C3%BC'), 'own decodeURI', 'by Object.assign');
if (go) Object.defineProperty(globalThis, 'encodeURIComponent', { value: () => 'own encodeURIComponent' });
check(encodeURIComponent('ü'), 'own encodeURIComponent', 'by Object.defineProperty');
if (go) Reflect.set(globalThis, 'decodeURIComponent', () => 'own decodeURIComponent');
check(decodeURIComponent('%C3%BC'), 'own decodeURIComponent', 'by Reflect.set');
if (go) for (const k of [ 'atob', 'btoa' ]) globalThis[k] = () => 'own ' + k;
check(atob('YQ==') + btoa('a'), 'own atobown btoa', 'with names from a list');

if (go) Math = { max: () => 'own Math' };
check(Math.max(1, 2), 'own Math', 'Math');
if (go) [ JSON ] = [ { parse: () => 'own JSON' } ];
check(JSON.parse('5'), 'own JSON', 'JSON');
if (go) [ Map ] = [ class { get size() { return 'own Map'; } } ];
check(new Map().size, 'own Map', 'Map');
if (go) for (Date of [ class { getTime() { return 'own Date'; } } ]);
check(new Date().getTime(), 'own Date', 'Date');

if (go) delete globalThis.Set;
check(typeof Set, 'undefined', 'typeof of what was deleted');
let thrown = null;
try { new Set(); } catch (e) { thrown = e; }
check(thrown instanceof ReferenceError && thrown.message, 'Set is not defined', 'what was deleted');
if (go) delete WeakMap;
check(typeof WeakMap, 'undefined', 'typeof of a name that was deleted');

// what could be replaced, but isn't
if (!go) { globalThis.console = null; Number = null; [ Symbol ] = [ null ]; delete globalThis.Promise; globalThis.performance = null; }
check(typeof console.log, 'function', 'console');
check(Number('5'), 5, 'Number');
check(typeof Symbol(), 'symbol', 'Symbol');
check(typeof Promise.resolve(), 'object', 'Promise');
check(typeof performance.now(), 'number', 'performance');
const print = console.log, lines = [];
if (go) globalThis.console = { log(x) { lines.push(x); } };
console.log('kept');
check(lines.join(), 'kept', 'own console');
check(Object.getOwnPropertyDescriptor(globalThis, 'console').enumerable, false, 'console stays as it was described');
