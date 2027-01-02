// the name 'length' can come from a text with two bytes per character
const [ , L, zero, seven ] = ('日本|length|0|7' + (process.argv[5] ?? '')).split('|');
const same = (name, got, want) => { if (String(got) !== String(want)) throw new Error(`${name}: got ${got}, want ${want}`); };
const get = (o, k) => o[k], own = (o, k) => Object.hasOwn(o, k), has = (o, k) => k in o;

const any = [ [ 1, , 'a' ], { length: 5 }, 'text', x => x, new Uint8Array(3), new String('ab'), new Map() ];
any[0].extra = 1;
same('get', any.map(o => get(o, L)), '3,5,4,1,3,2,');
same('own', any.map(o => own(o, L)), 'true,true,true,true,false,true,false');
same('in', any.filter(o => typeof o !== 'string').map(o => has(o, L)), 'true,true,true,true,true,false');

const a = any[0];
a[L] = 2;
same('set', [ a.length, a[2], Object.keys(a) ], '2,,0,extra');
a[seven] = 9;
same('grown', [ a.length, Object.keys(a) ], '8,0,7,extra');
Object.defineProperty(a, L, { value: 1 });
same('defined', [ a.length, a[zero], a[7] ], '1,1,');

const e = [ 1, 2, 3 ], t = 'hello', f = any[3];
same('typed list', [ e[L], own(e, L), e[zero] ], '3,true,1');
same('text', [ t[L], t[zero] ], '5,h');
same('descriptors', [ a, any[2], any[5] ].map(o => Object.getOwnPropertyDescriptor(o, L).value), '1,4,2');
same('delete', [ Reflect.deleteProperty(e, L), e.length, delete f[L], own(f, L), f.length ], 'false,3,true,false,0');
same('reflect', [ Reflect.has(a, L), Reflect.get(a, L), Reflect.set(e, L, 1), e ], 'true,1,true,1');
