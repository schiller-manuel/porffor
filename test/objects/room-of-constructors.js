// objects of constructors nobody knows while compiling start with the room those before them needed, and general ones of known ones
const said = [], all = JSON.parse('{}'), rounds = process.argv.length > 9 ? 3 : 60;
const unknown = name => all[process.argv[9] ?? name];
const check = (name, list) => {
  let keys = 0, sum = 0;
  for (const o of list) for (const k of Object.keys(o)) { keys++; sum += typeof o[k] === 'number' ? o[k] : o[k].length; }
  said.push(`${name}: ${list.length} ${keys} ${sum} ${JSON.stringify(list[0])} ${JSON.stringify(list[list.length - 1])}`);
};

function Three(x) { this.a = x; this.b = 'b' + x; this.c = x + 2; }
function Five(x) { this.a = x; this.b = 'b' + x; this.c = x + 2; this.d = 'd' + x; this.e = x + 4; }
function Nine(x) { this.a = x; this.b = 'b' + x; this.c = x + 2; this.d = 'd' + x; this.e = x + 4; this.f = 'f' + x; this.g = x + 6; this.h = 'h' + x; this.i = x + 8; }
function Many(x, n) { for (let i = 0; i < n; i++) this['k' + i] = i & 1 ? 'v' + i : x + i; }
class Parent { constructor(x) { this.a = x; this.b = 'b' + x; this.c = x + 2; } sum() { return this.a + this.c; } }
Three.prototype.size = () => 3;
Five.prototype.size = () => 5;
Nine.prototype.size = () => 9;
Many.prototype.size = () => 99;
all.three = Three; all.five = Five; all.nine = Nine; all.many = Many; all.parent = Parent;

// one constructor at a place, and several
for (const name of [ 'three', 'five', 'nine', 'parent' ]) {
  const list = [], X = unknown(name);
  for (let i = 0; i < rounds; i++) list.push(new X(i));
  check(name, list);
}
{
  const list = [], kinds = [ unknown('nine'), unknown('three'), unknown('five') ];
  let sizes = 0;
  for (let i = 0; i < rounds; i++) {
    const o = new kinds[i % 3](i);
    sizes += o.size();
    list.push(o);
  }
  check('in turn', list);
  said.push(`${sizes}`);
}

// every size, up and down, and few large ones among small ones
{
  const X = unknown('many');
  const up = [], down = [], few = [];
  for (let n = 0; n <= 80; n++) up.push(new X(n, n));
  for (let n = 80; n >= 0; n--) down.push(new X(n, n));
  for (let i = 0; i < rounds * 4; i++) few.push(new X(i, i % 10 === 9 ? 30 : i % 10 === 4 ? 12 : 2));
  check('up', up);
  check('down', down);
  check('few', few);
  let wrong = 0;
  up.forEach((o, n) => { for (let i = 0; i < n; i++) if (o['k' + i] !== (i & 1 ? 'v' + i : n + i)) wrong++; });
  said.push(`${wrong} ${up[7].size()} ${down[3].size()}`);
}

// keys given later, to all and to some
{
  const X = unknown('three'), list = [];
  for (let i = 0; i < rounds; i++) {
    const o = new X(i);
    for (let k = 0; k < (i % 4 === 3 ? 20 : 6); k++) o['later' + k] = i * k;
    if (i % 5 === 0) delete o.b;
    list.push(o);
  }
  check('later', list);
}

// other prototypes between two objects, null for one
{
  const X = function (x) { this.a = x; this.b = 'b' + x; this.c = x + 2; this.d = 'd' + x; this.e = x + 4; this.f = x; };
  all.changing = X;
  const Y = unknown('changing'), list = [], above = [];
  const prototypes = [ { at: 'first' }, null, { at: 'second' }, undefined, { at: 'first' } ];
  for (let i = 0; i < rounds; i++) {
    if (i % 3 === 0) Y.prototype = prototypes[(i / 3 | 0) % 5];
    const o = new Y(i);
    above.push(o.at ?? (Object.getPrototypeOf(o) === Object.prototype ? 'object' : 'another'));
    list.push(o);
  }
  check('prototypes', list);
  said.push(above.join(' '));
}
{
  const list = [], above = [], parents = [ null, { at: 'one' }, { at: 'two' }, null, Object.prototype ];
  for (let i = 0; i < rounds; i++) {
    const o = Object.create(parents[i % 5]);
    for (let k = 0; k < 3 + i % 5 * 3; k++) o['own' + k] = k;
    above.push(o.at ?? typeof o.toString);
    list.push(o);
  }
  check('create', list);
  said.push(above.join(' '));
}

