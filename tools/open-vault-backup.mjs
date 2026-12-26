// Opens a backup of the vault without the website, and saves all documents in a folder. Needs Node.js 22 or newer.
//   node tools/open-vault-backup.mjs vault-2026-12-26.backup my-documents
import { openAsBlob } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { readBackup } from '../vault/backup.js';
import { cleanRecovery, fromPassword, fromRecovery, keysOf, mainKey, openIndex, openPart } from '../vault/crypto.js';

const [from, to] = process.argv.slice(2);
if (!from || !to) { console.error('Usage: node tools/open-vault-backup.mjs <backup file> <new folder>'); process.exit(1); }
const backup = await readBackup(await openAsBlob(from));
const ask = createInterface({ input: process.stdin, output: process.stdout });
const secret = await ask.question('Vault password or recovery key: ');
ask.close();

let main;
try { main = await mainKey(backup.account, await fromPassword(secret, backup.account.salt, backup.account.rounds)); } catch {
  if (cleanRecovery(secret).length === 32) main = await mainKey(backup.account, await fromRecovery(secret)).catch(() => null);
}
if (!main) { console.error('This password or recovery key is not right.'); process.exit(1); }

const keys = await keysOf(main);
const { files } = await openIndex(keys, backup.index);
await mkdir(to);
const taken = new Set();
for (const file of files) {
  const clean = s => s.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '_').slice(0, 150);
  const end = file.ext ? '.' + clean(file.ext) : '';
  let name = clean(file.name) + end;
  for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${clean(file.name)} (${i})${end}`;
  taken.add(name.toLowerCase());
  try {
    const parts = [];
    for (let n = 0; n < file.parts; n++) parts.push(await openPart(keys, file, n, await backup.part(file.id, n)));
    await writeFile(`${to}/${name}`, Buffer.concat(parts), { flag: 'wx' });
    console.log(name);
  } catch (error) {
    // One damaged document must not stop the others
    console.error(`NOT SAVED: ${name} (${error.message})`);
    process.exitCode = 1;
  }
}
