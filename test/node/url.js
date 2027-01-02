// URL and URLSearchParams: urls in their normal form, those that have to be changed, setters and queries
import { inspect, types } from 'node:util';
import { format } from 'node:url';

let failed = 0;
const same = (actual, expected, what) => {
  if (Object.is(actual, expected)) return;
  failed++;
  console.log(`${what}: ${String(actual).slice(0, 200)}, expected ${String(expected).slice(0, 200)}`);
};
const parts = [ 'origin', 'protocol', 'username', 'password', 'host', 'hostname', 'port', 'pathname', 'search', 'hash' ];
const show = x => {
  if (x instanceof URL) return x.href + parts.map(name => ' ' + x[name]).join('') + ' ' + [ ...x.searchParams ].map(y => y.join('=')).join();
  return Array.isArray(x) ? x.map(show).join(' | ') : typeof x === 'string' ? `'${x}'` : String(x);
};
// what f returns, or the name and code of its error
const run = f => {
  try { return show(f()); } catch (e) { return `${e.name} ${e.code}`; }
};

// the results of a group as one number, taken from Node
let hash = 0;
const add = text => {
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) % 1000000007;
  hash = (hash * 31 + 10) % 1000000007;
};
const group = (expected, what) => {
  same(hash, expected, what);
  hash = 0;
};
const change = (url, name, value) => {
  const u = new URL(url);
  u[name] = value;
  return u;
};

const hosts = [ 'example.com', 'localhost', 'a', 'EXAMPLE.com', '127.0.0.1', '10.0.255.254', '1.2.3', '1.2.3.4.5', '0x7f.1', '256.1.1.1', '01.2.3.4', '1.2.3.00', '1.2.3.4.', '0.0.0.0', '1..2.3', '09.1.1.1',
  '1.2.3.4a', 'a1.2.3.4', 'a.1', 'a.1b', '1a', '1a.com', 'a.b.0x1', '4294967295', '0', 'xn--a', 'xn--nxasmq6b', 'a.xn--b', 'xn-a.b', 'xn-', 'axn--b.c', 'a-b.c-d', '-a', 'a-', 'a_b.c', 'a..b', '.a', 'a.', 'a.1.', '',
  '[::1]', '[1:2::3]:', 'é.com', '中.cn', 'a%41', 'a b', 'a!b', 'a$b', 'a+b', 'a,b', 'a~b', 'a*b', 'a|b', 'a^b', '\u00ad', 'user@a', 'u:p@a', '@a', 'x'.repeat(64) + '.y', 'x'.repeat(253), 'x'.repeat(254) ];
const ports = [ '', ':80', ':443', ':8080', ':', ':0', ':080', ':65535', ':65536', ':123456', ':8a', ':-1' ];
for (const host of hosts) for (const port of ports) for (const scheme of [ 'http://', 'https://' ]) {
  add(run(() => new URL(scheme + host + port)));
  add(run(() => new URL(scheme + host + port + '/a?b#c')));
  add(run(() => URL.canParse(scheme + host + port + '?b')));
  add(run(() => new URL('/x', scheme + host + port)));
}
group(260525754, 'hosts and ports');

const segments = [ '', 'a', 'index.html', '.', '..', '.a', '..a', '.well-known', '%2e', '%2E', '.%2e', '%2e%2e', 'a%2e', 'a.', 'a..', 'a b', 'é', '中文', '{a}', 'a|b', 'a^b', 'a`b', 'a"b', "a'b", 'a\\b', '\\', 'a;b=c', '[a]',
  '%zz', '%', 'a:b', 'C:', 'C|', 'a@b', '~u', '.-', '.A', '._', '...', '.1', '$&+,;=:@', '!*()', '<a>', '\x7f', '\t', 'a\nb', '\ud800', '-_.~', 'x'.repeat(300) ];
for (const a of segments) for (const b of [ '', '/b', '/../b', '/./', '?.', '#..' ]) {
  add(run(() => new URL('https://example.com/' + a + b)));
  add(run(() => new URL('http://h/x/' + a + b)));
  add(run(() => new URL('/' + a + b, 'http://localhost:3000/x/y?z#w')));
  add(run(() => new URL(a + b, 'http://localhost:3000/x/y?z#w')));
  add(run(() => change('http://localhost:3000/x/y?z#w', 'pathname', a + b)));
  add(run(() => change('https://localhost', 'pathname', '/' + a + b)));
}
group(112092413, 'paths');

