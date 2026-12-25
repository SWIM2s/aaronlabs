# aaronlabs

What is online at https://aaronlab.de. Each project has its own folder, and the folder name is its address.

| Folder | Address |
| --- | --- |
| `running/` | https://aaronlab.de/running/ |

The welcome page at https://aaronlab.de is not in this repository. **Do not add an `index.html` at the top level**: it would replace that page.

## How the running dashboard is updated

Strava → Claude → this repository → Plesk → aaronlab.de/running

1. Claude reads new runs through the Strava connector.
2. `tools/update-runs.mjs` checks them, reduces each date to its month and writes `running/data.json`.
3. Claude pushes the change here, and Plesk copies it to the website.

The page writes its headlines and charts from `running/data.json`, so an update only changes that file.

### Refresh steps

1. Read `updated` in `running/data.json`. Its month is the from-month.
2. From Strava, get every Run, TrailRun and VirtualRun since the first day of that month: start, distance in km, moving time, and the fastest 5 km from the activity's best efforts (`null` if there is none). Also get the all-time best 10K for Run and TrailRun, and use the faster one.
3. Save the runs **outside this repository** and run `node tools/update-runs.mjs <file> <from-month> <best10k>`.
4. Commit only `running/data.json`, push, and check the live page.

This repository is public. Never add exact dates or times, routes, places, activity names, other people's names, heart rate or weight.
