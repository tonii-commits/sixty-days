# Guide

## The timing

Colorado's own example: a January report is due March 31, and the status turns Delinquent after May 31. So the report is due at the end of the second month after the report month, and there are two more months after that.

The public file doesn't list the report month. We use the month the company registered. If the timing doesn't fit, the company is left out and the reason says to open the record.

## The ranking

| What | Points |
|---|---|
| Active in another state, same home state | 3, plus 1 for a second and a third |
| Late in that state too | 3 |
| Three or more companies that look like one buyer | 3 (two companies: 2) |
| A known registered agent on file | 1 |
| 14 days or more left | 1 |
| Withdrew from another state | minus 2 |

**Call first** needs 5 points and at least one other state. **Check first** means a person looks. Everything else is left alone. The points are my starting guess. Change them after sales says which companies they'd have wanted.

## One buyer or two

Companies are joined when they share an address and either the same known agent or a word in the name. Mail drops never count. The list of mail drops is `MAIL_DROPS` in `rules.js`.

## Set up the workflow

1. Import `n8n/sixty-days.json`. It starts switched off.
2. Add a HubSpot private app token with read access to companies. If you use another CRM, swap the two HubSpot steps.
3. Put your Slack webhook in the three Slack steps.
4. Add a header key to "Someone read a page", then have your visitor tool send `company`, `path`, `source` and `asked`.
5. Run it once by hand and read the message before you switch it on.

## When something breaks

| You see | It means |
|---|---|
| "This morning's list didn't run" | Colorado didn't answer. Run it again later. |
| "Oregon didn't answer" | The list is real, but some companies may rank too low. |
| "HubSpot didn't answer" | Check for an owner before anyone calls. |
| "Nobody new to call today" | It read the registry, and it's a real zero. |

## The email check

- **Pass:** every sentence is approved wording and no rule is broken.
- **Read:** no rule is broken, but a sentence is new. A person approves it.
- **Hold:** it breaks a rule. Fix it.

To approve a sentence for good, change `draft` in `rules.js` and add a test.

## Tell if it works

One in five companies that make "Call first" is left alone. The Slack message shows how many in each group left the state's missed list in time. Compare meetings the same way.

## Add a state

Add it to `OTHERS` in `registry.js`. It needs a public file with a name, a status and, best of all, a home state. Texas is next. Its file uses status codes, so read what each code means before you trust it.

## Change a rule

Change `rules.js`, add a test, then run `node n8n/build.js` and `node --test`.