// every char in every part, once where it's the only one and once between others
for (let c = 0; c < 0x180; c++) {
  const x = String.fromCharCode(c);
  add(run(() => [ new URL('http://a/' + x), new URL('http://a/b' + x + 'c'), new URL('http://a/?' + x), new URL('http://a/?b' + x + 'c'), new URL('http://a/#' + x), new URL('http://a?b#c' + x + 'd') ]));
  add(run(() => new URL('http://b' + x + 'c/')));
  add(run(() => new URL('http://' + x)));
  add(run(() => new URL(x + 'http://a')));
  add(run(() => new URL('http://a:1' + x)));
  for (const name of [ 'pathname', 'search', 'hash' ]) {
    add(run(() => change('https://a.b/c?d#e', name, x)));
    add(run(() => change('https://a.b', name, 'f' + x + 'g')));
  }
  add(run(() => [ ...new URLSearchParams('a' + x + 'b=c' + x + 'd') ].join('|')));
  add(run(() => new URLSearchParams({ ['a' + x]: x + 'b' })));
}
group(20696128, 'chars');

const queries = [ '', '?', '??', '&', '=', '?a', 'a=1&b=2', '?page=3&limit=20&sort=created', '&&a=&=b&', 'a=b=c', '%41=%C3%A9&%ff=%', '%', '%4', '%4g', '%g4', 'a+b=c+d', '+%20', 'é=中', '😀=\ud800', 'a=1&a=2&a=3', 'x'.repeat(300) + '=%41' + 'y'.repeat(300), 'a=%' ];
for (const q of queries) {
  const p = new URLSearchParams(q);
  add(show([ ...p ]) + p.size + p);
  const u = new URL('http://a/b#c');
  u.search = q;
  add(show(u));
  u.searchParams.append('é &', '=\ud800+');
  add(show(u));
  u.searchParams.delete('a');
  add(show(u));
  u.searchParams.sort();
  add(show(u));
}
for (let n = 0; n < 200; n++) {
  const p = new URLSearchParams(Array.from({ length: n }, (_, i) => 'k' + i + '=' + '%2'.repeat(i & 1) + i).join('&'));
  add(p.size + p.toString());
}
group(103167085, 'queries');

