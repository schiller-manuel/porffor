
// a proxy is told every symbol it is asked for. here one is made where nobody can see that it is a proxy, and it hands the symbols on
// (secret-symbols.js has symbols that only traps the compiler knows are told)
const check = (name, got, want) => { if (!Object.is(got, want)) throw new Error(`${name}: got ${String(got)}, want ${String(want)}`); };
const never = () => Math.random() > 2;
const any = x => JSON.parse(never() ? '1' : 'null') ?? x; // nobody knows what that is
const STATE = Symbol('state'), RAW = Symbol('raw');
const get = (t, k) => k === STATE ? t : k === RAW ? t.base : t.base[k];
const p = any(new Proxy({ base: { a: 1 } }, { get })), told = [];
check('before', p[STATE].base.a + p[RAW].a, 2);

const q = new (never() ? any(1) : Proxy)({ base: { a: 3 } }, { get(t, k) { told.push(k); return get(t, k); } });
check('asked', q[STATE].base.a + any(q)[RAW].a + q.a, 9);
check('told', told[0] === STATE && told[1] === RAW && told[2] === 'a', true);
check('used', p[told[0]].base.a + p[told[1]].a, 2);

const o = any({});
o[told[0]] = 5;
check('as a name', o[STATE] + { [told[1]]: 6 }[RAW], 11);
check('nobody else', any({})[STATE] === undefined && any([])[RAW] === undefined && any('text')[STATE] === undefined, true);
console.log('fine');
