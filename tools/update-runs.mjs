// Fetches new runs from Strava and updates site/running/data.json.
// Run by .github/workflows/update-running.yml. Needs no packages.
//
// Environment:
//   STRAVA_CLIENT_ID                        public, set in the workflow
//   STRAVA_CLIENT_SECRET                    from the repository's Actions secrets
//   GITHUB_EVENT_PATH                       set by GitHub; holds the one-time code when connecting Strava.
//                                           Read from there, because the log would print it as a variable
//
// Strava replaces the refresh token from time to time. The current one is kept
// in tools/strava-token.enc, encrypted with a key derived from the client
// secret, so the job can save a new one without another password.
//
// This repository and its logs are public. Only month, distance, moving time
// and best 5K may be written, and nothing about a single run may be printed.
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {createCipheriv, createDecipheriv, randomBytes, scryptSync} from 'node:crypto';

const API = process.env.STRAVA_API ?? 'https://www.strava.com/api/v3';
const TOKEN_URL = process.env.STRAVA_TOKEN_URL ?? 'https://www.strava.com/oauth/token';
const DATA = new URL('../site/running/data.json', import.meta.url);
const TOKEN = new URL('./strava-token.enc', import.meta.url);
const RUN_TYPES = ['Run', 'TrailRun', 'VirtualRun'];

const id = process.env.STRAVA_CLIENT_ID?.trim(), secret = process.env.STRAVA_CLIENT_SECRET?.trim();
const event = process.env.GITHUB_EVENT_PATH;
const code = event && JSON.parse(readFileSync(event, 'utf8')).inputs?.code?.trim();
const stop = message => { console.log('::error::' + message); process.exit(1); };
const mask = value => process.env.GITHUB_ACTIONS && value && console.log('::add-mask::' + value);

if (!id || !secret) stop('The repository secret STRAVA_CLIENT_SECRET is missing.');
mask(code);

const keyFor = salt => scryptSync(secret, salt, 32);
function saveToken(token) {
  const salt = randomBytes(16), iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', keyFor(salt), iv);
  const body = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  writeFileSync(TOKEN, Buffer.concat([salt, iv, cipher.getAuthTag(), body]).toString('base64') + '\n');
}
function loadToken() {
  if (!existsSync(TOKEN)) stop('Strava is not connected yet. Run this workflow once with the code from aaronlab.de/running/connect.');
  try {
    const raw = Buffer.from(readFileSync(TOKEN, 'utf8'), 'base64');
    const decipher = createDecipheriv('aes-256-gcm', keyFor(raw.subarray(0, 16)), raw.subarray(16, 28));
    decipher.setAuthTag(raw.subarray(28, 44));
    return Buffer.concat([decipher.update(raw.subarray(44)), decipher.final()]).toString('utf8');
  } catch {
    stop('The saved Strava connection cannot be read, probably because the client secret changed. Connect Strava again.');
  }
}

async function signIn() {
  const old = code ? null : loadToken();
  const grant = code ? {grant_type: 'authorization_code', code} : {grant_type: 'refresh_token', refresh_token: old};
  const response = await fetch(TOKEN_URL, {method: 'POST', body: new URLSearchParams({client_id: id, client_secret: secret, ...grant})});
  if (!response.ok) stop(`Strava refused the sign-in (${response.status}). ` + (code ? 'Get a fresh code and check the client secret.' : 'Connect Strava again.'));
  const answer = await response.json();
  mask(answer.access_token); mask(answer.refresh_token);
  if (answer.refresh_token !== old) saveToken(answer.refresh_token);
  return answer.access_token;
}

async function get(path, access) {
  const response = await fetch(API + path, {headers: {Authorization: 'Bearer ' + access}});
  if (!response.ok) stop(`Strava answered ${response.status}. ` + (response.status === 401 ? 'The connection may lack permission to read activities.' : response.status === 429 ? 'Too many requests, try again later.' : 'Try again later.'));
  return response.json();
}

const access = await signIn();
const data = JSON.parse(readFileSync(DATA, 'utf8'));

// Read again from the month before the last update, to catch late uploads and edits.
const [y, m] = data.updated.split('-').map(Number);
const since = new Date(Date.UTC(y, m - 2, 1)), from = since.toISOString().slice(0, 7);
const activities = [];
for (let page = 1; ; page++) {
  const list = await get(`/athlete/activities?after=${since / 1000 - 86400}&per_page=200&page=${page}`, access);
  if (!Array.isArray(list)) stop('Strava sent an answer in an unexpected format.');
  activities.push(...list);
  if (list.length < 200) break;
}
const found = activities.filter(a => RUN_TYPES.includes(a.sport_type) && a.start_date_local.slice(0, 7) >= from)
  .sort((a, b) => a.start_date_local.localeCompare(b.start_date_local));

const fresh = [];
let best10k = data.best10k, previous = -Infinity;
for (const a of found) {
  const start = Date.parse(a.start_date_local), km = a.distance / 1000;
  // The same run recorded on two devices starts at almost the same moment: keep the first.
  if (start - previous < 10 * 60e3) continue;
  previous = start;
  if (!(km > 0.5 && a.moving_time > 0)) continue;
  const efforts = (await get(`/activities/${a.id}`, access)).best_efforts ?? [];
  const best = name => efforts.find(e => e.name?.toLowerCase() === name)?.elapsed_time ?? null;
  const ten = best('10k');
  if (ten && (!best10k || ten < best10k)) best10k = ten;
  fresh.push([a.start_date_local.slice(0, 7), Math.round(km * 1000) / 1000, a.moving_time, best('5k')]);
}

const runs = [...data.runs.filter(r => r[0] < from), ...fresh];
if (!runs.length) stop('No runs left after the update, so nothing was changed.');
// Only the month: the job runs daily, so a full date would show the day of a run.
const updated = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Berlin'}).format(new Date()).slice(0, 7);
const text = `{\n"updated": "${updated}",\n"best10k": ${best10k ?? null},\n"runs": [\n${runs.map(r => JSON.stringify(r)).join(',\n')}\n]\n}\n`;
// Without a change nothing is saved, so there is no commit
if (text !== readFileSync(DATA, 'utf8')) writeFileSync(DATA, text);
console.log(`Done: ${runs.length} runs in total, ${data.runs.length} before.`);
