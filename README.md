# Sixty Days

When an out-of-state company misses its Colorado report, it gets about 60 days before the status gets worse. That's when a call from a registered agent helps most. This finds those companies in free public records, checks they're still active somewhere else, and says who to call first.

**[Open it](https://tonii-commits.github.io/sixty-days/)**

![The Sixty Days page, showing how many companies missed a report and how many days they have left](img/preview.webp)

I made this for Discern's GTM Engineer, Growth role. It's an unofficial sample, built with Claude Code. Discern didn't ask for it or approve it.

## What I found

- On December 29, 2026, 1,005 out-of-state companies were in the window: 486 with two days left and 519 with 33. The day before it was 1,018. Companies fix these on their own, so one in five is left alone to show what the calls really add.
- A late report often just means a company closed. So nobody gets called first until another state shows the same company, with the same home state, still active.
- Colorado has a [law about offers to file with the state for a fee](https://colorado.public.law/statutes/crs_6-1-733). It needs a notice at the top and keeps deadlines out. A list of banned words let 22 of 23 bad lines through when I tested it. So now only approved wording passes, and any new sentence goes to a person.
- A name match isn't enough. Redapt in New York and Redapt in Colorado list different home states, so a person checks that one.

## What's in here

| File | What it does |
|---|---|
| `index.html` | The page. It reads the live registries and falls back to a saved copy. |
| `rules.js` | Every decision: timing, matching, ranking, the email check, sending and website visitors. |
| `registry.js` | Reads Colorado, New York, Connecticut and Oregon. Free, no key. |
| `data.js` | The saved copy, with sources. |
| `n8n/sixty-days.json` | The morning list and the website visitor flow. Built from `rules.js`. |
| `sql/window.sql` | The same first cut for a warehouse, checked against the page. |
| `mcp/server.js` | Five read-only tools for Claude. |
| `GUIDE.md` | How to run it, change it and fix it. |

## Run it

```
node --test
pip install duckdb && python3 sql/check.py
python3 -m http.server
```

## What it doesn't do

- It isn't connected to anyone's HubSpot or Slack. The workflow was run in n8n with stand-ins.
- It hasn't been used to contact anyone, so there are no results to show.
- The report month comes from the month a company registered. Colorado lets companies change it, so open the state's record before a call.
- 25 emails a day per mailbox, two mailboxes per domain and the 3% bounce limit are my starting points. The spam limits are Google's.
- It isn't legal advice.

MIT license. The font is Public Sans, under the license in `fonts/OFL.txt`.
