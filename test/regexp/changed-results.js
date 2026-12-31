// index, input and groups of a match are properties like others: they can be written, removed, and asked for by names only known at runtime
const assert = require('node:assert');
const zero = process.argv.length > 90 ? 1 : 0, late = x => process.argv[9] ?? x, text = 'a5' + zero, same = assert.deepStrictEqual;

// each match is made in a place of its own, what one test does to it changes nothing for the others
{ const m = /(\d)(x)?/.exec(text); m.index = 7; same([ m.index, m[0] ], [ 7, '5' ]); }
{ const m = /(\d)(x)?/.exec(text); m.index = 'text'; same([ m.index, m.input ], [ 'text', 'a50' ]); }
{ const m = /(\d)(x)?/.exec(text); m.index++; m.index += 2; same(m.index, 4); }
{ const m = /(\d)(x)?/.exec(text); m.index += 'x'; same(m.index, '1x'); }
{ const m = /(\d)(x)?/.exec(text); m['index'] = 4; same([ m.index, m['input'] ], [ 4, 'a50' ]); }
{ const m = /(\d)(x)?/.exec(text); m.input = null; same([ m.input, m.index ], [ null, 1 ]); }
{ const m = /(\d)(x)?/.exec(text); m.groups = { a: 1 }; same([ m.groups.a, m.index ], [ 1, 1 ]); }
{ const m = /(\d)(x)?/.exec(text); m.groups ??= 'mine'; same(m.groups, 'mine'); }
{ const m = /(\d)(x)?/.exec(text); m.indices = 4; same([ m.indices, m.index ], [ 4, 1 ]); }
{ const m = text.match(/(\d)(x)?/); m.index = 'text'; same([ m.index, m.input ], [ 'text', 'a50' ]); }
{ const m = text.match(late('5')); m.index = 'text'; same([ m.index, m.input ], [ 'text', 'a50' ]); }
{ const m = /(?<a>\d)/.exec(text); m.groups.a = 'new'; same([ m.groups.a, m[1] ], [ 'new', '5' ]); m.groups = { b: 1 }; same([ m.groups.a, m.groups.b ], [ undefined, 1 ]); }
{ const m = /(\d)(x)?/.exec(text); Object.assign(m, { index: 7, input: 'mine' }); same([ m.index, m.input ], [ 7, 'mine' ]); }
{ const m = /(\d)(x)?/.exec(text); Object.defineProperty(m, 'index', { value: 8 }); same(m.index, 8); }
{ const m = /(\d)(x)?/.exec(text); Object.defineProperty(m, 'groups', { get: () => 'got' }); same([ m.groups, m.index ], [ 'got', 1 ]); }

{ const m = /(\d)(x)?/.exec(text); delete m.index; same([ m.index, 'index' in m, m[0] ], [ undefined, false, '5' ]); }
{ const m = /(\d)(x)?/.exec(text); delete m.input; delete m.groups; same([ m.input, 'groups' in m, Object.keys(m) ], [ undefined, false, [ '0', '1', '2', 'index' ] ]); }
{ const m = /(\d)(x)?/.exec(text); delete m[late('index')]; same([ m.index, m.input ], [ undefined, 'a50' ]); }

{ const m = /(\d)(x)?/.exec(text); same([ m[late('index')], m[late('groups')], m[late('none')] ], [ 1, undefined, undefined ]); }
{ const m = /(\d)(x)?/.exec(text); same([ 'index', 'input', 'groups', 'length', '1' ].map(k => m[k]), [ 1, 'a50', undefined, 3, '5' ]); }
{ const m = /(\d)(x)?/.exec(text), k = zero ? 'index' : 'input'; same(m[k], 'a50'); m[k] = 'mine'; same([ m.input, m.index ], [ 'mine', 1 ]); }
{ const m = /(\d)(x)?/.exec(text); m[late('index')] = 'mine'; same([ m.index, m[0] ], [ 'mine', '5' ]); }
{ const m = /(\d)(x)?/.exec(text); m[late('other')] = 'mine'; same([ m.index, m.other ], [ 1, 'mine' ]); }
{ const m = /(\d)(x)?/.exec(text), { [late('index')]: at, ...rest } = m; same([ at, Object.keys(rest) ], [ 1, [ '0', '1', '2', 'input', 'groups' ] ]); }

{ const m = /(\d)(x)?/.exec(text); same([ Object.hasOwn(m, 'index'), Object.hasOwn(m, 'none') ], [ true, false ]); }
{ const m = /(\d)(x)?/.exec(text); same([ m.hasOwnProperty('groups'), m.hasOwnProperty('indices') ], [ true, false ]); }
{ const m = /(\d)(x)?/.exec(text); same([ Object.hasOwn(m, late('input')), Object.hasOwn(m, late('none')) ], [ true, false ]); }
{ const m = /(\d)(x)?/.exec(text); same('index' in m, true); }
{ const m = /(\d)(x)?/.exec(text); same([ late('groups') in m, late('none') in m ], [ true, false ]); }

// with g there are none
{ const m = 'a5a5'.match(new RegExp(late('\\d'), late('g'))); same([ m.length, m.index, m.input, 'index' in m, m.index + 1 ], [ 2, undefined, undefined, false, NaN ]); }
{ const m = 'a5a5'.match(new RegExp(late('\\d'), late('i'))); same([ m.length, m.index, m.input, 'index' in m, m.index + 1 ], [ 1, 1, 'a5a5', true, 2 ]); }
{ const m = 'a5a5'.match(zero ? /x/ : /\d/g); same([ m.length, m.index, m.input ], [ 2, undefined, undefined ]); m.index = 'text'; same(m.index, 'text'); }
{ const m = 'a5a5'.match(new RegExp(late('\\d'), 'g')); same([ m.length, m.index, m.input ], [ 2, undefined, undefined ]); }
{ const m = 'a5a5'.match(new RegExp(/\d/g)), n = 'a5a5'.match(new RegExp(/\d/g, late('i'))); same([ m.length, m.index, n.length, n.index ], [ 2, undefined, 1, 1 ]); }
{ const m = 'a5a5'.match(zero ? /\d/g : late('5')); same([ m.length, m.index, m.input ], [ 1, 1, 'a5a5' ]); }
{ const all = [ '', 'g', 'i' ].map(flags => 'a5a5'.match(new RegExp(late('\\d'), flags))); same(all.map(m => [ m.length, m.index ]), [ [ 1, 1 ], [ 2, undefined ], [ 1, 1 ] ]); }

console.log('ok');
