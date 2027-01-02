// a failed JSON.parse must not write over what lies behind its list of messages
const run = f => { try { return JSON.stringify(f()); } catch (e) { return e.name; } };
const same = (name, got, want) => { if (got !== want) throw new Error(name + ': ' + got + ' instead of ' + want); };

for (let i = 0; i < 3; i++) {
  same('parse', run(() => JSON.parse('x')), 'SyntaxError');
  same('raw', run(() => JSON.rawJSON(undefined)), 'SyntaxError');
  same('empty object', run(() => String({})), '"[object Object]"');
  same('object', run(() => ({ a: 1, b: { c: 'd' } })), '{"a":1,"b":{"c":"d"}}');
  same('array', run(() => [ 1, 'b', [] ]), '[1,"b",[]]');
}
console.log('ok');
