// what usually only reads an object can change it when the program replaces it
const failed = [];
const same = (name, got, want) => {
  const a = String(got), b = String(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};

const A = { a: 1 }, B = { a: 1, b: { c: 2 } }, C = { a: 1 };
const { keys } = Object;
Object.keys = x => { x.a = 2; return keys(x); };
same('Object.keys()', [ Object.keys(A), A.a ], [ 'a', 2 ]);
JSON.stringify = x => { x.a = 3; return 'text'; };
same('JSON.stringify()', [ JSON.stringify(B), B.a, B.b.c ], [ 'text', 3, 2 ]);
Object.prototype.hasOwnProperty = function () { this.a = 4; return true; };
same('hasOwnProperty()', [ C.hasOwnProperty('a'), C.a, C[String('a')] ], [ true, 4, 4 ]);

if (failed.length > 0) throw new Error(failed.length + ' failed\n' + failed.join('\n'));
console.log('ok');
