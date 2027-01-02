// loops over things from JSON.parse run a copy that expects every property to be there, with a number where numbers are asked
// for. here some are missing, inherited, a getter's, not writable, something else, or change while the loop runs
const text = `{"things":[{"x":1,"y":2,"m":3,"name":"a","at":{"p":1,"q":2}},{"x":4,"y":5,"m":6,"name":"bc","at":{"p":3,"q":4}},{"x":7,"y":8,"m":9,"name":"d","at":{"p":5,"q":6}},{"x":2,"y":0,"m":1,"name":"","at":{"p":7,"q":8}}],
  "view":{"scale":2,"total":0,"x":1,"on":true},"other":{"scale":3,"total":1,"x":5,"on":false},"list":[3,1,4,1.5]}`;
const data = () => JSON.parse(text);
const show = (v, depth = 0) => {
  if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(Number.isInteger(v) ? v : +v.toPrecision(12));
  if (v === null || typeof v !== 'object') return typeof v === 'function' ? 'function' : String(v);
  if (depth > 4) return '…';
  if (Array.isArray(v)) { let s = ''; for (let i = 0; i < v.length; i++) s += (i ? ' ' : '') + show(v[i], depth + 1); return `[${s}]`; }
  return `{${Object.keys(v).map(k => k + ':' + show(v[k], depth + 1)).join(' ')}}`;
};
let trace = '';

const loops = {
  pull({ things }) {
    for (let i = 0; i < things.length; i++) {
      const a = things[i];
      for (let j = i + 1; j < things.length; j++) {
        const b = things[j], d = a.x - b.x, e = a.y - b.y, far = Math.sqrt(d * d + e * e);
        a.x -= d * b.m / far; a.y -= e * b.m;
        b.x += d * a.m / far; b.y += e * a.m;
      }
    }
  },
  counts({ things }) {
    for (let k = 0; k < 3; k++) for (let i = 0; i < things.length; i++) { const t = things[i]; t.m++; t.x += t.m; t.y = t.x - t.y; }
  },
  most({ things }) {
    let top = things[0], least = Infinity;
    for (let i = 1; i < things.length; i++) { const t = things[i]; if (t.x > top.x) top = t; least = Math.min(least, t.y); }
    return [ top, least ];
  },
  inner({ things }) {
    let s = 0;
    for (const t of things) { s += t.at.p * t.at.q; t.at.p = s; }
    return s;
  },
  // anything, not only numbers
  names({ things }) {
    for (let i = 1; i < things.length; i++) { const a = things[i - 1], b = things[i], was = a.name; a.name = b.name; b.name = was; b.at = a.at; }
  },
  // the same in all rounds, as long as nothing writes it
  steady({ view, other, list }) {
    let s = 0;
    for (let i = 0; i < list.length; i++) { s += view.scale * list[i]; view.total = s; if (view.on) other.total += view.x; }
    return s;
  },
  written({ view, other, list }) {
    let s = 0;
    for (let i = 0; i < list.length; i++) { s += view.scale * list[i] + view.x; other.scale = s; other.x = view.scale; }
    return s;
  },
  // what was read in the loop is asked for after it
  last({ things }) {
    let x, t, name;
    for (let i = 0; i < things.length; i++) { t = things[i]; x = t.x; name = t.name; t.m = x * 2; }
    return [ x, t.m, name ];
  },
  // the same property on both ways
  ways({ things, view }) {
    let s = 0;
    for (let i = 0; i < things.length; i++) {
      const t = things[i];
      if (t.m > 5) { t.x = -t.x; s += t.x; } else s -= t.x;
      s += t.x * view.scale;
      for (let k = 0; k < 2; k++) { t.y += t.x; s += t.y; }
    }
    return s;
  },
  // two things read and written in turns
  turns({ things, view }) {
    let s = 0;
    for (let i = 0; i < 6; i++) {
      const a = things[i % 4], b = things[(i + 1) % 4], x = a.x, y = a.y;
      b.x = y * 2 + i;
      b.y = x - a.x + 1;
      s += a.m * b.m + b.x;
      b.m = a.at;
      a.at = b.name;
      a.name = a.at === b.name ? s : b.y;
      a.m = b.x - a.x * view.scale;
      b.m = a.y;
    }
    return s;
  },
  // whoever asks for the type expects others too
  asks({ things }) {
    let s = 0, n = 0, last;
    for (let i = 0; i < things.length; i++) {
      const t = things[i];
      if (typeof t.x === 'number') { s += t.x; last = t.x; } else if (typeof t.x === 'string') n += t.x.length;
      if (typeof t.y !== 'number') n += 16; else { t.y = s; s -= t.y * t.m; }
      if (typeof t.at === 'object' && t.at) n += t.at.p;
    }
    return [ s, n, last ];
  },
  // one thing for all rounds
  sums({ things, view, other }) {
    for (const t of things) { view.total += t.x * view.scale; view.x = Math.max(view.x, t.y); other.total -= view.total; other.x = t.at; }
    for (let i = 0; i < things.length; i++) { const { x, y, m } = things[i]; view.scale = x * x + y * y - m; view.on = view.scale > view.total; }
  }
};

