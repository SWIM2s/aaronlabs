# aaronlabs

The source of https://aaronlab.de.

| Path | What it is |
| --- | --- |
| `site/` | **Everything in here is online**, at the same path. Nothing outside it is copied to the website. |
| `site/running/` | https://aaronlab.de/running/, the running dashboard |
| `site/chess/` | https://aaronlab.de/chess/, the chess dashboard |
| `site/travels/` | https://aaronlab.de/travels/, the travel timeline |
| `site/research/` | https://aaronlab.de/research/, my master’s thesis on one page |
| `site/abitur/` | https://aaronlab.de/abitur/, a private coaching desk behind a code |
| `site/write/` | https://aaronlab.de/write/, a private writing space that opens with a private link |
| `site/assets/` | Look, header, menu, pictures and fonts shared by the pages |
| `tools/` | Scripts that prepare data |
| `.github/workflows/` | Jobs that GitHub runs on a timer or on request |

`site/index.html` is the home page. How everything looks and why is in [BRAND.md](BRAND.md).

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

The [Update chess data](.github/workflows/update-chess.yml) workflow runs every hour, or when someone presses **Run workflow**. `tools/update-chess.py` first checks whether there are new games, and changes nothing if there are none. Otherwise it fetches all games from chess.com's public data, which needs no key, and has Stockfish check every new rapid and blitz game. The page works out its headlines, charts and advice from the data file.

Games stay checked once they are in the file, so a run only takes a minute or two. To check everything again, delete `site/chess/data.json` and run the workflow; that takes about 20 minutes.

chess.com asks others not to copy its board colours, pieces, sounds or move symbols.

## How the travel page is updated

`site/travels/trips.json` lists the trips, in any order; the page sorts them with the latest first. Trips in the same month keep the order of the file. Each trip has:

- `from`, and `to` if it ended in another month, written `2026-08`
- `title`: the place. Trips have no description, because Aaron wants only the place, the month and the photos
- `at`: where its dot goes on the map, as `[latitude, longitude]` of the town or region, never of an exact spot. Trips with the same `at` share one dot
- `country`: its English name as written in `site/travels/europe.json`, which colours the country on the map
- `photos`: none, one, two or three (the first of three is shown wide), each with a `file` in `site/travels/photos/` and an `alt` text that says what it shows. `focus`, for example `50% 20%`, moves the visible part when the page crops a picture

The map above the timeline places the dots by itself and moves so that all of them fit. It reaches from Iceland to the Black Sea and down to the Canary Islands; a trip outside that area needs a new map from `tools/europe-map.mjs`. The shapes come from [Natural Earth](https://www.naturalearthdata.com/) and are in the public domain.

Prepare every photo with `python3 tools/travel-photo.py <photo> <name>`. It makes the picture smaller and removes everything hidden in the file, such as the place and time it was taken. Never commit the original.

## How the coaching desk works

`site/abitur/` runs on the server, in PHP. It has two pages:

- **The form**, https://aaronlab.de/abitur/, in German: topic, deadline, question and files. It is open to everyone. Below it, visitors see the questions they sent and the answers.
- **The board**, https://aaronlab.de/abitur/board/, in English: every question with its files, answered in place. Each new question also sends a short email with a link to it.

There are no passwords. Two private links, shown at the bottom of the board, sign in a device: one opens the board, the other shows the student's questions on every device. "Make new links" replaces both. Without a private link, at most 8 messages a day from one connection and 15 in total get through, their files are limited to 10 MB a message and 200 MB in total, and are not emailed. The pages are not in the Projects menu and ask search engines to stay away.

- **Nothing private is in this repository.** Questions, files, the email address and the links are in `site/abitur/private/`, which exists only on the server and is ignored by Git. The hosting does not let PHP write outside the website's folder. So the web server's own account cannot read these files, opening their address shows nothing, and their content is encrypted. The key is in the same folder, so anyone with the hosting login or a full backup can still read everything.
- **Never delete `private/key.php`.** Nothing can be read without it. A backup needs the whole `private/` folder.
- **Never empty the website's folder on the server**, because this would delete all questions and answers. A normal release only adds and replaces files. Nothing is copied to GitHub, so only the hosting's own backup covers this folder.
- **The first link to the board** contains a key whose fingerprint is `STARTER_HASH` in `lib.php`. It works until new links are made.
- **Lost link:** the locked board can email it to the saved address.
- **Email** is sent by the web server itself from `lernhilfe@aaronlab.de`. Files over 15 MB together are not attached; the email links to them.

To test it, run `php -S localhost:8000 -t site`. Delete `site/abitur/private/` afterwards.

## How the writing space works

https://aaronlab.de/write/ is Aaron's own small Overleaf: text at the left, finished pages at the right, and a PDF at the press of a button. It uses [Typst](https://typst.app/docs/), a newer and simpler alternative to LaTeX. LaTeX projects cannot be opened in it. The page is not in the Projects menu and asks search engines to stay away.

- **Signing in:** one private link signs in a device for 400 days. "Open on another device" on the page shares it. The repository only holds the fingerprint of its key, `LINK_HASH` in `store.php`; the comment there says how to make a new link.
- **Laying out pages happens in the browser**, not on the server. The first document on a device downloads about 13 MB, which the browser then keeps.
- **Documents and pictures are only on the server**, encrypted, in `site/write/private/`, which works like the private folder of the coaching desk: never delete `key.php` in it, never empty the website's folder, and only the hosting's own backup covers it.
- **Text the server does not have yet** stays in the browser and is saved once there is a connection. If a document was changed on two devices at once, the second one becomes a separate copy, so nothing is overwritten.
- **`engine/` holds ready-made parts:** Typst, its fonts and the CodeMirror text editor. All are free to use; their licences are next to them. `tools/write-engine/build.sh` builds them again, for example for a newer Typst. How documents look is in `look` in `pages.js`.

To test it, run `php -S localhost:8000 -t site` with a link of your own in `LINK_HASH`. Delete `site/write/private/` afterwards.

## Privacy

This repository and its logs are public. Never add exact dates or times of runs, routes, places of runs, activity names, other people's names, heart rate, weight, or keys and passwords. Chess data must not contain opponents' names, links to games or exact times: each game keeps only its date, and times of day are saved as totals. On the travel page, a trip may name its country, region or town. Add a trip only after it has ended, with months instead of days, and without the names of travel companions, hotels or home addresses. Do not use photos that show other people clearly unless Aaron says they agreed.
