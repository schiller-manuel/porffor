// a function's own var hides a global of its name, also before its declaration
var i = 4, s = 'text';
i -= 4;
s += '';
const failed = [];
const same = (name, got, want) => {
  if (!Object.is(got, want)) failed.push(`${name}: ${String(got)} instead of ${String(want)}`);
};

const compound = function () { i -= 1; return i; var i; };
const update = function () { i++; return i; var i = 1; };
const updateValue = function () { return i++; var i = 1; };
const plain = function () { i = 5; return i; for (var i of []); };
const logical = function () { i ??= 6; return i; for (var i in {}); };
const read = function () { return i; var i = 3; };
const type = function () { return typeof i + (i === undefined) + (s == null); var i = 3, s = ''; };
const text = function () { return s ? s.length : 'none'; var s = 'x'; };
const pattern = function () { [ i ] = [ 7 ]; return i; { var i; } };
const nested = function () { const set = () => { i = 8; }; set(); return i; var i; };
const passed = function () { return [ 1 ].reduce((a, x) => a + ',' + i, i -= 2); var i; };
same('compound', compound(), NaN);
same('update', update(), NaN);
same('update, value', updateValue(), NaN);
same('assign', plain(), 5);
same('logical', logical(), 6);
same('read', read(), undefined);
same('type', type(), 'undefinedtruetrue');
same('type of text', text(), 'none');
same('destructured', pattern(), 7);
same('nested', nested(), 8);
same('as an argument', passed(), 'NaN,NaN');
same('globals', i + s, '0text');

// process.exit would change when functions are compiled
if (failed.length > 0) throw new Error(failed.join('\n'));
