# aaronlabs

The source of https://aaronlab.de.

| Path | What it is |
| --- | --- |
| `site/` | **Everything in here is online**, at the same path. Apart from `vault/`, nothing outside it is copied to a website. |
| `site/running/` | https://aaronlab.de/running/, the running dashboard, for Aaron and everyone with an account |
| `site/chess/` | https://aaronlab.de/chess/, the chess dashboard |
| `site/travels/` | https://aaronlab.de/travels/, the travel timeline |
| `site/weltkarte/` | https://aaronlab.de/weltkarte/, a page in German for learning all countries on the world map |
| `site/research/` | https://aaronlab.de/research/, my master’s thesis on one page |
| `site/coaching/` | https://aaronlab.de/coaching/, a form for questions and files, and the desk behind a password where Aaron edits and answers them |
| `site/abitur/` | The coaching section's old address, which leads to the new one. **On the server it still holds all questions and files** |
| `site/write/` | https://aaronlab.de/write/, a private writing space |
| `site/subscriptions/` | https://aaronlab.de/subscriptions/, what Aaron's subscriptions cost month by month, only for him |
| `site/signin/` | https://aaronlab.de/signin/, the one sign-in for Aaron's private pages, with Face ID, Touch ID or a password |
| `site/admin/` | https://aaronlab.de/admin/, who visits the website, the accounts, who may open which page, and his details for Impressum and Datenschutz, only for Aaron after signing in |
| `site/assets/` | Look, header, menu, pictures and fonts shared by the pages |
| `vault/` | https://vault.aaronlab.de, private documents, encrypted. A website of its own with its own folder on the server |
| `tools/` | Scripts that prepare data |
| `.github/workflows/` | Jobs that GitHub runs on a timer or on request |

`site/index.html` is the home page. How everything looks and why is in [BRAND.md](BRAND.md).

## From GitHub to the website

The server looks for changes every five minutes and publishes them by itself. No computer has to be on, and nobody has to press anything.

| Branch | Goes to |
| --- | --- |
| Live branch, `claude/project-thread-oxq3n3` | https://aaronlab.de |
| Preview branch, `claude/project-thread-ugilcl` | https://lab.aaronlab.de |