const keys = [ 'x', 'y', 'm', 'name', 'at' ];
const thing = f => keys.flatMap(k => [ 1, 3 ].map(n => d => f(d.things[n], k, d)));
const all = f => [ ...thing(f), ...[ 'scale', 'total', 'x', 'on' ].map(k => d => f(d.view, k, d)), d => f(d.other, 'x', d), d => f(d.things[0].at, 'q', d) ];
const put = v => all((o, k) => { o[k] = v; });
const parsed = s => all((o, k) => { o[k] = JSON.parse(s); });
const cases = {
  'a text': put('7'), 'no text': put(''), undefined: put(undefined), null: put(null), false: put(false), '-0': put(-0), 0: put(0), NaN: put(NaN), 'the least number': put(5e-324), Infinity: put(-Infinity), 'a bigint': put(3n),
  'an object': parsed('{"p":1}'), 'a list': parsed('[2]'),
  missing: all((o, k) => { delete o[k]; }),
  inherited: all((o, k) => { const v = o[k]; delete o[k]; Object.setPrototypeOf(o, JSON.parse('{"x":11,"y":12,"m":13,"name":"up","at":{"p":1,"q":1},"scale":4,"total":5,"on":1,"q":3}')); }),
  'inherited from nothing': all(o => { Object.setPrototypeOf(o, null); }),
  'a getter': all((o, k) => { Object.defineProperty(o, k, { get() { trace += 'g' + k; return 4; }, set(v) { trace += 's' + k + show(v) + ' '; }, configurable: true, enumerable: true }); }),
  'a getter that changes the rest': thing((o, k, d) => { Object.defineProperty(o, k, { get() { trace += 'c'; d.things.length = 3; d.things[0].x = 'x'; d.things[2].m = 0.5; delete d.things[2].y; return 1; }, configurable: true }); }),
  'an inherited setter': all((o, k) => { delete o[k]; Object.setPrototypeOf(o, Object.defineProperty(JSON.parse('{}'), k, { get() { return 2; }, set(v) { trace += 'S' + show(v) + ' '; }, configurable: true })); }),
  'not writable': all((o, k) => { Object.defineProperty(o, k, { writable: false }); }), 'not enumerable': all((o, k) => { Object.defineProperty(o, k, { enumerable: false }); }),
  frozen: all(o => { Object.freeze(o); }), sealed: all(o => { Object.seal(o); }), 'not extensible': all((o, k) => { delete o[k]; Object.preventExtensions(o); }),
  'keys in another order': all((o, k) => { const v = o[k]; delete o[k]; o.z = 1; o[k] = v; }), 'many keys': all((o, k) => { for (let i = 0; i < 40; i++) o['k' + i] = i; }),
  'a proxy': [ 0, 1, 3 ].map(n => d => { d.things[n] = new Proxy(d.things[n], { get(o, k) { trace += k; return o[k]; }, set(o, k, v) { trace += '=' + k; o[k] = v; return true; } }); }),
  'nothing there': [ null, undefined, 5, 'text', true ].flatMap(v => [ 0, 2, 3 ].map(n => d => { d.things[n] = v; })),
  'the same one': [ d => { d.things[1] = d.things[0]; }, d => { d.things[3] = d.things[2]; }, d => { d.other = d.view; }, d => { d.things[2].at = d.things[1].at; }, d => { d.things[1].at = d.things[1]; d.things[1].p = 1; d.things[1].q = 2; } ]
};
const run = (name, d) => { trace = ''; let r; try { r = show(loops[name](d)); } catch (e) { r = e.constructor.name; } return `${r} ${trace} ${show(d)}`; };
const short = s => { let h = 0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) + i | 0; return (h >>> 0).toString(36); };
for (const name of Object.keys(loops)) console.log(name, run(name, data()));
for (const what of Object.keys(cases)) for (const change of cases[what]) {
  const out = [];
  for (const name of Object.keys(loops)) {
    const d = data();
    change(d);
    const s = run(name, d);
    // and as before with the next one
    out.push(s.slice(0, s.indexOf(' ')).slice(0, 20) + '~' + short(s), run(name, data()) === run(name, data()));
  }
  console.log(what, out.join(' ').replaceAll(' true', ''));
}
