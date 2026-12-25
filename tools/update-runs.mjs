// Merges freshly pulled Strava runs into running/data.json.
//
//   node tools/update-runs.mjs <pulled.json> <from-month> [best10k-seconds]
//
// pulled.json holds EVERY run since the first day of <from-month> (YYYY-MM):
//   [{"start":"2026-12-27T10:00:00","km":5.2,"seconds":1700,"best5k":1620}, ...]
// Those months are replaced as a whole, so running it twice changes nothing.
// Only the month of each run is written. Keep pulled.json outside this
// repository: it contains exact start times and the repository is public.
import {readFileSync, writeFileSync} from 'node:fs';

const [, , pulledPath, from, best10k] = process.argv;
if (!pulledPath || !/^\d{4}-(0[1-9]|1[0-2])$/.test(from ?? '')) {
  console.error('Usage: node tools/update-runs.mjs <pulled.json> <YYYY-MM> [best10k-seconds]');
  process.exit(1);
}
const file = new URL('../running/data.json', import.meta.url);
const data = JSON.parse(readFileSync(file, 'utf8'));
const pulled = JSON.parse(readFileSync(pulledPath, 'utf8')).sort((a, b) => a.start.localeCompare(b.start));

const fresh = [];
let previous = null;
for (const r of pulled) {
  const month = r.start.slice(0, 7), pace = r.seconds / r.km;
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(r.start) || month < from) throw new Error('Unexpected start: ' + r.start);
  if (!(r.km > 0 && r.km < 200 && pace > 150 && pace < 900)) throw new Error('Implausible run in ' + month);
  if (r.best5k != null && !(r.km >= 4.9 && r.best5k > 750 && r.best5k < 4500)) throw new Error('Implausible best 5K in ' + month);
  const start = Date.parse(r.start + (r.start.endsWith('Z') ? '' : 'Z'));
  // The same run recorded on two devices starts at almost the same moment: keep the first.
  if (previous !== null && start - previous < 10 * 60e3) { console.log('Skipped a duplicate recording in ' + month); continue; }
  previous = start;
  fresh.push([month, Math.round(r.km * 1000) / 1000, Math.round(r.seconds), r.best5k ?? null]);
}
const kept = data.runs.filter(r => r[0] < from), old = data.runs.length;
if (fresh.length < old - kept.length) throw new Error('Fewer runs than before since ' + from + '. Check the Strava pull.');

const runs = [...kept, ...fresh];
const ten = best10k ? Number(best10k) : data.best10k;
if (!(ten > 1500 && ten < 9000)) throw new Error('Implausible best 10K');
const updated = new Date().toISOString().slice(0, 10);
writeFileSync(file, `{\n"updated": "${updated}",\n"best10k": ${ten},\n"runs": [\n${runs.map(r => JSON.stringify(r)).join(',\n')}\n]\n}\n`);
console.log(`${runs.length} runs, ${runs.length - old} new`);