Two scheduled tasks in Plesk (**Geplante Aufgaben**) do this, and a third one publishes the [vault](#how-the-vault-works). Each downloads its branch from GitHub if it changed and unpacks only `site/` over the website's folder. If a branch or the repository is renamed, change the address and the folder name in the task. Files deleted here are not deleted on the server.

To undo a change, revert its commit on the branch. The server publishes the older version within about five minutes.

## What starts the updates

GitHub's own schedule often starts late or not at all, so the [Hourly timer](.github/workflows/timer.yml) workflow starts the running and chess updates and the hourly work of the coaching desk. Each of its runs waits 60 minutes, starts what is due and then starts the next run, so one run is always shown as waiting. The wait is the **Wait timer** of the environment `hourly` (Settings → Environments) and uses no computing time. If that setting is missing, the timer stops with an error.

- **If no run is shown as waiting**, the chain has stopped. Open the workflow and press **Run workflow** once; the first update comes an hour later. GitHub's own schedule may restart it, but do not count on it.
- **Do not press "Start all waiting jobs"** on the waiting run. That skips the wait, and the timer stops.
- **To stop it**, disable the workflow and cancel the waiting run.
- **How often:** change the minutes of the wait timer, and the 50 in the workflow's check with it.

The `schedule` lines in the two update workflows stay as a backup.

## How signing in works

https://aaronlab.de/signin/ opens the coaching desk, Running, Write and Subscriptions on a device, for 400 days. It opens the [admin panel](#how-the-admin-panel-works) too. This sign-in belongs to Aaron alone. It also is his account for the world map: `ownAccount` in `site/admin/accounts.php` joins the two, and that account (`owner`) has no password of its own. In the form for everyone, his username takes his password. Everyone else can create an [account](#how-the-world-map-page-works) on the same page and has a profile there, with their progress on the world map, a new password and deleting the account. An account opens a private page only after Aaron ticked it. The person in the header leads here. The vault is separate and keeps its own password.

- **Face ID and Touch ID** are passkeys: the device keeps a private key and signs a random question from the server with it. The server only stores the public half, so a copy of it opens nothing. Turn it on at `/signin/` while signed in. Apple's Passwords app shares a passkey with Aaron's other Apple devices if iCloud Keychain is on. On a device without it, sign in with the password once and turn it on there.
- **The password** always works too. Only its fingerprint is saved. After 10 wrong tries, a connection has to wait 15 minutes.
- **Forgotten password:** "I forgot my password" emails a link to the saved address. It works once and for one hour.
- **A new password** signs out all other devices and turns off Face ID and Touch ID everywhere, in case someone else had access. Turn them on again afterwards. The older private link of Write is separate and keeps working until `LINK_HASH` in `site/write/store.php` is replaced.
- **A lost device:** remove it at `/signin/` and change the password. Removing alone does not sign it out.
- **The settings** are in the coaching section's private folder on the server. The cookie `lab` signs a device in; `private/signin.php` holds its fingerprint for Write.
- Passkeys belong to `aaronlab.de`. They stop working if the website moves to another address; the password does not.

To test it, run `php -S localhost:8000 -t site` and use the address `localhost`, because browsers do not allow Face ID at `127.0.0.1`.

## How the running dashboard is updated

Strava → GitHub Actions → `site/running/data.enc` → the server → aaronlab.de/running

Strava's rules say that data from its connection may only be shown to the person it belongs to. Aaron knows this and decided on 29 December 2026 to open the page to everyone with an account anyway. Strava may cut the connection because of it. The page stays closed to people without an account, and this public repository only holds encrypted copies:

- `site/running/data.enc` is for the website. Only the server has the key that opens it, in the private folder of the coaching section. `data.php` hands the data out on devices that are signed in.
- `tools/running-data.enc` is for the update script and locked with the Strava client secret. Without it, the script fetches all runs again.

**Signing in** happens at [/signin/](#how-signing-in-works). Running is always in the Projects menu and on the home page, but its numbers only show on devices that are signed in (`locked` in `brand.js`); on all others the entry leads to signing in or creating an account.

The [Update running data](.github/workflows/update-running.yml) workflow runs every evening after 20:00, or when someone presses **Run workflow**. It fetches recent runs, asks the website for its public key and saves both files, also without a new run, because the dates of the commits would otherwise show the days of the runs. The page writes its headlines and charts from the data.

The workflow needs the Actions secret `STRAVA_CLIENT_SECRET`, and one run with a code from https://aaronlab.de/running/connect/. `tools/strava-token.enc` is the encrypted connection, managed by the script. If the client secret changes, connect again with a new code.

`site/running/data.json` is empty on purpose. It overwrites the old, readable file on the server, because the server never deletes files.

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

## How the world map page works

https://aaronlab.de/weltkarte/ teaches the world map in 32 small steps, in German. It covers 196 countries: the 193 members of the United Nations, the Vatican, Kosovo and Taiwan, plus the continents and oceans.

- **Learning:** in groups of up to four, each country is shown with a memory aid and then has to be found on the map. Every answer moves it up or down between seven levels (`PAUSE` in `stand.js`), which decide when it is asked again: after 1, 3, 7, 16, 35 and 90 days. From level 3 it counts as known. A test marks countries that someone already knows, so they can be skipped.
- **Words:** `laender.js` holds all names, capitals, memory aids and accepted spellings, one line for each country. The order matters, because saved progress follows it: never reorder or remove a line. A new country has to go last in `order`.
- **Accounts:** every person has a name, a password and their own progress, on every device where they sign in, for 400 days. `site/admin/accounts.php` and `/signin/` handle this; `konto.php` keeps the progress. Aaron's own sign-in opens his account too, see [signing in](#how-signing-in-works). Apart from this page and Running they open only what Aaron ticks in the [admin panel](#how-the-admin-panel-works). What other pages need of them is in `site/admin/accounts.php`.
- **Inviting someone** happens in the [admin panel](#how-the-admin-panel-works), under Accounts. It makes a link that works once, for 14 days. The person chooses a name and a password with it. The same place takes back open invitations, makes a link for a forgotten password and deletes accounts. The world map itself shows no sign-in: the person in the header leads to `/signin/` on every page.
- **Signing up** without an invitation is open to everyone at `/signin/` (`signUp` in `site/admin/accounts.php`): a username of 3 to 20 characters and a password. Names that sound like Aaron or the website are refused, one connection can make 5 accounts a day, all together 40, and there are 300 at most. There is no email address, so only Aaron can help with a forgotten password. These accounts carry `self`: they do not see who is online or waiting for a live duel and are not in these lists, so strangers never see the names of the people Aaron invited. They play with a link.
- **Where the accounts are:** in the private folder of the coaching section on the server, encrypted, as `welt` and `welt-<id>`. Its daily backup includes them, so a deleted account stays there for up to 14 days. Never write a person's name into this repository.
- **Two devices at once:** for each country, the one practised last counts, and on the same day a mistake counts more. `merge` in `konto.php` and `mische` in `stand.js` do the same, so change them together.
- **Without an account** the progress stays on the visitor's device. Safari deletes what a page saves by itself after seven days without a visit, so `keep.php` also hands it back as a cookie, which Safari keeps. After signing in, the page offers to move it to the account.
- **Live duel:** two to four people with an account look for the same twelve countries at the same time and set a point on the map. The page of the last person to be ready picks them purely by chance from the chosen region. Aaron does not want a memory of earlier duels. Inside the country it gives 1.000 points, otherwise fewer with every kilometre to its border (`points` in `live.php`). The button, the space bar or, on the map, Enter locks the point in. When Aaron wins, a boxer (`sieg.webp`, `Raum.jubel` in `lernen.js`) jumps up over the map for five seconds, with a short trumpet fanfare (`Ton.fanfare`). In a live duel everyone in it sees and hears that, in a duel by link only the winner. A second account has its own picture (`sieg-2.webp`), shown the same way. `picture` in `konto.php` says whose picture comes; the account's name is not to be written anywhere in this repository. Like every file here the pictures are public. There are 60 seconds for each country, and 30 for the others once someone has set a point. The last ten seconds turn the time red and tick; the sounds are made in the browser and can be turned off. `live.php` keeps the rooms in `welt-live`. After an hour without a move, the next duel clears them away. The page (`live.js`) asks for news once a second, so the hosting needs nothing that runs all the time. A phone can lose the end of a touch, so the map (`greifen` in `karte.js`) starts afresh with every first finger. Otherwise each later tap would count as a second finger and set nothing.
- **Who is online:** the page says every five seconds that it is open (`Live.puls` in `live.js`, `news` in `live.php`), except during a round, in a hidden tab or after a quarter of an hour without a touch. `welt-da` keeps only the last moment of each person and is not in the backup. The page lists who was there in the last 25 seconds, with a button that invites them to a duel. The invitation shows for 90 seconds wherever they are on the world map page, even during a lesson. "Nicht jetzt" stops the same duel from asking again for five minutes. A duel that waits for players shows as a message too, except during a test. Only people Aaron invited see each other. Accounts with `self` are not in the list, do not see it and cannot invite, except on a device where Aaron is signed in. The privacy page (`site/datenschutz/`) describes this, so change both together.
- **Notifications:** people Aaron invited can turn on notifications for a device, under "Zu zweit". They then get duel invitations while the page is closed, and appear in the list of the others as "Per Mitteilung erreichbar". Such an invitation lasts ten minutes, as long as the one who sent it keeps the page open. See [notifications](#how-notifications-work).
- **As an app:** "Add to Home Screen" on this page makes an app of its own that opens the world map (`app.json` in its folder). On all other pages it opens the home page (`site/app.json`).
- **Links:** an invitation, a duel and a live duel travel in the part of the address behind `#`, which browsers do not send to the server.
- **The map** is `karte.json`, made by `tools/world-map.mjs` from [Natural Earth](https://www.naturalearthdata.com/) (public domain). Natural Earth draws Crimea as Russian; the script moves it to Ukraine. It also gives Morocco most of Western Sahara; the script draws the border at 27° 40' north instead. Northern Cyprus belongs to Cyprus and Somaliland to Somalia. Aaron decided this, and that Kosovo and Taiwan are countries. The Gaza Strip, the West Bank and Western Sahara are asked by name as areas (`g-` in `laender.js`), but do not count as countries and do not come up in duels. Ask Aaron before changing anything about a disputed place. `PSE` keeps an empty place in `order`, so saved progress stays right.
- After a change to one of its files, raise its `?v=` in `index.html`; for `karte.json` in `seite.js` too.

To test it, run `php -S localhost:8000 -t site`. Delete `site/abitur/private/` afterwards.

## How notifications work

So far only the [world map](#how-the-world-map-page-works) sends them, for duel invitations. It is the standard way (Web Push), free and without another company's program on the page.

- **On iPhone and iPad** they only work after "Add to Home Screen", opened from there. The page says so. On Android and computers they work in the browser too.
- **The way:** `push.js` asks for permission and gives the device's address to `konto.php`. `site/admin/push.php` encrypts a message for that device and sends it to the service of the browser's maker, and `site/sw.js` shows it. The services see when a message comes, not what it says.
- **Turning them on** sends a first notification right away, so everyone sees at once whether it works.
- **A device belongs to a sign-in.** After signing out or a new password it gets nothing more. After signing in there again with the same account, it is back on once the world map is opened. `silence` in `accounts.php` does this, with the cookie `lab-push`.
- **The key** of the website is made on the server the first time, in the private folder of the coaching section, as `push`. It never belongs in this repository. Without it, everyone has to turn notifications on again.
- **If none arrive,** the server's error log has a line starting with `push:` with the answer of the service.
- **Another page that sends some** calls `push()` with the id of an account. The privacy page describes what is saved, so change both together.

## How the coaching section works

`site/coaching/` runs on the server, in PHP. It has two pages:

- **The form**, https://aaronlab.de/coaching/, in German: topic, deadline, email address, question, and PDFs or photos. It is open to everyone. Below it, visitors see the questions they sent and the answers. A private link, shown in the desk's settings, shows the student's questions on every device.
- **The desk**, https://aaronlab.de/coaching/desk/, in English, behind a password: every question with its files. A file opens in the editor (`desk/edit.php`), where Aaron draws and writes on it. "Send back" puts the edited file on the student's page and emails it to them, attached. The original stays unchanged. Each new question also sends Aaron a short email with a link to it.

Without the private link, at most 8 messages a day from one connection and 15 in total get through, their files are limited to 10 MB a message and 200 MB in total, and are not emailed. Both pages ask search engines to stay away. Coaching is always in the Projects menu and on the home page. It leads to the form, which has a button to the desk, and on devices that are signed in straight to the desk.

- **Signing in** to the desk happens at [/signin/](#how-signing-in-works). The first password can only be chosen on a device that was already signed in at the old address, or with an old private link to the board; those links end when it is chosen.
- **Nothing private is in this repository.** Questions, files, email addresses and the settings are in `site/abitur/private/`, where they were before the section moved. That folder exists only on the server and is ignored by Git. The hosting does not let PHP write outside the website's folder. So the web server's own account cannot read these files, opening their address shows nothing, and their content is encrypted. The key is in the same folder, so anyone with the hosting login or a full backup can still read everything.
- **Never delete `private/key.php`.** Nothing can be read without it. A backup needs the whole `private/` folder.
- **Never empty the website's folder on the server**, because this would delete all questions and answers. A normal release only adds and replaces files. Nothing is copied to GitHub, so only the hosting's own backup covers this folder.
- **Reminder:** if a question is still open at 18:00 on the evening before its deadline, Aaron gets one email about it within the hour after that. `tick.php` sends it. The hourly timer opens that page. It needs no password, because it shows nothing and does nothing twice.
- **Backup:** `tick.php` also keeps the state of each day in `private/backup/<day>/` for 14 days, still encrypted. The desk's settings show the last one, and the desk warns when they stop. This helps after a mistake or a damaged file. It does **not** help if the hosting itself is lost, because it is on the same server.
- **To go back to a backup** in Plesk's file manager: the `name` in `private/key.php` is the name of the folder in use. First make a copy of that folder. If one file is damaged, copy only that file back from the same place in `private/backup/<day>/`. Otherwise copy everything except `key.php` into the folder, adding to `tickets/` and `files/` instead of replacing them. Questions that existed that day then lose later answers, deleted ones come back, and the password and links are those of that day. Newer questions stay. If `private/key.php` itself is lost, copy the one from the backup to its place.
- **The first private link** contains a key whose fingerprint is `STARTER_HASH` in `lib.php`.
- **Email** is sent by the web server itself from `lernhilfe@aaronlab.de`. Files over 15 MB together are not attached; the email points to the page.
- **The editor** uses [PDF.js](https://mozilla.github.io/pdf.js/) to show PDFs and [pdf-lib](https://github.com/cantoo-scribe/pdf-lib) to write on them. Both are in `site/coaching/engine/`, collected by `tools/coaching-engine/build.sh`. Unsent work is kept in the browser.

To test it, run `php -S localhost:8000 -t site`. Delete `site/abitur/private/` afterwards.

## How the admin panel works

https://aaronlab.de/admin/ is only for Aaron, after [signing in](#how-signing-in-works). The page behind the person in the header links to it. It shows visits, accounts, access and crawlers.

**Visits**

- `.htaccess` sends requests for a page to `page.php`, which hands out the same file and then notes the visit (`visits.php`). Pages in PHP note it themselves. So programs that run no JavaScript, such as most crawlers, are seen too. Only pages count, not pictures or data, and not addresses that do not exist. Atelier Hiestand is left out, because its own privacy page does not mention such notes.
- **Saved:** the time, the page, the kind of browser and device, the account if someone is signed in, and a code that tells the visitors of one day apart. No internet address and no cookie. It is encrypted in the private folder of the coaching section, under `visits/`, deleted after 30 days and not in the backup.
- **Crawlers** are known by the name they give themselves, so a program can lie. One that pretends to be a browser is mostly found out, because it does not say that it is opening a page (`Sec-Fetch-Mode`); it is shown as "Unknown program". Very old browsers are too.
- A day stops being noted at 400 KB, about 1.500 pages, and for crawlers at half of that, so a flood of requests can neither fill the server nor block the panel.

**Access**

- **Open pages** (`PAGES` in `accounts.php`) are open to everyone until Aaron unticks "Everyone". Then only he and the accounts he ticks can open them. Closing a page also closes its pictures and data: it puts an empty file with its name into `site/admin/closed/` on the server, and `.htaccess` then sends every request for that folder through `page.php`.
- **Private pages** (`PRIVATE_PAGES`) are the coaching desk and Write. Other people get in only with a tick. On the desk they cannot delete questions or change settings, because whoever changes the email address could have Aaron's password sent to them. In Write they share all of Aaron's documents.
- **Not on the list:** Subscriptions, because only Aaron may open it; Running, because it is open to every account; the vault, which has its own password; and the world map, which is open to everyone.
- **This repository is public.** Closing a page hides it on the website, but its files can still be read on GitHub.
- **The coaching form** stays open to whoever has the private link or already asked something.
- **A new page** needs an entry in `PAGES` and its folder in the first rule of `.htaccess`. Without them it is simply open, and visits to it are noted all the same.

To test it with the rules of `.htaccess`, it needs Apache with `mod_rewrite`. PHP's own small server ignores that file: pages open as before, but closing one has no effect and visits to plain pages are not noted.

**Impressum and Datenschutz**

- `site/impressum/` and `site/datenschutz/` exist for visitors only once Aaron has entered his details in the admin panel. They are encrypted in the private folder of the coaching section, as `legal`, and never in this repository. `brand.js` asks `/impressum/?ready` and adds the links to the footer of every page.
- The text of `site/datenschutz/index.php` describes what the code saves. Whoever changes what is saved has to change the text too.

## How the writing space works

https://aaronlab.de/write/ is Aaron's own small Overleaf: text at the left, finished pages at the right, and a PDF at the press of a button. It uses [Typst](https://typst.app/docs/), a newer and simpler alternative to LaTeX. LaTeX projects cannot be opened in it. The page is in the Projects menu only on devices that are signed in, and asks search engines to stay away.

- **Signing in** happens at [/signin/](#how-signing-in-works). The older private link still works too and signs in a device for 400 days, only here. "Open on another device" shares it, on devices that used it. The repository only holds the fingerprint of its key, `LINK_HASH` in `store.php`; the comment there says how to make a new link.
- **Laying out pages happens in the browser**, not on the server. The first document on a device downloads about 13 MB, which the browser then keeps.
- **Documents and pictures are only on the server**, encrypted, in `site/write/private/`, which works like the private folder of the coaching section: never delete `key.php` in it, never empty the website's folder, and only the hosting's own backup covers it.
- **Text the server does not have yet** stays in the browser and is saved once there is a connection. If a document was changed on two devices at once, the second one becomes a separate copy, so nothing is overwritten.
- **`engine/` holds ready-made parts:** Typst, its fonts and the CodeMirror text editor. All are free to use; their licences are next to them. `tools/write-engine/build.sh` builds them again, for example for a newer Typst. How documents look is in `look` in `pages.js`.

To test it, run `php -S localhost:8000 -t site` with a link of your own in `LINK_HASH`. Delete `site/write/private/` afterwards.

## How the subscriptions page works

https://aaronlab.de/subscriptions/ shows what Aaron's subscriptions and other recurring costs add up to in the next twelve months: month by month, or added up. Only he can open it; accounts cannot. It has no connection to a bank.

- **Never write a subscription or a price into this repository**, also not as an example in a pull request. They are only on the server, encrypted in the private folder of the coaching section, as `subscriptions`, and in its daily backup.
- **Changing entries** happens on the page. When Aaron tells Claude about them in a chat, Claude gives him a link with the entries behind `#add=`, which browsers do not send to the server. The page shows them and saves them after he presses the button. An entry with the same id is replaced.
- **Colours** stand for four kinds of costs (`KINDS`), so a colour keeps its meaning when entries change.

To test it, run `php -S localhost:8000 -t site`. Delete `site/abitur/private/` afterwards.

## How the vault works

https://vault.aaronlab.de keeps Aaron's private documents in one place, with categories, search and expiry dates. `vault/` holds only the program. The Projects menu links to it, the home page does not (`menuOnly` in `brand.js`), and it asks search engines to stay away.

- **Encryption happens in the browser**, before anything is uploaded (`crypto.js` explains how). The server, a hosting backup and anyone who copies them see only unreadable data. They can see how many files there are, how large they are and when they were saved, but no names, categories or notes.
- **The password cannot be reset by anyone.** The recovery key, shown when the vault is created, opens it too. Without both, everything in it is lost.
- **What it cannot protect against:** someone who can change this repository or the hosting could change the page itself and catch the password the next time it is typed. The same goes for a device with malicious software on it. Keep two-step sign-in on for GitHub and netcup.
- **Why a subdomain:** browsers keep it apart from aaronlab.de, so a mistake in another page, such as the coaching form, cannot reach an open vault. Never load a script from another website here, and never publish `vault/` inside `site/`.
- **Signing in** lasts until the page is closed, reloaded, locked, or not used for 10 minutes. After 10 wrong tries, a connection has to wait 15 minutes.
- **The set-up link** can only create a vault, and only while there is none. The repository holds the fingerprint of its key, `SETUP_HASH` in `store.php`.
- **The data** is in `private/` in the vault's folder on the server. Never empty that folder.
- **Backup:** "Download a backup" saves everything in one file, still encrypted. The page opens it again under "Open a backup file". Without the website, `node tools/open-vault-backup.mjs <backup file> <new folder>` does the same. A backup opens with the password and recovery key from the day it was made, also when there is no vault on the server any more. The page cannot copy a backup back into a vault: download the documents from it and add them again.
- **One document** can have up to 300 MB. PDFs, pictures and text are shown on the page; everything else can only be downloaded, because it could run as a program inside the vault.
- **Publishing:** a third scheduled task in Plesk copies `vault/`, `site/assets/` and `site/coaching/engine/` from the live branch into the vault's folder, `vault.aaronlab.de/httpdocs`, without their first folder, so the vault finds the shared look at `/assets/` and the PDF viewer at `/coaching/engine/`. It runs every five minutes (`*/5 * * * *`) and also removes the hosting's placeholder page:

```sh
d=vault.aaronlab.de/httpdocs; r=aaronlabs-claude-project-thread-oxq3n3; curl -fsS -m 120 --etag-compare v.etag --etag-save v.etag -o v.tgz https://codeload.github.com/SWIM2s/aaronlabs/tar.gz/refs/heads/claude/project-thread-oxq3n3 && { [ ! -s v.tgz ] || { tar -xzf v.tgz -C $d --strip-components=2 $r/vault $r/site/assets $r/site/coaching/engine && rm -f $d/index.html && echo published; }; } && rm -f v.tgz || { rm -f v.tgz v.etag; echo failed; }
```

To test it, use a folder outside the repository:

```sh
mkdir -p /tmp/vault/coaching && cp vault/* /tmp/vault && cp -r site/assets /tmp/vault && cp -r site/coaching/engine /tmp/vault/coaching
php -S localhost:8000 -t /tmp/vault
```

Put the SHA-256 of a key of your own in `SETUP_HASH` of the copy, and open `http://localhost:8000/#setup=` with that key.

## Page not found and the app on the phone

`.htaccess` shows `site/404.html` for addresses that do not exist. `site/app.json` makes "Add to Home Screen" on a phone create an app that opens the website full screen; `brand.js` links it on every page. iPhones keep the sign-in of such an app apart from Safari.

## Privacy

This repository and its logs are public. Running data is only saved encrypted, and no numbers from Strava may appear on a public page, in an example or in a pull request. Never add exact dates or times of runs, routes, places of runs, activity names, other people's names, heart rate, weight, or keys and passwords. Visits are only noted on the server, never here. Chess data must not contain opponents' names, links to games or exact times: each game keeps only its date, and times of day are saved as totals. On the travel page, a trip may name its country, region or town. Add a trip only after it has ended, with months instead of days, and without the names of travel companions, hotels or home addresses. Do not use photos that show other people clearly unless Aaron says they agreed.
