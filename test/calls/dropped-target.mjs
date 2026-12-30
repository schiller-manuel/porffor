// a function calling itself that code nobody can follow calls too
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const tokens = (() => {
  function Token(type, content) { this.type = type; this.content = content; }
  Token.text = function text(o, language) {
    if (typeof o === 'string') return o;
    if (Array.isArray(o)) {
      let s = '';
      o.forEach(function (e) { s += text(e, language); });
      return s;
    }
    const env = { type: o.type, content: text(o.content, language), tag: 'b', classes: ['token', o.type], language };
    return '<' + env.tag + ' class="' + env.classes.join(' ') + '">' + env.content + '</' + env.tag + '>';
  };
  return { Token };
})();
const held = JSON.parse('[1, 2]');
held.push(tokens);
const { Token } = held[process.argv.length > 0 ? 2 : 0];
say(Token.text([new Token('a', 'x'), 'y', new Token('c', ['z', new Token('d', 'w')])], 'js'));
say(tokens.Token.text(new Token('e', 'v'), 'js'));

const want = [
  '<b class="token a">x</b>y<b class="token c">z<b class="token d">w</b></b>',
  '<b class="token e">v</b>'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
