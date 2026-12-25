# aaronlabs

The source of https://aaronlab.de.

| Path | What it is |
| --- | --- |
| `site/` | **Everything in here is online**, at the same path. Nothing outside it is copied to the website. |
| `site/running/` | https://aaronlab.de/running/, the running dashboard |
| `site/chess/` | https://aaronlab.de/chess/, the chess dashboard |
| `site/assets/` | Look and font shared by the pages |
| `tools/` | Scripts that prepare data |
| `.github/workflows/` | Jobs that GitHub runs on a timer or on request |

The home page is not in this repository yet, so the welcome page on the server stays. As soon as `site/index.html` exists on the live branch, it replaces that page.

## From GitHub to the website

The server looks for changes every five minutes and publishes them by itself. No computer has to be on, and nobody has to press anything.

| Branch | Goes to |
| --- | --- |
| Live branch, `claude/project-thread-oxq3n3` | https://aaronlab.de |
| Preview branch, `claude/project-thread-ugilcl` | https://lab.aaronlab.de |

Two scheduled tasks in Plesk (**Geplante Aufgaben**) do this. Each downloads its branch from GitHub if it changed and unpacks only `site/` over the website's folder. If a branch or the repository is renamed, change the address and the folder name in the task. Files deleted here are not deleted on the server.

To undo a change, revert its commit on the branch. The server publishes the older version within about five minutes.

## How the running dashboard is updated

Strava → GitHub Actions → `site/running/data.json` → the server → aaronlab.de/running

The [Update running data](.github/workflows/update-running.yml) workflow runs every evening, or when someone presses **Run workflow**. It fetches recent runs and writes the data file. The page writes its headlines and charts from that file.

To change the schedule, edit the `cron` line in the workflow.

The workflow needs the Actions secret `STRAVA_CLIENT_SECRET`, and one run with a code from https://aaronlab.de/running/connect/. `tools/strava-token.enc` is the encrypted connection, managed by the script. If the client secret changes, connect again with a new code.

Strava has announced a new API address for 2027. If the workflow starts failing then, change `API` at the top of `tools/update-runs.mjs`.

## How the chess dashboard is updated

chess.com → GitHub Actions → `site/chess/data.json` → the server → aaronlab.de/chess

The [Update chess data](.github/workflows/update-chess.yml) workflow runs every morning, or when someone presses **Run workflow**. `tools/update-chess.py` fetches all games from chess.com's public data, which needs no key, and has Stockfish check every new rapid and blitz game. The page works out its headlines, charts and advice from the data file.

Games stay checked once they are in the file, so a run only takes a minute or two. To check everything again, delete `site/chess/data.json` and run the workflow; that takes about 20 minutes.

chess.com asks others not to copy its board colours, pieces, sounds or move symbols.

## Privacy

This repository and its logs are public. Never add exact dates or times of runs, routes, places, activity names, other people's names, heart rate, weight, or keys and passwords. Chess data must not contain opponents' names, links to games or exact times: each game keeps only its date, and times of day are saved as totals.