// made for another, and with a parent nobody knows
{
  const X = unknown('nine'), Y = unknown('five'), list = [];
  let sizes = 0;
  for (let i = 0; i < rounds; i++) {
    const o = Reflect.construct(i & 1 ? X : Y, [ i ], i & 2 ? X : Y);
    sizes += o.size();
    list.push(o);
  }
  check('construct', list);
  said.push(`${sizes}`);
}
{
  const Above = unknown('parent'), list = [];
  class Below extends Above { constructor(x) { super(x); this.d = x; this.e = 'e' + x; this.f = x; this.g = x; this.h = 'h'; this.i = x; } }
  class Lower extends Below { more = 1; most = 'most'; constructor(x) { super(x); this.last = x; } }
  all.below = Below; all.lower = Lower;
  const kinds = [ unknown('below'), unknown('lower'), unknown('parent') ];
  let sum = 0;
  for (let i = 0; i < rounds; i++) {
    const o = new kinds[i % 3](i);
    sum += o.sum();
    list.push(o);
  }
  check('heirs', list);
  said.push(`${sum}`);
}

// known ones, with more and more keys, and other prototypes at the same place
{
  function Known(x, n) { for (let i = 0; i < n; i++) this['k' + i] = i & 1 ? 'v' + i : x + i; }
  const list = [], above = [], prototypes = [ Known.prototype, { at: 'first' }, null, { at: 'second' } ];
  prototypes[0].at = 'own';
  for (const most of [ 3, 9, 10, 13, 16, 17, 30, 31, 32, 40, 66, 70, 5 ]) {
    for (let i = 0; i < rounds / 4; i++) {
      Known.prototype = prototypes[list.length % 50 < 40 ? 0 : i % 4];
      const o = new Known(i, i % 5 === 4 ? 2 : most);
      above.push(o.at ?? 'none');
      list.push(o);
    }
  }
  check('known', list);
  let wrong = 0;
  for (const o of list) Object.keys(o).forEach((k, i) => { if (k !== 'k' + i || o[k] !== (i & 1 ? 'v' + i : o.k0 + i)) wrong++; });
  said.push(`${wrong} ${above.slice(36, 56).join(' ')} ${above.filter(x => x === 'own').length}`);
}

