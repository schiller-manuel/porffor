// requires made by createRequire find builtins and files however they are named, kept and handed on
import { createRequire } from 'node:module';
import * as all from 'node:module';
import whole from 'module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ask as shared, tools as sharedTools, give as sharedGive, nameOf } from './modules/asked/requires.mjs';
import * as lib from './modules/asked/requires.mjs';
const check = (actual, expected, what) => { if (actual !== expected) throw new Error(`${what}: ${actual}, not ${expected}`); };
const late = process.argv.length < 100;

const ask = createRequire(import.meta.url), require = ask, tools = { ask: createRequire(import.meta.url), get other() { return ask; } };
check(typeof ask('dns').lookup + ask('./modules/asked/one.cjs').name, 'functionone', 'another name');
check(typeof require('tty').isatty + require('./modules/asked/two.cjs').name, 'functiontwo', 'the usual name');
check(typeof createRequire(import.meta.url)('string_decoder').StringDecoder + createRequire(import.meta.url)('./modules/asked/two.cjs').name, 'functiontwo', 'no name');
check(typeof tools.ask('querystring').escape + tools.other('./modules/asked/one.cjs').name, 'functionone', 'in an object');
class Loader {
  static ask = createRequire(import.meta.url);
  load(file) { return Loader.ask(file); }
}
check(new Loader().load('./modules/asked/two.cjs').name + typeof new Loader().load('dgram').createSocket, 'twofunction', 'in a class');
check(typeof all.createRequire(import.meta.url)('os').cpus + typeof whole.createRequire(import.meta.url)('vm').Script, 'functionfunction', 'the namespace and the default');
check(typeof process.getBuiltinModule('module').createRequire(import.meta.url)('zlib').gzipSync, 'function', 'getBuiltinModule');

const inside = () => { const load = createRequire(import.meta.url); return load('./modules/asked/one.cjs').name + typeof load('readline').createInterface; };
check(inside(), 'onefunction', 'in a function');
let later;
const lazy = file => (later ??= createRequire(import.meta.url))(file);
check(lazy('./modules/asked/one.cjs').name + typeof lazy('net').connect, 'onefunction', 'made when it is needed');
const file = 'util', either = late ? './modules/asked/one.cjs' : './modules/asked/two.cjs';
check(typeof ask(file).inspect + ask(either).name, 'functionone', 'files in variables');
check([ './modules/asked/one.cjs', './modules/asked/two.cjs' ].map(x => ask(x).name).join(), 'one,two', 'files in a list');
const named = () => 'async_hooks', kept = { name: 'diagnostics_channel' };
check(typeof ask(named()).AsyncLocalStorage + typeof ask(kept.name).channel, 'functionfunction', 'names from a function and an object');

check(createRequire(import.meta.filename)('./modules/asked/one.cjs').name, 'one', 'import.meta.filename');
check(createRequire(fileURLToPath(import.meta.url))('./modules/asked/one.cjs').name, 'one', 'fileURLToPath');
check(createRequire(pathToFileURL(import.meta.filename))('./modules/asked/one.cjs').name, 'one', 'pathToFileURL');
check(createRequire(new URL('./modules/asked/', import.meta.url))('./one.cjs').name, 'one', 'for another directory');
const there = createRequire(new URL('modules/asked/any.js', import.meta.url).href);
check(there('./two.cjs').name + there('../asked/one.cjs').name, 'twoone', 'for another file');

check(shared('./two.cjs').name + sharedTools.ask('./one.cjs').name + sharedGive()('./two.cjs').name + lib.ask('./one.cjs').name, 'twoonetwoone', 'of another module');
check(nameOf(ask, './modules/asked/two.cjs') + nameOf(shared, './two.cjs'), 'twotwo', 'given to another module');
check(ask.resolve('./modules/asked/one.cjs') === import.meta.dirname + '/modules/asked/one.cjs' && ask.resolve('util') === 'util', true, 'resolve');
check(ask('./modules/asked/one.cjs') === there('./one.cjs'), true, 'the same file');
check(ask('./modules/asked/by-filename.cjs').names + ask('./modules/asked/by-filename.cjs').same, 'one,two,one,twotrue', 'by __filename');
let error;
try { ask('./modules/asked/three.cjs'); } catch (e) { error = e.code; }
check(error, 'MODULE_NOT_FOUND', 'a file that does not exist');
