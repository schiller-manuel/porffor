// x.constructor of values whose constructors the program never names
const kind = x => x.constructor.name;
const own = x => Object.getOwnPropertyDescriptor(Object.getPrototypeOf(x), 'constructor').value === x.constructor;
for (const [ want, x ] of [
  [ 'String', 'a' ], [ 'String', 'é€' ], [ 'Number', 1.5 ], [ 'Boolean', true ], [ 'BigInt', 5n ], [ 'Array', [ 1 ] ], [ 'Object', {} ], [ 'RegExp', /a/ ],
  [ 'Function', () => 1 ], [ 'Function', kind ], [ 'Function', 'a'.trim ], [ 'Promise', (async () => 1)() ],
  [ 'Uint8Array', new TextEncoder().encode('a') ], [ 'ArrayBuffer', new TextEncoder().encode('a').buffer ]
]) {
  if (kind(x) !== want) throw new Error(`${want}: got ${kind(x)}`);
  if (typeof x === 'object' && !own(x)) throw new Error(`${want}: another constructor on its prototype`);
}
if ((() => 1).constructor !== kind.constructor || [].constructor === {}.constructor) throw new Error('not the same');
console.log('ok');
