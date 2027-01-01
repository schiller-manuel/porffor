// calls of console.log with a spread print what the list holds, objects with a layout too
class Version { constructor(major, minor) { this.major = major; this.minor = minor; this.tags = [ 'a', major ]; } next() { return new Version(this.major, this.minor + 1); } }
class Range { constructor(from, to) { this.from = from; this.to = to; } has(v) { debug('has', this, v); return v.major >= this.from.major && v.major <= this.to.major; } }
const debug = process.env.NOT_SET_HERE ? (...args) => console.error('RANGE', ...args) : () => {};
const show = (...args) => console.log('shown', ...args, args.length);
const all = (...args) => { console.log(...args); return args.length; };
const p = (first, ...rest) => { console.log(first, ...rest, ...rest); };
let n = 0;
const r = new Range(new Version(1, 2), new Version(3, 0));
for (let i = 0; i < 1000; i++) { const v = new Version(i % 6, i).next(); if (r.has(v)) n += v.minor; }
console.log(n);
show(r, new Version(7, 8), 'text', -0, null, undefined);
console.log(all(r.from), all(), all([ r.to, 5 ], { a: r.from }));
p('%s and %d', 'x', 5);
p(new Map([ [ 'k', new Version(4, 5) ] ]));
function old() { console.log(...arguments); console.info.apply(console, arguments); }
old(1, new Version(9, 9), 'z');
const list = [ new Version(0, 1), new Version(0, 2) ];
console.log(...list);
console.log(...list.map(x => x.minor), ...'ab');