const want = [
  'three: 60 180 3830 {"a":0,"b":"b0","c":2} {"a":59,"b":"b59","c":61}',
  'five: 60 300 6010 {"a":0,"b":"b0","c":2,"d":"d0","e":4} {"a":59,"b":"b59","c":61,"d":"d59","e":63}',
  'nine: 60 540 10730 {"a":0,"b":"b0","c":2,"d":"d0","e":4,"f":"f0","g":6,"h":"h0","i":8} {"a":59,"b":"b59","c":61,"d":"d59","e":63,"f":"f59","g":65,"h":"h59","i":67}',
  'parent: 60 180 3830 {"a":0,"b":"b0","c":2} {"a":59,"b":"b59","c":61}',
  'in turn: 60 340 6815 {"a":0,"b":"b0","c":2,"d":"d0","e":4,"f":"f0","g":6,"h":"h0","i":8} {"a":59,"b":"b59","c":61,"d":"d59","e":63}',
  '340',
  'up: 81 3240 134805 {} {"k0":80,"k1":"v1","k2":82,"k3":"v3","k4":84,"k5":"v5","k6":86,"k7":"v7","k8":88,"k9":"v9","k10":90,"k11":"v11","k12":92,"k13":"v13","k14":94,"k15":"v15","k16":96,"k17":"v17","k18":98,"k19":"v19","k20":100,"k21":"v21","k22":102,"k23":"v23","k24":104,"k25":"v25","k26":106,"k27":"v27","k28":108,"k29":"v29","k30":110,"k31":"v31","k32":112,"k33":"v33","k34":114,"k35":"v35","k36":116,"k37":"v37","k38":118,"k39":"v39","k40":120,"k41":"v41","k42":122,"k43":"v43","k44":124,"k45":"v45","k46":126,"k47":"v47","k48":128,"k49":"v49","k50":130,"k51":"v51","k52":132,"k53":"v53","k54":134,"k55":"v55","k56":136,"k57":"v57","k58":138,"k59":"v59","k60":140,"k61":"v61","k62":142,"k63":"v63","k64":144,"k65":"v65","k66":146,"k67":"v67","k68":148,"k69":"v69","k70":150,"k71":"v71","k72":152,"k73":"v73","k74":154,"k75":"v75","k76":156,"k77":"v77","k78":158,"k79":"v79"}',
  'down: 81 3240 134805 {"k0":80,"k1":"v1","k2":82,"k3":"v3","k4":84,"k5":"v5","k6":86,"k7":"v7","k8":88,"k9":"v9","k10":90,"k11":"v11","k12":92,"k13":"v13","k14":94,"k15":"v15","k16":96,"k17":"v17","k18":98,"k19":"v19","k20":100,"k21":"v21","k22":102,"k23":"v23","k24":104,"k25":"v25","k26":106,"k27":"v27","k28":108,"k29":"v29","k30":110,"k31":"v31","k32":112,"k33":"v33","k34":114,"k35":"v35","k36":116,"k37":"v37","k38":118,"k39":"v39","k40":120,"k41":"v41","k42":122,"k43":"v43","k44":124,"k45":"v45","k46":126,"k47":"v47","k48":128,"k49":"v49","k50":130,"k51":"v51","k52":132,"k53":"v53","k54":134,"k55":"v55","k56":136,"k57":"v57","k58":138,"k59":"v59","k60":140,"k61":"v61","k62":142,"k63":"v63","k64":144,"k65":"v65","k66":146,"k67":"v67","k68":148,"k69":"v69","k70":150,"k71":"v71","k72":152,"k73":"v73","k74":154,"k75":"v75","k76":156,"k77":"v77","k78":158,"k79":"v79"} {}',
  'few: 240 1392 92040 {"k0":0,"k1":"v1"} {"k0":239,"k1":"v1","k2":241,"k3":"v3","k4":243,"k5":"v5","k6":245,"k7":"v7","k8":247,"k9":"v9","k10":249,"k11":"v11","k12":251,"k13":"v13","k14":253,"k15":"v15","k16":255,"k17":"v17","k18":257,"k19":"v19","k20":259,"k21":"v21","k22":261,"k23":"v23","k24":263,"k25":"v25","k26":265,"k27":"v27","k28":267,"k29":"v29"}',
  '0 99 99',
  'later: 60 738 111721 {"a":0,"c":2,"later0":0,"later1":0,"later2":0,"later3":0,"later4":0,"later5":0} {"a":59,"b":"b59","c":61,"later0":0,"later1":59,"later2":118,"later3":177,"later4":236,"later5":295,"later6":354,"later7":413,"later8":472,"later9":531,"later10":590,"later11":649,"later12":708,"later13":767,"later14":826,"later15":885,"later16":944,"later17":1003,"later18":1062,"later19":1121}',
  'prototypes: 60 360 7780 {"a":0,"b":"b0","c":2,"d":"d0","e":4,"f":0} {"a":59,"b":"b59","c":61,"d":"d59","e":63,"f":59}',
  'first first first object object object second second second object object object first first first first first first object object object second second second object object object first first first first first first object object object second second second object object object first first first first first first object object object second second second object object object first first first',
  'create: 60 540 2700 {"own0":0,"own1":1,"own2":2} {"own0":0,"own1":1,"own2":2,"own3":3,"own4":4,"own5":5,"own6":6,"own7":7,"own8":8,"own9":9,"own10":10,"own11":11,"own12":12,"own13":13,"own14":14}',
  'undefined one two undefined function undefined one two undefined function undefined one two undefined function undefined one two undefined function undefined one two undefined function undefined one two undefined function undefined one two undefined function undefined one two undefined function undefined one two undefined function undefined one two undefined function undefined one two undefined function undefined one two undefined function',
  'construct: 60 420 8400 {"a":0,"b":"b0","c":2,"d":"d0","e":4} {"a":59,"b":"b59","c":61,"d":"d59","e":63,"f":"f59","g":65,"h":"h59","i":67}',
  '420',
  'heirs: 60 480 9313 {"a":0,"b":"b0","c":2,"d":0,"e":"e0","f":0,"g":0,"h":"h","i":0} {"a":59,"b":"b59","c":61}',
  '3660',
  'known: 195 4182 61773 {"k0":0,"k1":"v1","k2":2} {"k0":14,"k1":"v1"}',
  '0 own own own own none second own first none own first none second own own own own own own own 169'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
