// Packs dist/ into itch/blobarian.zip, ready to upload. Used by: npm run itch
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { join, relative } from 'node:path'; import { fileURLToPath } from 'node:url'; import { deflateRawSync, crc32 } from 'node:zlib';
const root = fileURLToPath(new URL('../dist', import.meta.url)), parts = [], list = [];
const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)); let at = 0;
for (const f of files) {
  const name = Buffer.from(relative(root, f).replaceAll('\\', '/')), raw = readFileSync(f), data = deflateRawSync(raw, { level: 9 }), h = Buffer.alloc(26);
  h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(8, 4); h.writeUInt16LE(0x21, 8); h.writeUInt32LE(crc32(raw), 10); h.writeUInt32LE(data.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(name.length, 22);
  parts.push(Buffer.from('PK\x03\x04', 'latin1'), h, name, data);
  const tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10); list.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), h, tail, name); at += 30 + name.length + data.length;
}
const dir = Buffer.concat(list), end = Buffer.alloc(18); end.writeUInt16LE(files.length, 4); end.writeUInt16LE(files.length, 6); end.writeUInt32LE(dir.length, 8); end.writeUInt32LE(at, 12);
writeFileSync(new URL('blobarian.zip', import.meta.url), Buffer.concat([...parts, dir, Buffer.from('PK\x05\x06', 'latin1'), end]));
console.log(`itch/blobarian.zip: ${files.length} files, ${((at + dir.length) / 1048576).toFixed(1)} MB`);
