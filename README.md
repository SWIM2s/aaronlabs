# aaronlabs

The source of https://aaronlab.de.

| Path | What it is |
| --- | --- |
| `site/` | **Everything in here is online**, at the same path. Nothing outside it is copied to the website. |
| `site/running/` | https://aaronlab.de/running/, the running dashboard |
| `tools/` | Scripts that prepare data |
| `.github/workflows/` | Jobs that GitHub runs on a timer or on request |

The home page is not in this repository yet, so the welcome page on the server stays. As soon as `site/index.html` exists on the live branch, it replaces that page.

## From GitHub to the website

Pages: in Plesk, open **Git** for aaronlab.de and press **Jetzt Pull ausführen**. Plesk fetches the live branch into a folder that visitors cannot reach, then copies `site/` over the website's folder. Files deleted here are not deleted on the server.

Running data: a scheduled task in Plesk (**Geplante Aufgaben**) copies `site/running/data.json` from the live branch every hour, without anyone pressing anything. If the live branch is renamed, change the address in that task.

## How the running dashboard is updated

Strava → GitHub Actions → `site/running/data.json` → hourly task in Plesk → aaronlab.de/running

The [Update running data](.github/workflows/update-running.yml) workflow runs every Sunday evening, or when someone presses **Run workflow**. It fetches recent runs and writes the data file. The page writes its headlines and charts from that file.

To change the schedule, edit the `cron` line in the workflow.

The workflow needs the Actions secret `STRAVA_CLIENT_SECRET`, and one run with a code from https://aaronlab.de/running/connect/. `tools/strava-token.enc` is the encrypted connection, managed by the script. If the client secret changes, connect again with a new code.

Strava has announced a new API address for 2027. If the workflow starts failing then, change `API` at the top of `tools/update-runs.mjs`.

## Privacy

This repository and its logs are public. Never add exact dates or times of runs, routes, places, activity names, other people's names, heart rate, weight, or keys and passwords.
