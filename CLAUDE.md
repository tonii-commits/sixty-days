# Sixty Days

A static page, an n8n workflow, one SQL file and five Claude tools that find companies that just missed a Colorado report. No build step for the page and no dependencies.

- `rules.js` holds every decision. `registry.js` reads the states. `data.js` is the saved copy. `index.html` is the page.
- After changing `rules.js` or `registry.js`, run `node n8n/build.js`.
- Nobody is "Call first" without proof from another state. A name match needs the same home state.
- Never ask a registry for a person's name, and never show a street address.
- Never put a deadline in a message. Only approved wording passes by itself. Never loosen the email check to let a draft through.
- If a state doesn't answer, say so. An empty list isn't a quiet day.
- Never contact anyone.
- Explain changes in plain English first, and add a test for new rules.
- Check with `node --test` and `python3 sql/check.py`, then open `index.html`.
