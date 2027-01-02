// so many kinds of things in one place that alike ones are put together: a list of one flag isn't like an object without properties
const rounds = process.argv.length > 100 ? 9 : 2;
const make = (n, on) => {
  switch (n) {
    case 0: return { a: n };
    case 1: return { b: n };
    case 2: return { c: n };
    case 3: return { d: n };
    case 4: return { e: n };
    case 5: return { f: n };
    case 6: return { g: n };
    case 7: return { h: n };
    case 8: return { i: n };
    case 9: return { j: n };
    case 10: return { k: n };
    case 11: return { l: n };
    case 12: return { m: n };
    case 13: return { n };
    case 14: return { o: n };
    case 15: return { p: n };
    case 16: return { q: n };
    case 17: return { r: n };
    case 18: return { s: n };
    case 19: return { t: n };
    case 20: return { u: n };
    case 21: return { v: n };
    case 22: return [ on ];
    case 23: return {};
    case 24: return [ !on ];
    case 25: return {};
    case 26: return [ on ];
    case 27: return {};
    case 28: return [ null ];
    case 29: return {};
  }
};
const kindOf = v => Array.isArray(v) ? `[${v[0]}]` : `{${Object.keys(v)}}`;

for (let r = 0; r < rounds; r++) {
  let seen = '';
  for (let n = 0; n < 30; n++) seen += kindOf(make(n, r === 0));
  const flags = r === 0 ? '[true]{}[false]{}[true]{}[null]{}' : '[false]{}[true]{}[false]{}[null]{}';
  if (seen !== '{a}{b}{c}{d}{e}{f}{g}{h}{i}{j}{k}{l}{m}{n}{o}{p}{q}{r}{s}{t}{u}{v}' + flags) throw new Error(`round ${r}: ${seen}`);
}
