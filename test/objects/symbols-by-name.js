
// a symbol of the registry is there for whoever knows its name. here Symbol.for comes out of a value nobody knows, so nothing else in
// this program says that the symbol isn't its own secret (secret-symbols.js has the symbols that are)
const check = (name, got, want) => { if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`); };
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x; // nobody knows what that is
const STATE = Symbol.for('state'), KEPT = Symbol('state');
const p = any(new Proxy({ base: { a: 1 } }, { get: (t, k) => k === STATE ? t : k === KEPT ? 'kept' : t.base[k] }));
const is = x => !!x && !!x[STATE];

const made = (never() ? any(1) : Symbol.for)('state');
check('the same', made === STATE && made !== KEPT, true);
check('of a proxy', p[made].base.a + p[STATE].base.a, 2);
check('the other one', p[KEPT] + any({})[KEPT], 'keptundefined');

const o = any({ [made]: 5 }), l = any([]);
l[made] = 6;
check('as a name', o[STATE] + l[STATE] + { [made]: 7 }[STATE], 18);
check('who has it', [ o, l, p, {}, any({}), any([]), any('text') ].map(is).join(), 'true,true,true,false,false,false,false');
console.log('fine');
