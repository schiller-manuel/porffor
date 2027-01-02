// what the runtime puts on the global object is found by every for ... in that can get it, known or not
const hide = x => new Proxy({ x }, {}).x;
const held = {};
const put = x => { held[JSON.parse('"k"') + process.argv.length] = x; return Object.values(held)[0]; };
const same = (got, want, what) => { if (got !== want) throw new Error(`${what}: ${got} instead of ${want}`); };

const decoded = o => {
  const out = [];
  for (const k in o) {
    const v = o[k];
    if (k === 'atob') out.push(v('aGk='));
    if (k === 'mine') out.push(v.a);
  }
  return out.join();
};
globalThis.mine = { a: 7 };
same(decoded(globalThis), 'hi,7', 'known');
same(decoded(hide(globalThis)), 'hi,7', 'read from a proxy');
same(decoded(put(globalThis)), 'hi,7', 'kept under a computed name');
same(decoded(hide({ b: 1 })), '', 'another unknown object');
same(decoded(hide({ mine: { a: 3 } })), '3', 'an object with one of the names');

const held2 = new Map([ [ 1, globalThis ], [ 2, hide({ mine: { a: 4 } }) ] ]);
same([ ...held2.values() ].map(decoded).join(' '), 'hi,7 4', 'from a map');

// among more kinds of objects than are told apart
const kinds = [
  { p0: 0 }, { p1: 1 }, { p2: 2 }, { p3: 3 }, { p4: 4 }, { p5: 5 }, { p6: 6 }, { p7: 7 }, { p8: 8 }, { p9: 9 },
  { p10: 10 }, { p11: 11 }, { p12: 12 }, { p13: 13 }, { p14: 14 }, { p15: 15 }, { p16: 16 }, { p17: 17 }, { p18: 18 }, { p19: 19 },
  { p20: 20 }, { p21: 21 }, { p22: 22 }, { p23: 23 }, { p24: 24 }, { p25: 25 }, { p26: 26 }, { p27: 27 }, { p28: 28 }, { p29: 29 },
  { p30: 30 }, { p31: 31 }, { p32: 32 }, { p33: 33 }, { p34: 34 }, { p35: 35 }, { p36: 36 }, { p37: 37 }, { p38: 38 }, { p39: 39 },
  { p40: 40 }, { p41: 41 }, { p42: 42 }, { p43: 43 }, { p44: 44 }, { p45: 45 }, { p46: 46 }, { p47: 47 }, { p48: 48 }, { p49: 49 },
  { p50: 50 }, { p51: 51 }, { p52: 52 }, { p53: 53 }, { p54: 54 }, { p55: 55 }, { p56: 56 }, { p57: 57 }, { p58: 58 }, { p59: 59 },
  { p60: 60 }, { p61: 61 }, { p62: 62 }, { p63: 63 }, { p64: 64 }, { p65: 65 }, { p66: 66 }, { p67: 67 }, { p68: 68 }, { p69: 69 },
  { p70: 70 }, { p71: 71 }, { p72: 72 }, { p73: 73 }, { p74: 74 }, { p75: 75 }, { p76: 76 }, { p77: 77 }, { p78: 78 }, { p79: 79 },
  { p80: 80 }, { p81: 81 }, { p82: 82 }, { p83: 83 }, { p84: 84 }, { p85: 85 }, { p86: 86 }, { p87: 87 }, { p88: 88 }, { p89: 89 },
  { p90: 90 }, { p91: 91 }, { p92: 92 }, { p93: 93 }, { p94: 94 }, { p95: 95 }, { p96: 96 }, { p97: 97 }, { p98: 98 }, { p99: 99 },
  { p100: 100 }, { p101: 101 }, { p102: 102 }, { p103: 103 }, { p104: 104 }, { p105: 105 }, { p106: 106 }, { p107: 107 }, { p108: 108 }, { p109: 109 },
  { p110: 110 }, { p111: 111 }, { p112: 112 }, { p113: 113 }, { p114: 114 }, { p115: 115 }, { p116: 116 }, { p117: 117 }, { p118: 118 }, { p119: 119 },
];
const choose = n => n === kinds.length ? globalThis : kinds[n];
const names = o => { let r = ''; for (const k in o) if (k === 'atob' || k[0] === 'p' && k !== 'performance') r += k; return r; };
same(names(choose(JSON.parse('3'))), 'p3', 'one of many');
same(names(choose(JSON.parse('120'))), 'atob', 'the global object among them');
console.log('ok');
