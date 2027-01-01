// nothing here wants the values of what's read, only their types. clang drops the values from what the
// functions that read give then, which has to work for all of them

const list = JSON.parse('[{"x":1},{"y":2},{"x":null},{"x":"t"},{"x":false,"y":1}]');
const isText = o => typeof o.x === 'string';

let missing = 0, texts = 0;
for (const o of list) {
  if (o.x === undefined) missing++;
  if (isText(o)) texts++;
}

let without = 0;
for (const o of list) for (const key of Object.keys(o)) if (list[0][key] === undefined) without++;

if (missing !== 1 || texts !== 1 || without !== 2) throw new Error('types of what was read: ' + missing + ', ' + texts + ', ' + without);
