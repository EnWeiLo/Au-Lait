// Makes the Windows installer, and the branch the app updates from:
//   VITE_PARTY_SERVER_URL= node installer/pack.mjs "更新內容…"
// Needs makensis (apt install nsis); runs on Linux, without Wine.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const { version } = JSON.parse(readFileSync(`${root}package.json`, 'utf8'));
const notes = process.argv[2] ?? '';
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: 'inherit', env: { ...process.env, VITE_PARTY_SERVER_URL: process.env.VITE_PARTY_SERVER_URL ?? '', CSC_IDENTITY_AUTO_DISCOVERY: 'false' } });

rmSync(`${root}release`, { recursive: true, force: true });
run('node', ['scripts/build.mjs', '--with-app']);
run('pnpm', ['exec', 'electron-builder', '--win', 'dir', '--publish', 'never']);
// Windows takes an .ico; one that holds a PNG is enough since Vista.
const png = readFileSync(`${root}build/icon-256.png`);
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
writeFileSync(`${root}release/icon.ico`, Buffer.concat([head, png]));

const name = `Au-Lait-${version}-win-x64.exe`;
run('makensis', ['-V2', '-INPUTCHARSET', 'UTF8', `-DVERSION=${version}`, `-DDIR=${root}release/win-unpacked`, `-DICON=${root}release/icon.ico`, `-DOUT=${root}release/${name}`, 'installer/aulait.nsi']);

// A file on GitHub stops at 100 MB.
const exe = readFileSync(`${root}release/${name}`);
mkdirSync(`${root}release/update`);
const PART = 45_000_000;
const parts = [];
for (let i = 0; i * PART < exe.length; i++) {
  parts.push(`${name}.${String(i + 1).padStart(3, '0')}`);
  writeFileSync(`${root}release/update/${parts[i]}`, exe.subarray(i * PART, (i + 1) * PART));
}
const sha256 = createHash('sha256').update(exe).digest('hex');
writeFileSync(`${root}release/update/update.json`, JSON.stringify({ version, notes, name, size: exe.length, sha256, parts }, null, 2));
console.log(name, exe.length, sha256, readdirSync(`${root}release/update`).join(' '));
