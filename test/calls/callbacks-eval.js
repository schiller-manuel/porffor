// code only known at run time sees the names of callbacks
const failed = [];
const same = (name, got, want) => {
  const a = String(got), b = String(want);
  if (a !== b) failed.push(`${name}: ${a} instead of ${b}`);
};
const list = [ 1, 2, 3 ];
same('eval in a callback', list.map((x, i) => eval('x * 10 + i')), '10,21,32');
same('eval around one', eval('[ 4, 5 ].map(x => x + list.length)'), '7,8');
const f = () => { const own = [ 1, 2 ]; let n = 0; own.forEach(x => { n += x; }); return eval('n + own.length'); };
same('eval after one', f(), 5);
if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
