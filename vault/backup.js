// Reads a backup file of the vault. Everything in it is as encrypted as on the server.
//   "AARONVAULT1\n", the length of the head in 4 bytes, the head as JSON {account, index, parts: [[file, number, size], …]},
//   then all parts one after the other
export async function readBackup(blob) {
  const wrong = new Error('This is not a complete vault backup.');
  const start = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  if (new TextDecoder().decode(start.subarray(0, 12)) !== 'AARONVAULT1\n') throw wrong;
  const length = new DataView(start.buffer).getUint32(12);
  let head;
  try { head = JSON.parse(await blob.slice(16, 16 + length).text()); } catch { throw wrong; }
  let at = 16 + length;
  const places = new Map();
  for (const [id, n, size] of head.parts) { places.set(id + '-' + n, [at, at + size]); at += size; }
  if (at !== blob.size) throw wrong;
  return {
    account: head.account,
    index: head.index,
    async part(id, n) {
      const place = places.get(id + '-' + n);
      if (!place) throw new Error('A part of this file is missing in the backup.');
      return new Uint8Array(await blob.slice(...place).arrayBuffer());
    },
  };
}
