// matchers without places to come back to where the characters already decide

const eq = (a, b, what) => { if (a !== b) throw new Error(what + ': got ' + a + ', want ' + b); };
const show = m => m === null ? 'null' : m.index + ' ' + [ ...m ].map(x => x === undefined ? '-' : '<' + x + '>').join('');
const cut = String(Date.now()).slice(99), wide = '\u4e2d' + cut;
// as one-byte text, and behind a character that makes it two-byte
const check = (re, text, want) => {
  text += cut;
  eq(show(re.exec(text)), want, re + ' on ' + text);
  re.lastIndex = 0;
  const m = re.exec(text + wide);
  if (!re.source.includes('$')) eq(show(m), want, re + ' on wide ' + text);
};
const all = (re, text, want) => {
  eq([ ...(text + cut).matchAll(re) ].map(x => x.index + ':' + x[0]).join(' '), want, re + ' on ' + text);
};

// words from a list: the first letters choose, longer ones after shorter ones
const word = /\b(?:as|async|await|break|case|catch|const|do|double|if|in|instanceof)\b/g;
all(word, 'as asynch async if instanceof insta in do double doubles', '0:as 10:async 16:if 19:instanceof 36:in 39:do 42:double');
all(/(?:a|ab|abc|b|bc|c)(?![a-c])/g, 'abc ab bcc xbc', '0:abc 4:ab 9:c 12:bc');
check(/^(?:do|double|dot|x|y|z)(e?)$/, 'double', '0 <double><>');
check(/^(?:do|double|dot|x|y|z)(uble)$/, 'double', '0 <double><uble>');
check(/(?:\u4e2d|\u4e2e|\u4e2fa|\u4e30|a)b/, 'xab', '1 <ab>');
eq(show(/(?:\u4e2d|\u4e2e|\u4e2fa|\u4e30|a)b/.exec('\u4e2f\u4e2fab' + cut)), '1 <\u4e2fab>', 'wide letters');
check(/(?!(?:let|const|var|if|in)(?![$\w]))[a-z]+/, 'let', '1 <et>');
check(/(?:^|\s)(?!(?:let|const|var|if|in)(?![$\w]))[a-z]+/, 'let letter', '3 < letter>');

// ways that end at the same place, with something to look at after them
check(/(?:-|\b)\b(?<=a)/, '\nA-a', '4 <>');
check(/(?:-|\b)(?<=a)/, 'A-a', '3 <>');
check(/x(?:a|\ba|b)$/, 'xb', '0 <xb>');
check(/^(\w)+(?!a$)[ab]/, 'BcbaaA', '0 <Bcbaa><a>');
check(/^(abc|c|A|ca|\w)+(?!(?:a)$)[ab](a|a*|ac)\b/, 'BcbaaA', 'null');
check(/^(?:a|ab)(?:c|bcd)(d*)$/, 'abcd', '0 <abcd><>');
check(/^(?:a|ab)(c|bcd|bc)(d*)x/, 'abcdx', '0 <abcdx><bcd><>');

// a run gives nothing back when what follows can't start inside of it
check(/[a-z]+(?=\s*[=:]\s*(?:async\s*)?function\b)/, 'abc def = async function', '4 <def>');
check(/#?(?!\s)[_$a-z](?:(?!\s)[$\w])*(?=\()/, 'one two #three(', '8 <#three>');
check(/[a-z]+[a-c]/, 'xyzabcq', '0 <xyzabc>');
check(/\w+\b./, 'abc-', '0 <abc->');
check(/\w+\B./, 'abc-', '0 <abc>');
check(/(\w+)\1/, 'xababab', '1 <abab><ab>');
check(/\s*(\w*)\s*;/, 'ab cd  ;', '2 < cd  ;><cd>');

// the next try starts behind the run that didn't help
check(/[a-c]+x/, 'abcabcabx', '0 <abcabcabx>');
check(/[a-c]+x/, 'abcab abc cx', '10 <cx>');
check(/-?[a-c]+x/, 'abc-abx', '3 <-abx>');
check(/-?[a-c]+?x/, 'ab-abcab-cx', '8 <-cx>');
check(/a[a-c]*x/, 'bcabcaaby-aax', '10 <aax>');
check(/(?:a|b)[a-d]*x/, 'cdcdabcdcdx', '4 <abcdcdx>');
check(/[ab]{2,}c/, 'a ab abbc', '5 <abbc>');
check(/[ab]{2,3}c/, 'aaaaabc', '3 <aabc>');

// lazy runs go on to where the rest can start
check(/\/\*[\s\S]*?\*\//, 'a /* b * / c **/ d */', '2 </* b * / c **/>');
check(/\/\*[\s\S]*?(?:\*\/|$)/, 'a /* b * /', '2 </* b * />');
check(/"(.*?)"(?=;)/, '"a" "b";', '0 <"a" "b"><a" "b>');
check(/<(\w+?)(\d*)>/, '<h12>', '0 <<h12>><h><12>');
check(/a[^]*?(?=b)/, 'xacb', '1 <ac>');
check(/.*?$/m, 'ab\ncd', '0 <ab>');
check(/.+?\b/, 'ab cd', '0 <ab>');

// groups hold what the last way that got through found
check(/^(?:(a)|b|(c))+$/, 'abc', '0 <abc>--'.replace('--', '-<c>'));
check(/^(?:(a)|(b)|(c))*d/, 'abd', '0 <abd>-<b>-');
check(/(?:(a)|(b))(?:c|(d))/, 'ad bc', '0 <ad><a>-<d>');
check(/^(?:(\w)(\d)?-?)+$/, 'a1-b-c2', '0 <a1-b-c2><c><2>');
check(/^(?:(\w)(\d)?-?)+$/, 'a1-b-c', '0 <a1-b-c><c>-');
check(/(?:(x)|(y))*?z/, 'xyz', '0 <xyz>-<y>');
check(/(?!(a)b)(\w)/, 'abc', '1 <b>-<b>');
check(/(?=(\w+))\1:/, 'abc:', '0 <abc:><abc>');
check(/(^|[^\\])(["'])(?:\\.|(?!\2)[^\\])*\2/, 'a\\"b"c\\"\'"', '3 <b"c\\"\'"><b><">');

// repeated choices
check(/^(?:[^()\s]|\s+(?![\s)])|\([^()]*\))+(?=\s*\)\s*\{)/, 'a, (b), c ) {', '0 <a, (b), c>');
check(/(?:a|b|ab)+?c/, 'ababc', '0 <ababc>');
check(/(?:a|ab|b){2}c/, 'abbc', '0 <abbc>');
check(/(?:a|ab|b){2}c/, 'aabbc', '1 <abbc>');
check(/^(?:a?b??)*$/, 'abab', '0 <abab>');
check(/^(?:|a|b)*c/, 'abc', '0 <abc>');

console.log('ok');