const cases = [
  () => new URL('http://example.com'), 'http://example.com/ http://example.com http:   example.com example.com  /   ',
  () => new URL('https://example.com/a/b.c?d=e#f'), 'https://example.com/a/b.c?d=e#f https://example.com https:   example.com example.com  /a/b.c ?d=e #f d=e',
  () => new URL('https://example.com:8080?d=e'), 'https://example.com:8080/?d=e https://example.com:8080 https:   example.com:8080 example.com 8080 / ?d=e  d=e',
  () => new URL('http://1.2.3.4:81/x'), 'http://1.2.3.4:81/x http://1.2.3.4:81 http:   1.2.3.4:81 1.2.3.4 81 /x   ',
  () => new URL('HTTP://EXAMPLE.com/%7Ea/../b'), 'http://example.com/b http://example.com http:   example.com example.com  /b   ',
  () => new URL(' http://a/ '), 'http://a/ http://a http:   a a  /   ',
  () => new URL('http:/a'), 'http://a/ http://a http:   a a  /   ',
  () => new URL('http:a'), 'http://a/ http://a http:   a a  /   ',
  () => new URL('http://'), 'TypeError ERR_INVALID_URL',
  () => new URL('nope'), 'TypeError ERR_INVALID_URL',
  () => new URL(''), 'TypeError ERR_INVALID_URL',
  () => new URL(), 'TypeError ERR_MISSING_ARGS',
  () => new URL('mailto:a@b.c'), 'mailto:a@b.c null mailto:      a@b.c   ',
  () => new URL('file:///C:/a/../b'), 'file:///C:/b null file:      /C:/b   ',
  () => new URL('ws://a:80/b'), 'ws://a/b ws://a ws:   a a  /b   ',
  () => new URL('foo://A/b?c#d'), 'foo://A/b?c#d null foo:   A A  /b ?c #d c=',
  () => new URL('blob:https://a.b/c'), 'blob:https://a.b/c https://a.b blob:      https://a.b/c   ',
  () => new URL('/a', 'nope'), 'TypeError ERR_INVALID_URL',
  () => new URL('/a', undefined), 'TypeError ERR_INVALID_URL',
  () => new URL('/a', null), 'TypeError ERR_INVALID_URL',
  () => new URL('', 'http://a/b?c#d'), 'http://a/b?c http://a http:   a a  /b ?c  c=',
  () => new URL('?x', 'http://a/b?c#d'), 'http://a/b?x http://a http:   a a  /b ?x  x=',
  () => new URL('#x', 'http://a/b?c#d'), 'http://a/b?c#x http://a http:   a a  /b ?c #x c=',
  () => new URL('x', 'http://a/b/c?d'), 'http://a/b/x http://a http:   a a  /b/x   ',
  () => new URL('/x', 'http://a/b/c?d'), 'http://a/x http://a http:   a a  /x   ',
  () => new URL('//x/y', 'https://a/b'), 'https://x/y https://x https:   x x  /y   ',
  () => new URL('/\\x/y', 'https://a/b'), 'https://x/y https://x https:   x x  /y   ',
  () => new URL('/x', 'https://a:443/b'), 'https://a/x https://a https:   a a  /x   ',
  () => new URL('/x', 'http://u:p@a/b'), 'http://u:p@a/x http://a http: u p a a  /x   ',
  () => new URL('/x', 'mailto:a'), 'TypeError ERR_INVALID_URL',
  () => new URL('/x', 'file:///a/b'), 'file:///x null file:      /x   ',
  () => new URL('http://b/c', 'http://a/'), 'http://b/c http://b http:   b b  /c   ',
  () => new URL('http:c', 'http://a/b/d'), 'http://a/b/c http://a http:   a a  /b/c   ',
  () => new URL('http:/c', 'http://a/b/d'), 'http://a/c http://a http:   a a  /c   ',
  () => new URL('https:c', 'http://a/b/d'), 'https://c/ https://c https:   c c  /   ',
  () => new URL('/x', new URL('http://a:1/b')), 'http://a:1/x http://a:1 http:   a:1 a 1 /x   ',
  () => new URL({ toString: () => 'http://a/b' }, { toString: () => 'http://c' }), 'http://a/b http://a http:   a a  /b   ',
  () => new URL(Symbol('a')), 'TypeError undefined',
  () => new URL('http://a', Symbol('b')), 'TypeError undefined',
  () => URL('http://a'), 'TypeError undefined',
  () => URL.canParse('http://a'), 'true',
  () => URL.canParse('/a'), 'false',
  () => URL.canParse('/a', 'http://a'), 'true',
  () => URL.canParse('http://a:99999'), 'false',
  () => URL.canParse('http://é'), 'true',
  () => URL.canParse('http://1.2.3.256'), 'false',
  () => URL.canParse('nope', 'nope'), 'false',
  () => URL.canParse('/a', undefined), 'false',
  () => URL.canParse(undefined, 'http://a'), 'true',
  () => URL.canParse(Symbol('a')), 'TypeError undefined',
  () => URL.parse('http://a/b'), 'http://a/b http://a http:   a a  /b   ',
  () => URL.parse('b'), 'null',
  () => URL.parse('b', 'http://a'), 'http://a/b http://a http:   a a  /b   ',
  () => change('http://a/b?c#d', 'pathname', ''), 'http://a/?c#d http://a http:   a a  / ?c #d c=',
  () => change('http://a/b?c#d', 'pathname', '/'), 'http://a/?c#d http://a http:   a a  / ?c #d c=',
  () => change('http://a/b?c#d', 'pathname', 'x/y'), 'http://a/x/y?c#d http://a http:   a a  /x/y ?c #d c=',
  () => change('http://a/b?c#d', 'pathname', '//x'), 'http://a//x?c#d http://a http:   a a  //x ?c #d c=',
  () => change('http://a/b?c#d', 'pathname', '/x?y#z'), 'http://a/x%3Fy%23z?c#d http://a http:   a a  /x%3Fy%23z ?c #d c=',
  () => change('http://a/b?c#d', 'pathname', 5), 'http://a/5?c#d http://a http:   a a  /5 ?c #d c=',
  () => change('http://a/b?c#d', 'pathname', null), 'http://a/null?c#d http://a http:   a a  /null ?c #d c=',
  () => change('http://a/b?c#d', 'pathname', Symbol('x')), 'TypeError undefined',
  () => change('http://a/b?c#d', 'search', ''), 'http://a/b#d http://a http:   a a  /b  #d ',
  () => change('http://a/b?c#d', 'search', '?'), 'http://a/b?#d http://a http:   a a  /b  #d ',
  () => change('http://a/b?c#d', 'search', '??x'), 'http://a/b??x#d http://a http:   a a  /b ??x #d ?x=',
  () => change('http://a/b?c#d', 'search', 'x#y'), 'http://a/b?x%23y#d http://a http:   a a  /b ?x%23y #d x#y=',
  () => change('http://a/b?c#d', 'search', undefined), 'http://a/b?undefined#d http://a http:   a a  /b ?undefined #d undefined=',
  () => change('http://a/b?c#d', 'hash', ''), 'http://a/b?c http://a http:   a a  /b ?c  c=',
  () => change('http://a/b?c#d', 'hash', '#'), 'http://a/b?c# http://a http:   a a  /b ?c  c=',
  () => change('http://a/b?c#d', 'hash', '##x'), 'http://a/b?c##x http://a http:   a a  /b ?c ##x c=',
  () => change('http://a/b', 'hash', 'x'), 'http://a/b#x http://a http:   a a  /b  #x ',
  () => change('http://a/b', 'search', 'x'), 'http://a/b?x http://a http:   a a  /b ?x  x=',
  () => change('http://a/b?c#d', 'hash', '中'), 'http://a/b?c#%E4%B8%AD http://a http:   a a  /b ?c #%E4%B8%AD c=',
  () => change('mailto:a@b', 'pathname', '/x'), 'mailto:a@b null mailto:      a@b   ',
  () => change('mailto:a@b', 'search', 'x'), 'mailto:a@b?x null mailto:      a@b ?x  x=',
  () => change('foo://a/b', 'pathname', '/x y'), 'foo://a/x%20y null foo:   a a  /x%20y   ',
  () => change('foo://a', 'pathname', ''), 'foo://a null foo:   a a     ',
  () => change('file:///a/b', 'pathname', '/C|/x'), 'file:///C:/x null file:      /C:/x   ',
  () => change('http://a/b?c#d', 'port', '81'), 'http://a:81/b?c#d http://a:81 http:   a:81 a 81 /b ?c #d c=',
  () => change('http://a/b?c#d', 'host', 'x.y:82'), 'http://x.y:82/b?c#d http://x.y:82 http:   x.y:82 x.y 82 /b ?c #d c=',
  () => change('http://a/b?c#d', 'hostname', 'X'), 'http://x/b?c#d http://x http:   x x  /b ?c #d c=',
  () => change('http://a/b?c#d', 'protocol', 'https'), 'https://a/b?c#d https://a https:   a a  /b ?c #d c=',
  () => change('http://a/b?c#d', 'username', 'u'), 'http://u@a/b?c#d http://a http: u  a a  /b ?c #d c=',
  () => change('http://a/b?c#d', 'password', 'p'), 'http://:p@a/b?c#d http://a http:  p a a  /b ?c #d c=',
  () => change('http://a/b?c#d', 'href', 'https://x/?y=z'), 'https://x/?y=z https://x https:   x x  / ?y=z  y=z',
  () => change('http://a/b?c#d', 'href', 'nope'), 'TypeError ERR_INVALID_URL',
  () => new URLSearchParams().toString(), '\'\'',
  () => new URLSearchParams(null).toString(), '\'null=\'',
  () => new URLSearchParams(undefined).size, '0',
  () => new URLSearchParams(5).toString(), '\'5=\'',
  () => new URLSearchParams([ [ 'a', 1 ], [ 'b', null ] ]).toString(), '\'a=1&b=null\'',
  () => new URLSearchParams([ [ 'a' ] ]), 'TypeError ERR_INVALID_TUPLE',
  () => new URLSearchParams([ [ 'a', 'b', 'c' ] ]), 'TypeError ERR_INVALID_TUPLE',
  () => new URLSearchParams(new Map([ [ 'a', 'b' ], [ 'c', 'd' ] ])).toString(), '\'a=b&c=d\'',
  () => new URLSearchParams({ a: 1, b: [ 2, 3 ], 'c d': 'é' }).toString(), '\'a=1&b=2%2C3&c+d=%C3%A9\'',
  () => new URLSearchParams(new URLSearchParams('a=1&a=2&b=%20')).toString(), '\'a=1&a=2&b=+\'',
  () => new URLSearchParams('a=1&b=2&a=3').getAll('a'), '\'1\' | \'3\'',
  () => new URLSearchParams('a=1&b=2&a=3').getAll('c'), '',
  () => new URLSearchParams('a=1&b=2').get('c'), 'null',
  () => new URLSearchParams('a=1&b=2').has('b'), 'true',
  () => new URLSearchParams('a=1&b=2').has('b', '1'), 'false',
  () => new URLSearchParams('a=1&b=2').has('b', 2), 'true',
  () => [ ...new URLSearchParams('a=1&b=2').keys() ], '\'a\' | \'b\'',
  () => [ ...new URLSearchParams('a=1&b=2').values() ], '\'1\' | \'2\'',
  () => [ ...new URLSearchParams('a=1&b=2').entries() ], '\'a\' | \'1\' | \'b\' | \'2\'',
  () => Object.entries(Object.fromEntries(new URLSearchParams('a=1&b=2&a=3'))), '\'a\' | \'3\' | \'b\' | \'2\'',
  () => String(new URLSearchParams('*-._~!()\'"<>&=')), '\'*-._%7E%21%28%29%27%22%3C%3E=&=\'',
  () => new URLSearchParams([ [ 'a b', '*-._~!()\'"<>&=+' ] ]).toString(), '\'a+b=*-._%7E%21%28%29%27%22%3C%3E%26%3D%2B\'',
  () => JSON.stringify({ url: new URL('http://a?b') }), '\'{"url":"http://a/?b"}\'',
  () => format(new URL('http://u:p@a/b?c#d'), { fragment: false, auth: false }), '\'http://a/b?c\'',
  () => format(new URL('http://a/b?c#d'), { search: false }), '\'http://a/b#d\'',
  () => Object.keys(new URL('http://a')), '',
  () => Object.getOwnPropertySymbols(new URL('http://a')).length, '0',
  () => Reflect.ownKeys(new URL('http://a')).length, '0',
  () => JSON.stringify(Object.keys(URL.prototype)), '\'["toString","href","origin","protocol","username","password","host","hostname","port","pathname","search","searchParams","hash","toJSON"]\'',
  () => Object.prototype.toString.call(new URL('http://a')), '\'[object URL]\'',
  () => Object.prototype.toString.call(new URLSearchParams()), '\'[object URLSearchParams]\'',
  () => types.isProxy(new URL('http://a')), 'false',
  () => inspect(new URLSearchParams('a=1&b=c d')), '\'URLSearchParams { \'a\' => \'1\', \'b\' => \'c d\' }\'',
  () => inspect(new URL('https://u:p@a.b:81/c?d=e#f')), '\'URL {\n  href: \'https://u:p@a.b:81/c?d=e#f\',\n  origin: \'https://a.b:81\',\n  protocol: \'https:\',\n  username: \'u\',\n  password: \'p\',\n  host: \'a.b:81\',\n  hostname: \'a.b\',\n  port: \'81\',\n  pathname: \'/c\',\n  search: \'?d=e\',\n  searchParams: URLSearchParams { \'d\' => \'e\' },\n  hash: \'#f\'\n}\'',
  () => URL.canParse(), 'TypeError ERR_MISSING_ARGS',
  () => URL.parse(), 'TypeError ERR_MISSING_ARGS',
  () => new URL(undefined), 'TypeError ERR_INVALID_URL',
  () => new URL(undefined, 'http://a'), 'http://a/undefined http://a http:   a a  /undefined   ',
  () => URL.length + ' ' + URL.canParse.length + ' ' + URLSearchParams.length, '\'1 1 0\''
];
for (let i = 0; i < cases.length; i += 2) same(run(cases[i]), cases[i + 1], `case ${i / 2}`);

