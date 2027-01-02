// lists that can't be changed are not sorted, those with fixed elements neither
const said = [];
const say = (...x) => { said.push(x.join(' ')); };
const text = process.argv.length > 99 ? '[]' : '[5, 1, 4, 1, 3]';
const show = l => { let s = l.length + ':'; for (let i = 0; i < l.length; i++) s += i in l ? ' ' + String(l[i]) : ' _'; return s; };
const tried = (l, f) => { let r; try { r = show(l.sort(f)); } catch (e) { r = e.constructor.name; } return `${r} (${show(l)})`; };
const copied = (l, f) => { try { return show(l.toSorted(f)); } catch (e) { return e.constructor.name; } };
const up = (a, b) => a - b;
const ways = {
  frozen: l => Object.freeze(l),
  sealed: l => Object.seal(l),
  closed: l => Object.preventExtensions(l),
  fixed: l => Object.defineProperty(l, 2, { value: 4, writable: false }),
  length: l => Object.defineProperty(l, 'length', { writable: false }),
  'closed with gaps': l => { l.length = 7; return Object.preventExtensions(l); }
};
for (const name in ways) {
  const l = ways[name](JSON.parse(text));
  say(name, tried(l, up), copied(l, (a, b) => b - a), tried(ways[name](JSON.parse('[]')), up));
}

const want = [
  'frozen TypeError (5: 5 1 4 1 3) 5: 5 4 3 1 1 0: (0:)',
  'sealed 5: 1 1 3 4 5 (5: 1 1 3 4 5) 5: 5 4 3 1 1 0: (0:)',
  'closed 5: 1 1 3 4 5 (5: 1 1 3 4 5) 5: 5 4 3 1 1 0: (0:)',
  'fixed TypeError (5: 1 1 4 1 3) 5: 4 3 1 1 1 TypeError (3: 4 _ 4)',
  'length 5: 1 1 3 4 5 (5: 1 1 3 4 5) 5: 5 4 3 1 1 0: (0:)',
  'closed with gaps 7: 1 1 3 4 5 _ _ (7: 1 1 3 4 5 _ _) 7: 5 4 3 1 1 undefined undefined 7: _ _ _ _ _ _ _ (7: _ _ _ _ _ _ _)'
];
let wrong = 0;
for (let i = 0; i < Math.max(said.length, want.length); i++) if (said[i] !== want[i]) { wrong++; console.log(`got      ${said[i]}\nexpected ${want[i]}`); }
if (wrong) throw new Error(wrong + ' wrong');
