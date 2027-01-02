
// Number called with nothing gives 0, however it is called, and NaN when it is given undefined
const check = (name, got, want) => { if (String(got) !== String(want)) throw new Error(`${name}: got ${got}, want ${want}`); };
const unknown = x => process.argv.length > 90 ? null : x;

const f = unknown(Number), none = unknown([]), one = unknown([ undefined ]);
check('known', [ Number(), Number(undefined), Number.call(null), Number.apply(null, []) ], '0,NaN,0,0');
check('unknown', [ f(), f(undefined) ], '0,NaN');
check('call and apply', [ f.call(null), f.call(null, undefined), f.apply(null, none), f.apply(null, one) ], '0,NaN,0,NaN');
check('Reflect', [ Reflect.apply(f, null, none), Reflect.apply(f, null, one), Reflect.construct(f, none), Reflect.construct(f, one) ], '0,NaN,0,NaN');
check('spread', [ f(...none), f(...one), Number(...none), Number(...one) ], '0,NaN,0,NaN');
check('bound', [ f.bind(null)(), f.bind(null, undefined)(), f.bind(null)(undefined), f.bind(null, '7')() ], '0,NaN,NaN,7');
check('new', [ new f(), new f(undefined), new f(...none), new f(...one), new (f.bind(null))() ].map(x => x.valueOf()), '0,NaN,0,NaN,0');
check('callbacks', [ [ '1', 'x', 3 ].map(f), [ none, one ].map(x => f(...x)) ], '1,NaN,3,0,NaN');
class Amount extends Number { twice() { return this * 2; } }
class Given extends Number { constructor(...x) { super(...x); } }
check('extended', [ new Amount().twice(), new Amount(4).twice(), new Given().valueOf(), new Given(undefined).valueOf() ], '0,8,0,NaN');
check('others', [ unknown(String)(), unknown(String)(undefined), unknown(Boolean)(), typeof unknown(Date)() ], ',undefined,false,string');
console.log('fine');
