// a function that makes one from a text is still one function: every call gives the same objects
const fail = [];
const is = (name, got, want) => { if (got !== want) fail.push(`${name}: ${String(got)} instead of ${String(want)}`); };

const tag = texts => texts;
function plain() { return tag`x`; }
function probe() { try { new Function(''); } catch {} return tag`x`; }
function called() { try { Function('return 1'); } catch {} return tag`x`; }
function make(n) { return new Function('return ' + n)(); }
is('no source', plain(), plain());
is('a source', probe(), probe());
is('called', called(), called());
is('with a parameter', make(1) + make(2), 3);

if (fail.length) throw new Error(`${fail.length} failed\n${fail.join('\n')}`);
