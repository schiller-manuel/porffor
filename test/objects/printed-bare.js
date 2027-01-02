// console.log says which objects have no prototype, whether they have a layout or not.
// the program runs itself to read what it printed. line breaks are not compared
const { execFileSync } = require('node:child_process');
const zero = process.argv.length > 90 ? 1 : 0, text = s => (s + '0'.repeat(zero)).slice(zero);

const bare = Object.create(null), inner = Object.create(null), empty = { list: [ Object.create(null) ], n: zero };
bare.a = 1 + zero;
bare.b = text('b');

function print() {
  console.log(bare); console.log('|');
  inner.x = 1.5 + zero;
  console.log({ inner, y: zero }, [ inner ]); console.log('|');
  console.log(empty); console.log('|');
  class Holder { constructor() { this.none = Object.create(null); this.x = zero; } }
  console.log(new Holder()); console.log('|');
  console.log({ __proto__: null, k: text('v') }); console.log('|');
  const parent = { up: zero }, child = Object.create(parent);
  child.own = text('c');
  console.log(child, parent); console.log('|');
  const any = JSON.parse(process.argv[9] ?? '[ 1 ]'), general = Object.create(null);
  general.z = any[0];
  any.push(general);
  console.log(any); console.log('|');
}

if (process.argv.includes('print')) print();
else {
  const said = execFileSync(process.execPath, [ process.argv[1], 'print' ], { encoding: 'utf8' }).split('|\n').map(x => x.replace(/\s+/g, ' ').trim());
  said.pop();
  const want = [
    "[Object: null prototype] { a: 1, b: 'b' }",
    "{ inner: [Object: null prototype] { x: 1.5 }, y: 0 } [ [Object: null prototype] { x: 1.5 } ]",
    '{ list: [ [Object: null prototype] {} ], n: 0 }',
    'Holder { none: [Object: null prototype] {}, x: 0 }',
    "[Object: null prototype] { k: 'v' }",
    "{ own: 'c' } { up: 0 }",
    '[ 1, [Object: null prototype] { z: 1 } ]'
  ];
  want.forEach((x, n) => { if (said[n] !== x) throw new Error(`${n}: got ${said[n]}, wanted ${x}`); });
  if (said.length !== want.length) throw new Error(said.length);
  console.log('ok');
}
