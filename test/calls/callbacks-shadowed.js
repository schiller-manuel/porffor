// a variable of a block with the name of an array outside of it, and arrays declared in blocks
const failed = [];
const same = (name, got, want) => {
  const a = String(got), b = String(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};

const inBlock = x => {
  const list = [ 1, 2, 3 ], seen = [];
  {
    const list = x;
    list.forEach(y => { seen.push(y); });
  }
  list.forEach(y => { seen.push(-y); });
  return seen;
};
same('set', inBlock(new Set([ 4, 5 ])), '4,5,-1,-2,-3');
same('map', inBlock(new Map([ [ 1, 2 ] ])), '2,-1,-2,-3');
same('bytes', inBlock(new Uint8Array([ 7, 8 ])), '7,8,-1,-2,-3');
same('array', inBlock([ 9 ]), '9,-1,-2,-3');

const inLoop = sets => {
  const list = [ 1 ], seen = [];
  for (const x of sets) {
    let list = x;
    if (list.size > 0) list.forEach(y => { seen.push(y); });
  }
  for (const list of sets) list.forEach(y => { seen.push(y * 10); });
  for (let list = sets[0], i = 0; i < 1; i++) list.forEach(y => { seen.push(y * 100); });
  try {
    throw sets[1];
  } catch (list) {
    list.forEach(y => { seen.push(y * 1000); });
  }
  switch (seen.length) {
    default:
      const list = sets[0];
      list.forEach(y => { seen.push(-y); });
  }
  return seen.concat(list.map(y => y / 2));
};
same('loops', inLoop([ new Set([ 1, 2 ]), new Set([ 3 ]) ]), '1,2,3,10,20,30,100,200,3000,-1,-2,0.5');

const twice = x => {
  const out = [];
  {
    const list = [ 1, 2 ];
    out.push(list.map(y => y * 2));
    {
      const list = x;
      list.forEach(y => { out.push(y); });
    }
    out.push(list.filter(y => y > 1));
  }
  {
    const list = x;
    list.forEach(y => { out.push(y); });
  }
  return out;
};
same('blocks', twice(new Set([ 'a' ])), '2,4,a,2,a');

const ownArray = () => {
  const real = Array(2).fill(1).map(y => y + 1);
  {
    const Array = n => new Set([ n ]);
    let seen;
    Array(5).forEach(y => { seen = y; });
    return [ real, seen ];
  }
};
same('Array', ownArray(), '2,2,5');

function Shadowed(x) {
  const list = [ 1, 2 ];
  let out = '';
  if (x) {
    function list2() { return x; }
    const list = list2();
    list.forEach(y => { out += y; });
  }
  return out + list.map(y => y);
}
same('functions', Shadowed(new Set([ 1, 2 ])), '121,2');

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
