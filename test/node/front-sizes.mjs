// Node's own functions take all bytes of a view, whatever a class puts in front of its sizes
import { spawnSync } from 'node:child_process';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { closeSync, openSync, readFileSync, unlinkSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { inspect } from 'node:util';
import { crc32 } from 'node:zlib';

let failed = 0;
const same = (what, f, expected) => {
  let got;
  try { got = f(); } catch (e) { got = String(e); }
  if (got === expected) return;
  failed++;
  console.log(`${what}: ${got}, expected ${expected}`);
};
const text = process.argv.length > 40 ? 'other' : 'some text', bytes = new TextEncoder().encode(text), other = new ArrayBuffer(64);
const odd = C => class Odd extends C {
  get length() { return 2; }
  get byteLength() { return 1; }
  get byteOffset() { return 3; }
  get buffer() { return other; }
};
const sha1 = x => createHash('sha1').update(x).digest('hex');
const file = join(tmpdir(), `porf-front-sizes-${process.pid}`);

for (const C of [ Uint8Array, Int8Array, DataView ]) {
  const Odd = odd(C), make = () => new Odd(C === DataView ? bytes.buffer.slice(0, bytes.length) : bytes);
  same(C.name + ', TextDecoder', () => new TextDecoder().decode(make()), text);
  same(C.name + ', StringDecoder', () => new StringDecoder('utf8').write(make()), text);
  same(C.name + ', StringDecoder in hex', () => new StringDecoder('hex').write(make()), Buffer.from(text).toString('hex'));
  same(C.name + ', a hash', () => sha1(make()), sha1(text));
  same(C.name + ', a key', () => createHmac('sha1', make()).update('a').digest('hex'), createHmac('sha1', text).update('a').digest('hex'));
  same(C.name + ', compared', () => timingSafeEqual(make(), make()), true);
  same(C.name + ', crc32', () => crc32(make()), crc32(text));
  same(C.name + ', input of a process', () => spawnSync('cat', [], { input: make() }).stdout.toString(), text);
  same(C.name + ', structuredClone', () => new TextDecoder().decode(structuredClone(make())), text);
  // asks for `byteLength`, and writes no more than is there
  same(C.name + ', a file', () => { const fd = openSync(file, 'w'), n = writeSync(fd, make()); closeSync(fd); return n + readFileSync(file, 'utf8'); }, '1' + text[0]);
}
unlinkSync(file);

const Bytes = odd(Uint8Array);
same('inspect', () => inspect(new Bytes([ 1, 2, 3 ])), 'Odd(3) [Uint8Array] [ 1, 2, 3 ]');
class Few extends Map { get size() { return 0; } }
class Many extends Set { get size() { return 9; } }
same('inspect a map', () => inspect(new Few([ [ 1, 2 ], [ 3, 4 ] ])), 'Few(2) [Map] {  }');
same('inspect a set', () => inspect(new Many([ 1, 2 ])), 'Many(2) [Set] { 1, 2 }');
same('inspect an empty set', () => inspect(new Many()), 'Many(0) [Set] {}');

if (failed) throw new Error(`${failed} wrong`);
