# Working on aaronlabs

This repository holds what is online at aaronlab.de. Read `README.md` first: it is the source of truth for the folders, the addresses and how files reach the website.

## Rules

1. **Aaron decides what goes live.** The server publishes the default branch to aaronlab.de by itself within about five minutes, so every merge or push there is a release. A `site/index.html` there would replace the welcome page. Work on your own branch and open a pull request. Do not merge it or push to the default branch unless Aaron has said yes to that specific change. There are two exceptions. First, Aaron said on 25 December 2026 that subfolders and subdomains may be deployed to the live site directly, without lab.aaronlab.de first. This covers a project's own page, such as `site/travels/`, and its entry in the Projects menu. It does not cover the home page, the shared look, the server settings, these rules, or deleting a page. Second, the data refreshes Aaron asked for: the "Update running data" workflow, which saves only the encrypted files `site/running/data.enc`, `tools/running-data.enc` and `tools/strava-token.enc`, and the "Update chess data" workflow, which saves only `site/chess/data.json`.
2. **Everything here is public**, including old commits, pull requests and job logs. Never add passwords, keys, tokens, sign-in names, email or postal addresses, or details about other people. Aaron enters secrets in GitHub's secret store, never in a chat or a file. The one exception is the `.enc` files of the running data: they are encrypted and only the workflow writes them, so leave them alone.
3. **Running data is only for people with an account.** Aaron decided this on 29 December 2026, knowing that Strava's rules only allow showing it to himself. It is saved encrypted and never appears on a page that is open without signing in. It also stays coarse: months only. The full list of what to leave out is under Privacy in `README.md`.
4. **Only `site/` goes online.** Put website files there and everything else outside it, including notes, scripts, raw data and agent files.
5. **Talk to Aaron in English and plain language**, even when a source or control panel is in German. Lead with the result and explain technical words.
6. **Write numbers the European way, everywhere Aaron or a visitor reads them**: comma for decimals, point for thousands, so 1.234,5 and never 1,234.5. This covers pages, chart labels, tooltips and messages to Aaron. In JavaScript, use `toLocaleString('de-DE')` instead of `toFixed()` for visible numbers. Data files and code keep their normal format.
7. **Follow `BRAND.md` for everything a visitor sees.** Aaron approved this look on 25 December 2026 and wants `/running` and `/chess` redesigned to match it, and kept simplistic. Use the shared files `site/assets/brand.css` and `site/assets/brand.js`; do not copy them, and do not invent new colours, fonts or parts. Show a redesign of the home page or the shared look on lab.aaronlab.de first; it goes live after Aaron's yes. `site/assets/lab.css` and Mona Sans belong to the old look and go away once no page uses them.

## Who does what

The session Aaron talks to is the supervisor. It splits up the work, briefs the agents in `.claude/agents/`, checks what they return and answers Aaron. Agents do not see that conversation, so give them the goal, the files, Aaron's own words where they matter, and what is out of scope.

| Agent | Use it for |
| --- | --- |
| `designer` | How pages look, read and feel |
| `builder` | Features, data and connections to other services |
| `reviewer` | Checking a change before Aaron sees it; it does not edit |

- A change to a page or script goes through `reviewer` before its pull request is presented to Aaron. Fix what it marks as blocking first.
- Do small fixes yourself. Run agents side by side only when they work on different files.
- Do not start recurring jobs or add more agents unless Aaron asks.

## Building

- Pages are plain HTML, CSS and JavaScript with no build step. Ask Aaron before adding a framework, a paid service or anything that tracks visitors.
- Preview with `python3 -m http.server -d site`, then open the page's folder, for example `/running/`. Opening the file directly does not load its data.
- Look at a page in a real browser at phone (390 px) and desktop (1280 px) width before calling it done.
- Say what you checked and what you could not check.
