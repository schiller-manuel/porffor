// programs that make no big integers still ask for them, as packages do that take any value
const is = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${String(got)} instead of ${String(want)}`); };
const seen = new Map([ [ 1, 'one' ] ]), names = {};

const shown = x => {
  if (typeof x === 'bigint') return String(x) + 'n' + x.toString(16) + `${x}`;
  return typeof x;
};
const counted = x => {
  switch (typeof x) {
    case 'number': return x + 1;
    case 'bigint': {
      let n = x;
      n++;
      n = -n * x + x / n - x % n ** x;
      n = ~n & x | n ^ x << n >> x;
      if (n > x || n <= x || n === x || n == x) names[n] = x;
      return n ? seen.get(x) : seen.has(n);
    }
  }
  return null;
};
const sums = x => typeof x === 'bigint' ? Number(x) + parseInt(x) + x.valueOf().toString().length : +x;
const isBig = x => typeof x === 'bigint';
const kept = [];
const keep = x => {
  if (isBig(x)) { kept.push(x, [ x ], { x }); seen.set(x, x); return `${kept[0] + x}`; }
  return kept.length;
};
class Box {
  constructor(x) { this.x = typeof x === 'bigint' ? x : null; }
  twice() { return this.x === null ? 0 : this.x + this.x; }
}

// nothing is known of these while compiling
const values = JSON.parse('[ 1, 2.5, "a", "7", true, null, {}, [ 3 ] ]');
is(values.map(shown).join(), 'number,number,string,string,boolean,object,object,object', 'shown');
is(values.map(counted).join(), '2,3.5,,,,,,', 'counted');
is(values.map(sums).join(), '1,2.5,NaN,7,1,0,NaN,3', 'sums');
is(values.map(keep).join(), '0,0,0,0,0,0,0,0', 'kept');
is(values.map(x => new Box(x).twice()).join(), '0,0,0,0,0,0,0,0', 'fields');
is(JSON.stringify(names), '{}', 'keys');
console.log('ok');
