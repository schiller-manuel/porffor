// only what can be __proto__ finds who changes prototypes
const P = JSON.parse('{"yes":true,"key":"__proto__"}');
let failed = 0;
const check = (name, got, want) => { const g = got.map(String).join(' '); if (g !== want) { failed++; console.log(name + ': got ' + g + ', want ' + want); } };

const tag = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), Symbol.toStringTag).get;
const box = JSON.parse('{}'); box.view = new DataView(new ArrayBuffer(8)); box.bytes = new Uint8Array(4);
const view = box[Object.keys(box)[0]], bytes = box[Object.keys(box)[1]];
view.setInt32(0, 258);
check('tags', [ tag.call(bytes), tag.call(view), view.getInt32(0), view.getUint8(3) ], 'Uint8Array undefined 258 2');
const key = P.yes ? P.key : Symbol.toStringTag, { set } = Object.getOwnPropertyDescriptor(Object.prototype, key);
set.call(view, { getInt32: () => 'mine', __proto__: DataView.prototype });
set.call(bytes, { fill: () => 'own', __proto__: Uint8Array.prototype });
check('changed', [ view.getInt32(0), view.getUint8(3), bytes.fill(1), bytes[0] ], 'mine 2 own 0');
if (failed) throw new Error(failed + ' failed');
