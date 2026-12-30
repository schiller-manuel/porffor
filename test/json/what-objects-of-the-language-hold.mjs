// what is in dates, maps, typed arrays and wrapped values is given to the replacer too, and what they have in addition is written
const check = (name, actual, expected) => {
  if (actual !== expected) throw new Error(name + ': got ' + actual + ', expected ' + expected);
};
const marked = (k, v) => typeof v === 'number' ? 'n' + v : v, sized = (k, v) => v === null ? 'none' : typeof v === 'string' ? v.length : v;

check('dates', JSON.stringify({ a: new Date(NaN), b: new Date(5) }, sized), '{"a":"none","b":24}');
const m = new Map([ [ 1, 2 ] ]);
m.extra = { deep: [ 1 ] };
check('map', JSON.stringify({ m }), '{"m":{"extra":{"deep":[1]}}}');
check('replaced map', JSON.stringify({ m }, marked), '{"m":{"extra":{"deep":["n1"]}}}');
const s = new Set();
s.text = { toJSON(k) { return k + '!'; } };
check('set', JSON.stringify({ s }) + JSON.stringify(s), '{"s":{"text":"text!"}}{"text":"text!"}');
const t = new Uint8Array([ 1, 2 ]);
t.more = 4;
check('typed array', JSON.stringify({ t }), '{"t":{"0":1,"1":2,"more":4}}');
check('replaced typed array', JSON.stringify({ t }, marked), '{"t":{"0":"n1","1":"n2","more":"n4"}}');
check('bigints', JSON.stringify(new BigInt64Array([ 7n ]), (k, v) => typeof v === 'bigint' ? String(v) : v), '{"0":"7"}');
const e = new Error('no'), r = /x/g;
e.code = 7;
r.also = 3;
check('error and regex', JSON.stringify({ e, r }) + JSON.stringify({ e, r }, marked), '{"e":{"code":7},"r":{"also":3}}{"e":{"code":"n7"},"r":{"also":"n3"}}');
check('bytes', JSON.stringify({ b: Buffer.from('ab') }) + JSON.stringify(Buffer.from('ab'), marked), '{"b":{"type":"Buffer","data":[97,98]}}{"type":"Buffer","data":["n97","n98"]}');

const wrapped = { n: new Number(3), s: new String('t'), b: new Boolean(true) };
check('wrapped', JSON.stringify(wrapped, (k, v) => v instanceof Number ? v * 2 : v instanceof String ? v + '?' : v), '{"n":6,"s":"t?","b":true}');
const own = new Number(5);
own.valueOf = () => 6;
check('own valueOf', JSON.stringify([ own, new String('s') ]), '[6,"s"]');

const kinds = [];
check('gaps', JSON.stringify([ 1, , 3 ], (k, v) => { kinds.push(typeof v); return v === undefined ? 'gap' : v; }) + kinds, '[1,"gap",3]object,number,undefined,number');
const holders = [];
JSON.stringify({ m, t }, function (k, v) { holders.push(this instanceof Map ? 'map' : this instanceof Uint8Array ? 'bytes' : typeof this); return v; });
check('holders', holders.join(), 'object,object,map,object,object,object,bytes,bytes,bytes');
const parsed = JSON.parse('{"a":{"b":[1,{"c":"x"}]}}');
check('parsed', JSON.stringify({ parsed }, (k, v) => typeof v === 'string' ? v + '!' : marked(k, v)), '{"parsed":{"a":{"b":["n1",{"c":"x!"}]}}}');
