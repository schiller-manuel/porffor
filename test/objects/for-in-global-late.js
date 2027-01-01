// only the linker knows which of its own names the library puts on the global object: the analysis and what runs while
// compiling must not take the keys they know for all there are
const late = [ 'atob', 'x' ][process.argv.length > 9 ? 1 : 0];
const o = process.argv.length > 9 ? { a: 1 } : globalThis;
const missing = [], found = [];
for (const k in o) {
  if (!(k in o)) missing.push(k);
  if (k === late) found.push(k.length);
}
const heir = { __proto__: globalThis, b: 1 };
let inherited = '';
for (const k in heir) if (k === 'b' || k === 'atob') inherited += `${k} `;
const all = `${typeof globalThis[late]}, not there: ${missing}, found: ${found}, inherited: ${inherited}`;
if (all !== 'function, not there: , found: 4, inherited: b atob ') throw new Error(all);
console.log('ok');
