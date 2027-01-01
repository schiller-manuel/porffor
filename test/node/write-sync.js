// A synchronous write or read only hands an address to the system. The bytes there have to
// stay alive until it is done, also when nothing in the program refers to them any more.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const eq = (a, b, what) => {
  if (a !== b) throw new Error(`${what}: ${String(a).slice(0, 60)} instead of ${String(b).slice(0, 60)}`);
};

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'porf-write-'));
const file = path.join(dir, 'out.txt');
const lines = (i, n) => {
  const parts = [];
  for (let j = 0; j < n; j++) parts.push(`line ${j} of ${i}\n`);
  return parts.join('');
};

try {
  for (let i = 0; i < 20; i++) {
    const n = i % 4 === 0 ? 900 : 30;

    let fd = fs.openSync(file, 'w');
    eq(fs.writeSync(fd, lines(i, n)), lines(i, n).length, 'written');
    fs.closeSync(fd);
    eq(fs.readFileSync(file, 'utf8'), lines(i, n), 'writeSync with a string');

    fs.writeFileSync(file, lines(i + 1, n));
    eq(fs.readFileSync(file, 'utf8'), lines(i + 1, n), 'writeFileSync');

    fd = fs.openSync(file, 'w');
    fs.writevSync(fd, [ Buffer.from(lines(i, n)), Buffer.from(lines(i + 2, 3)) ]);
    fs.closeSync(fd);
    eq(fs.readFileSync(file, 'utf8'), lines(i, n) + lines(i + 2, 3), 'writevSync');

    fd = fs.openSync(file, 'r');
    const into = Buffer.alloc(40);
    fs.readSync(fd, into.subarray(8, 24), 0, 16, 0);
    fs.closeSync(fd);
    eq(into.toString('latin1', 8, 24), lines(i, n).slice(0, 16), 'readSync');
  }
} finally {
  fs.rmSync(dir, { recursive: true });
}
