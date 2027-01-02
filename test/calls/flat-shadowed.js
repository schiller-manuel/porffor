// a function called by a parameter with the name of a declared one
const failed = [];
const check = (got, want, what) => { if (String(got) !== String(want)) failed.push(`${what}: got ${got}, want ${want}`); };

const seen = [];
const State = {};
call(() => seen.push(typeof State.first));
State.first = 1;
call(() => seen.push(typeof State.first));
function call(run) { return run(); }
function run() {}
check(seen, 'undefined,number', 'parameter');

const Other = {};
{
  const step = () => seen.push(typeof Other.first);
  step();
}
Other.first = 1;
function step() {}
check(seen.slice(2), 'undefined', 'variable of a block');
step();

if (failed.length > 0) {
  console.log(failed.join('\n'));
  process.exit(1);
}
