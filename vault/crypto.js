// The encryption of the vault. It runs in the browser, so the server only ever gets unreadable data.
//
//   password ── PBKDF2, 1.000.000 rounds ─┬─ proof: tells the server that the password is right
//                                         └─ opens the main key
//   recovery key (160 random bits) ───────┬─ proof
//                                         └─ opens the main key
//   main key (256 random bits) ───────────┬─ key for the index: names, categories, dates, notes
//                                         └─ key for the files
//
// The server keeps the main key only in its two locked forms. It cannot work out the password or the
// main key from a proof. Everything is sealed with AES-256-GCM, and the seal includes what a piece is
// and where it belongs, so nothing can be changed, swapped or cut off without being noticed.

const ROUNDS = 1000000;
export const PART = 2 * 1024 * 1024;
const text = new TextEncoder();
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // no I, L, O or U, which are easy to mix up

export const random = n => crypto.getRandomValues(new Uint8Array(n));
export const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

export function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
}
export const fromBase64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export async function seal(key, bytes, place) {
  const iv = random(12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: text.encode(place) }, key, bytes));
  const out = new Uint8Array(12 + sealed.length);
  out.set(iv);
  out.set(sealed, 12);
  return out;
}

/** Fails if the key is wrong or anything was changed. */
export async function unseal(key, bytes, place) {
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: text.encode(place) }, key, bytes.subarray(12)));
}

/** Makes keys for different uses out of one secret. */
async function branch(secret) {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey', 'deriveBits']);
  const use = name => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: text.encode('aaronlab vault ' + name) });
  return {
    key: name => crypto.subtle.deriveKey(use(name), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
    bits: async name => new Uint8Array(await crypto.subtle.deriveBits(use(name), base, 256)),
  };
}

/** What a password gives: the proof for the server and the key that opens the main key. */
export async function fromPassword(password, salt, rounds) {
  const base = await crypto.subtle.importKey('raw', text.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const secret = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(salt), iterations: rounds }, base, 256);
  const b = await branch(secret);
  return { kind: 'password', proof: hex(await b.bits('password proof')), key: await b.key('password key') };
}

/** Forgives small letters, spaces, missing dashes, and letters that look like numbers. */
export const cleanRecovery = s => s.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');

export async function fromRecovery(recovery) {
  const b = await branch(text.encode(cleanRecovery(recovery)));
  return { kind: 'recovery', proof: hex(await b.bits('recovery proof')), key: await b.key('recovery key') };
}

export const newRecovery = () => Array.from(random(32), b => LETTERS[b % 32]).join('').match(/.{4}/g).join('-');

/** Locks the main key with a new password. */
export async function lockWithPassword(main, password) {
  const salt = toBase64(random(16));
  const by = await fromPassword(password, salt, ROUNDS);
  return { salt, rounds: ROUNDS, proof: by.proof, key: toBase64(await seal(by.key, main, 'main key, password')) };
}

export async function lockWithRecovery(main, recovery) {
  const by = await fromRecovery(recovery);
  return { recoveryProof: by.proof, recoveryKey: toBase64(await seal(by.key, main, 'main key, recovery')) };
}

/** Opens the main key. Fails if the password or recovery key is wrong. */
export const mainKey = (account, by) => unseal(by.key, fromBase64(by.kind === 'password' ? account.key : account.recoveryKey), 'main key, ' + by.kind);

export async function keysOf(main) {
  const b = await branch(main);
  return { index: await b.key('index'), files: await b.key('files') };
}

export const sealIndex = async (keys, index) => toBase64(await seal(keys.index, text.encode(JSON.stringify(index)), 'index'));
export const openIndex = async (keys, sealed) => JSON.parse(new TextDecoder().decode(await unseal(keys.index, fromBase64(sealed), 'index')));

const place = (file, n) => `file ${file.id}, part ${n} of ${file.parts}`;
export const sealPart = (keys, file, n, bytes) => seal(keys.files, bytes, place(file, n));
export const openPart = (keys, file, n, bytes) => unseal(keys.files, bytes, place(file, n));
