// process is made while compiling, what only a start knows is filled in
const said = [], say = (...a) => { said.push(a.map(x => x === null ? 'null' : typeof x === "bigint" ? x + "n" : typeof x === "object" ? JSON.stringify(x, (k, v) => typeof v === "bigint" ? v + "n" : v) : String(x)).join(' ')); };
const facts = p => [ typeof p.pid, p.pid > 0, p.ppid > 0, p.pid !== p.ppid, p.argv0.length > 0, p.execPath.length > 0, p.execPath === p.argv[0], p.platform.length > 2, p.arch.length > 2 ].join();
say(facts(process));
say(process.argv.length, process.argv[1].endsWith('.mjs'), process.execArgv.length, Array.isArray(process.argv), Array.isArray(process.execArgv));
say(process.exitCode, typeof process.version, typeof process.versions.node, process.sourceMapsEnabled);
say(Object.getPrototypeOf(process).constructor.name, typeof process.on, typeof process.nextTick);

const { env } = process;
say(typeof env.PATH, 'PATH' in env, env.NOT_THERE, 'NOT_THERE' in env, Object.keys(env).includes('PATH'));
env.PORF_TEST = 12;
say(env.PORF_TEST === '12', Object.keys(env).includes('PORF_TEST'), process.env.PORF_TEST);
delete env.PORF_TEST;
say(env.PORF_TEST, 'PORF_TEST' in process.env);

process.own = { a: 1 };
const { own } = process;
own.b = process.argv.length;
say(own === process.own, own.a + own.b, Object.keys(process).includes('own'), Object.keys(process).includes('argv'));
let seen = 0;
process.once('special', x => { seen += x; });
process.emit('special', 5);
process.emit('special', 5);
say(seen, process.listenerCount('special'));

const want = [
  'number,true,true,true,true,true,true,true,true',
  '2 true 0 true true',
  'undefined string string false',
  'process function function',
  'string true undefined false true',
  'true true 12',
  'undefined false',
  'true 3 true true',
  '5 0'
];
want.forEach((x, i) => { if (said[i] !== x) throw new Error(`line ${i + 1}: ${said[i]} instead of ${x}`); });