// both directions between a url and its searchParams
{
  const u = new URL('https://example.com/a?x=1&y=2#top');
  const p = u.searchParams;
  same(u.searchParams, p, 'the same object');
  p.set('x', 'a b');
  same(u.href, 'https://example.com/a?x=a+b&y=2#top', 'set');
  p.append('z', '&');
  same(u.search, '?x=a+b&y=2&z=%26', 'append');
  same(u.hash, '#top', 'hash after append');
  u.search = '?q=5';
  same(p.get('q') + p.get('x') + p.size, '5null1', 'list of a new search');
  u.pathname = '/other/path';
  p.append('r', '6');
  same(u.href, 'https://example.com/other/path?q=5&r=6#top', 'after a new path');
  p.delete('q');
  p.delete('r');
  same(u.href, 'https://example.com/other/path#top', 'without a query');
  same(u.search, '', 'empty search');
  u.hash = '';
  p.append('s', '');
  same(u.href, 'https://example.com/other/path?s=', 'without a hash');
  u.href = 'http://b/?t=7#u';
  same(p.get('t') + u.origin, '7http://b', 'new href');
  u.hash = 'a longer hash';
  u.pathname = '/' + 'x'.repeat(100);
  u.search = 'v';
  u.hash = 'w';
  same(u.href, 'http://b/' + 'x'.repeat(100) + '?v#w', 'all parts');
  same([ u.pathname.length, u.search, u.hash, u.host, u.origin ].join(), '101,?v,#w,b,http://b', 'their lengths');
}
// the origin is kept while path, query and hash change
{
  const u = new URL('https://example.com:81/a');
  same(u.origin, 'https://example.com:81', 'origin');
  u.pathname = '/b';
  u.search = 'c';
  u.hash = 'd';
  same(u.origin, 'https://example.com:81', 'origin after changes');
  u.port = '';
  same(u.origin, 'https://example.com', 'origin with a new port');
  u.protocol = 'http';
  same(u.origin, 'http://example.com', 'origin with a new protocol');
}
// a value whose conversion changes the url: the part goes into the url as it was before
{
  const u = new URL('http://a/b?c#d');
  u.pathname = { toString() { u.hash = 'changed'; return '/x'; } };
  same(u.href, 'http://a/x?c#d', 'path that changes the hash');
  u.search = { toString() { u.pathname = '/a/longer/path'; return 'y'; } };
  same(u.href, 'http://a/x?y#d', 'search that changes the path');
  u.hash = { toString() { u.search = ''; return 'z'; } };
  same(u.href, 'http://a/x?y#z', 'hash that changes the search');
}
// only urls have these getters and setters, others aren't converted
{
  let calls = '';
  for (const name of [ 'pathname', 'search', 'hash', 'href', 'host' ]) {
    const { get, set } = Object.getOwnPropertyDescriptor(URL.prototype, name);
    try { get.call({}); calls += 'no error'; } catch (e) { calls += e.name[0]; }
    try { set.call({}, { toString() { calls += '!'; return ''; } }); calls += 'no error'; } catch (e) { calls += e.name[0]; }
  }
  same(calls, 'TTTTTTTTTT', 'other objects');
}
// each argument is converted once, the url first
{
  let calls = '';
  const text = (name, value) => ({ toString() { calls += name; return value; } });
  new URL(text('a', '/x'), text('b', 'http://c'));
  URL.canParse(text('c', '/x'), text('d', 'http://c'));
  URL.parse(text('e', '/x'), text('f', 'http://c'));
  try { new URL(text('g', '/x'), text('h', 'c')); } catch {}
  URL.parse(text('i', '/x'));
  new URLSearchParams({ x: text('j', '') }).append(text('k', ''), text('l', ''));
  same(calls, 'abcdefghijkl', 'conversions');
}
// subclasses, frozen urls and copies
{
  class Page extends URL {
    get id() { return +this.searchParams.get('id'); }
    set id(id) { this.searchParams.set('id', id); }
  }
  const page = new Page('/show?id=5', 'http://localhost:3000');
  page.id++;
  same(page.href + page.id + (page instanceof URL), 'http://localhost:3000/show?id=66true', 'subclass');
  const frozen = Object.freeze(new URL('http://a/b'));
  frozen.hash = 'c';
  frozen.searchParams.set('d', 'e');
  same(frozen.href, 'http://a/b?d=e#c', 'frozen');
  const one = new URLSearchParams('a=1'), two = new URLSearchParams(one);
  two.set('a', 2);
  one.append('b', 3);
  same(`${one} ${two}`, 'a=1&b=3 a=2', 'copy');
}
// many at once, some long
{
  const list = [];
  for (let i = 0; i < 20000; i++) list.push(new URL('/user/' + i + '?page=' + i + (i % 1000 === 0 ? '&x=' + 'y'.repeat(5000) : ''), 'http://localhost:' + (3000 + i % 7)));
  let sum = 0;
  for (let i = 0; i < list.length; i++) sum += (list[i].pathname === '/user/' + i) + +list[i].searchParams.get('page') + +list[i].port;
  same(sum, list.length * (list.length - 1) / 2 + list.length + 60059997, 'many urls');
}

if (failed !== 0) throw new Error(`${failed} failed`);
console.log('ok');
