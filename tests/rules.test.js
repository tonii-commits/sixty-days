const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const D = require("../data.js"), R = require("../rules.js"), G = require("../registry.js"), { handle } = require("../mcp/server.js"), N = require("../n8n/build.js");
const root = path.join(__dirname, ".."), ranked = R.rank(D.ROWS, D.ELSEWHERE, D.SAVED_ON), find = (n) => ranked.find((x) => x.companies.some((c) => R.clean(c.name) === R.clean(n)));
const row = (o = {}) => ({ entityid: "1", entityname: "Acme, Inc.", agent: "C T CORPORATION SYSTEM", home: "DE", city: "Reno", state: "NV", formed: "2020-09-06", status: "Noncompliant", owner: null, ...o });

test("the timing matches Colorado's own example: January is due March 31 and turns delinquent after May 31", () => {
  assert.equal(R.timeLeft(row({ formed: "2020-01-15" }), "2026-03-31").open, false);
  const t = R.timeLeft(row({ formed: "2020-01-15" }), "2026-04-01"); assert.deepEqual([t.due, t.last, t.days], ["2026-03-31", "2026-05-31", 60]);
  assert.equal(R.timeLeft(row({ formed: "2020-01-15" }), "2026-05-31").days, 0);
  assert.equal(R.timeLeft(row({ formed: "2020-01-15" }), "2026-06-01").open, false);
});
test("the window crosses the new year and leap years", () => {
  assert.deepEqual([R.timeLeft(row(), "2026-12-28").last, R.timeLeft(row(), "2027-01-02").days], ["2027-01-31", 29]);
  assert.equal(R.timeLeft(row({ formed: "2020-12-05" }), "2028-03-01").due, "2028-02-29");
  assert.equal(R.timeLeft(row({ formed: "2020-10-31" }), "2027-02-28").days, 0);
});
test("only a missed report counts, and odd timing goes to a person", () => {
  assert.equal(R.timeLeft(row({ status: "Good Standing" }), "2026-12-28").open, false);
  assert.match(R.timeLeft(row({ formed: "2020-04-01" }), "2026-12-28").why, /Open the record/);
  assert.match(R.timeLeft(row({ formed: "" }), "2026-12-28").why, /no registration date/);
});
test("one agent's spellings are one agent", () => {
  for (const n of ["C T CORPORATION SYSTEM", "C T Corporation System", "CT Corporation system"]) assert.equal(R.agent(n).key, "ct");
  assert.equal(R.agent("REGISTERED AGENTS INC.").key, R.agent("Registered Agents Inc").key);
  assert.notEqual(R.agent("Registered Agent Solutions, Inc.").key, R.agent("REGISTERED AGENTS INC").key);
  assert.notEqual(R.agent("COLORADO REGISTERED AGENT LLC").known && R.agent("COLORADO SECRETARY OF STATE REGISTERED AGENT LLC").known, true);
  assert.equal(R.agent("").known, false);
});
test("a shared address is one buyer only when the agent or the name agrees", () => {
  const a = (o) => row({ owner: "X", ...o });
  assert.equal(R.accounts([a({ entityid: "1", entityname: "MEQ T5 LLC" }), a({ entityid: "2", entityname: "T5 Desert Inn, LLC" })]).length, 1);
  assert.equal(R.accounts([a({ entityid: "1", entityname: "Evolv Tech", agent: "Jane Roe LLC" }), a({ entityid: "2", entityname: "Syntx Inc.", agent: "" })]).length, 2);
  assert.equal(R.ownerKey("30 N Gould St", "Sheridan", "WY"), null);
  assert.equal(R.ownerKey("5112 N 40th Street, Suite 105", "Phoenix", "AZ"), R.ownerKey("5112 N 40TH ST STE 105", "PHOENIX", "Arizona"));
});
test("a name match needs the same home state", () => {
  const hit = (o) => [{ state: "NY", name: "ACME INC", home: "Delaware", status: "Active", ...o }];
  assert.equal(R.elsewhere(row(), hit())[0].match, true); assert.equal(R.elsewhere(row(), hit({ home: "Texas" }))[0].match, false); assert.equal(R.elsewhere(row(), hit({ home: "" }))[0].match, null);
  assert.equal(R.elsewhere(row(), hit({ name: "ACME HOLDINGS INC" })).length, 0);
});
test("real cases: Redapt's New York match has the wrong home state, and one wrong match doesn't cancel a right one", () => {
  assert.deepEqual(find("Redapt, Inc.").proven, []); assert.equal(find("Redapt, Inc.").tier, "check");
  const two = R.rate({ id: "1", companies: [row({ entityname: "Propel PEO, Inc.", home: "SC" })] }, [{ state: "NY", name: "PROPEL PEO, INC.", home: "North Carolina", status: "Active" }, { state: "OR", name: "PROPEL PEO, INC.", home: "SC", status: "Active" }], D.SAVED_ON);
  assert.deepEqual(two.proven, ["OR"]); assert.ok(two.reasons.some((r) => /different home state/.test(r[1])));
});
test("nobody is called first unless they're proven in business", () => {
  for (const x of ranked.filter((y) => y.tier === "call")) assert.ok(x.proven.length, x.name);
  const alone = R.rate({ id: "1", companies: [row()] }, [], "2026-12-28"); assert.equal(alone.tier, "leave"); assert.ok(alone.reasons.some((r) => /closed/.test(r[1])));
});
test("leaving another state counts against them", () => { const x = find("AHERN RENTALS, INC."); assert.equal(x.tier, "check"); assert.ok(x.reasons.some((r) => r[0] === "minus")); });
test("Discern's own clients never reach sales", () => assert.equal(R.rate({ id: "1", companies: [row({ agent: "DISCERN REGISTERED AGENT INC." })] }, [], "2026-12-28").tier, "skip"));
test("the value is registrations found times the list price", () => { const x = find("Relativity Space, Inc."); assert.deepEqual([x.registrations, x.worth], [3, 1050]); });

test("every draft passes its own check", () => { for (const x of ranked) { const r = R.checkMessage(R.draft(x), x); assert.ok(r.ok, `${x.name}: ${JSON.stringify(r.problems)}`); } });
const good = (x) => R.draft(x), rel = find("Relativity Space, Inc."), held = (t, re) => { const r = R.checkMessage(t, rel); assert.equal(r.ok, false, t); assert.ok(r.problems.some((p) => re.test(p.say)), `${t}\n${JSON.stringify(r.problems)}`); };
const add = (s) => good(rel).replace("Who keeps", `${s} Who keeps`);
test("the email check holds what Colorado's law keeps out", () => {
  held(good(rel).replace(R.NOTICE, ""), /notice/); held("Hi!\n" + good(rel), /notice/); held(good(rel).replace(R.FILE_LINK, ""), /state's link/); held(good(rel).replace("[Street address]", ""), /street address/);
  for (const s of ["You have 34 days left.", "File by January 31.", "The deadline is close.", "It's due by Friday.", "You have until the end, before Jan 31.", "Only 3 days to go.", "Reply by 1/31.", "Do it by the end of the month.", "Last chance."]) held(add(s), /deadline/);
  for (const s of ["You must file this.", "You're legally required to act.", "This is your final notice.", "From the compliance department.", "Colorado requires you to act.", "You have to file this now."]) held(add(s), /came from the state/);
});
test("the email check holds scare words, blame and facts that aren't proven", () => {
  held(add("You could lose your name."), /scare/); held(add("This is urgent."), /scare/); held(add("You could be fined."), /scare/); held(add("Your agent missed this."), /blame/); held(add("CT dropped the ball."), /blame/);
  held(good(rel).replace("New York", "Florida"), /Florida/); held(good(rel).replace(/Relativity Space, Inc\./g, "your company"), /Name the company/);
  held(add("Did you know? Can we talk?"), /one question/); held(add("word ".repeat(80)), /under 110/);
});
test("a bad line never passes, whatever words it uses", () => {
  const lines = ["You have sixty days.", "You have two weeks to fix it.", "Please respond ASAP.", "Failure to file has consequences.", "Colorado will revoke your registration.", "You owe the state a report.", "This is an official message.", "Your window closes this month.", "Avoid delinquency.", "Pay the $75 now.", "Your current agent isn't doing their job.", "CT Corporation missed this one.", "Things get worse a little later.", "Thirty four sunrises remain.", "The clock started already.", "Your peers have all sorted this out."];
  for (const s of lines) assert.equal(R.checkMessage(add(s), rel).ok, false, s);
});
test("a harmless new line goes to a person, and it isn't called a problem", () => { const r = R.checkMessage(add("Happy to send what I found."), rel); assert.deepEqual([r.state, r.problems.length, r.fresh], ["read", 0, ["Happy to send what I found."]]); });
test("a real name, sender and address still pass", () => { const r = R.checkMessage(good(rel).replace("[first name]", "Dana").replace("[Your name]", "Sam O'Neil").replace("[Street address]", "100 Main Street, Suite 4, San Mateo 94401"), rel); assert.equal(r.state, "pass", JSON.stringify(r)); });
test("an address counts as an address, and a real one passes", () => assert.ok(R.checkMessage(good(rel).replace("[Street address]", "100 Main Street, San Mateo, CA").replace(", CA", ""), rel).ok));

test("the domain check reads real records", () => {
  assert.ok(R.checkDomain(D.DOMAIN).checks.every((c) => c.ok)); assert.match(R.checkDomain(D.DOMAIN).advice, /separate domains/);
  const none = R.checkDomain({ domain: "x.com", mx: [], txt: [], dmarc: [], dkim: [] }); assert.match(none.advice, /Fix the red/); assert.equal(none.checks[1].ok, null);
  assert.equal(R.checkDomain({ domain: "x.com", txt: ["v=spf1 -all", "v=spf1 include:a.com ~all"], dmarc: ["v=DMARC1; p=none"] }).checks[0].ok, false);
});
test("one sender or several reads right", () => { const say = (txt) => R.checkDomain({ domain: "x.com", txt: [txt] }).checks[0].say; assert.match(say("v=spf1 include:a.com ~all"), /a\.com is the only sender on/); assert.match(say("v=spf1 include:a.com include:b.com ~all"), /a\.com and b\.com are the only senders on/); });
test("states are always listed in the same order", () => { const h = (s) => ({ state: s, name: "Acme, Inc.", home: "DE", status: "Active" }); assert.deepEqual(R.rate({ id: "1", companies: [row()] }, ["OR", "NY", "CT"].map(h), "2026-12-28").proven, ["CT", "NY", "OR"]); });
test("a company's own name never trips the check, but the same word anywhere else still does", () => {
  const hits = [{ state: "NY", home: "DE", status: "Active" }, { state: "OR", home: "DE", status: "Active" }];
  for (const name of ["Afinida Risk Management, Inc.", "URGENT CARE HOLDINGS, INC.", "Texas Oil & Gas, LLC", "30 Days Fitness LLC", "Last Chance Ranch, L.L.C.", "Serious Fun Inc", "May 1/2 Brewing Co.", "Deadline Media, Inc.", "Friday's of Florida Inc.", "Invoice Cloud, Inc.", "Who's Next? LLC", "St. Mary's Compliance Division Corp.", "Must Have (USA), Inc", "O'Brien Dissolving Co", "Penalty Box LLC", "WEST VIRGINIA COAL CO", "A+ Fines $ Group"]) {
    const group = [row({ entityname: name }), row({ entityid: "2", entityname: `${name} Two` })];
    for (const companies of [group.slice(0, 1), group]) { const x = R.rate({ id: "1", companies }, hits.map((h) => ({ ...h, name })), "2026-12-28"), r = R.checkMessage(R.draft(x), x); assert.equal(r.state, "pass", `${name}: ${JSON.stringify(r)}`); }
  }
  const x = R.rate({ id: "1", companies: [row({ entityname: "Afinida Risk Management, Inc." })] }, [], "2026-12-28");
  assert.equal(R.checkMessage(R.draft(x).replace("Who keeps", "Your company is at risk. Who keeps"), x).state, "hold");
});
test("the sending plan adds up", () => { const p = R.plan({ people: 400 }); assert.deepEqual([p.emails, p.perDay, p.boxes, p.domains], [1200, 60, 3, 2]); assert.deepEqual(p.ramp.map((r) => r.total), [15, 30, 45, 75]); assert.equal(p.firstMonth, 825); });
test("sending stops on the numbers", () => {
  assert.equal(R.health({ sent: 1000, bounced: 5, spamRate: 0.3 }).state, "stop"); assert.equal(R.health({ sent: 100, bounced: 3 }).state, "stop"); assert.equal(R.health({ sent: 1000, bounced: 5, spamRate: 0.1 }).state, "slow"); assert.equal(R.health({ sent: 120, bounced: 0 }).state, "wait"); assert.equal(R.health({ sent: 1000, bounced: 5, spamRate: 0.05 }).state, "go");
});
test("website visitors go to the right person", () => {
  const cog = { missed: false, agent: "Cogency Global", agentKey: "cogency" }, w = (o) => { const r = R.route(o); return `${r.who}, ${r.when}`; };
  assert.equal(w({ page: "compare", company: cog }), "Sales, Today"); assert.equal(w({ page: "compare", company: { ...cog, agentKey: "ct" } }), "Sales, This week"); assert.equal(w({ page: "pricing", company: { ...cog, missed: true } }), "Sales, Today");
  assert.equal(w({ page: "pricing", company: cog, customer: true, asked: true }), "Customer success, Today"); assert.equal(w({ page: "pricing" }), "Nobody, Hold"); assert.equal(w({ page: "careers", company: cog, asked: true }), "Nobody, Never"); assert.equal(w({ page: "delaware", company: cog }), "Email list, Next issue"); assert.equal(w({ page: "nope" }), "Nobody, Hold"); assert.equal(w({ page: "pricing", asked: true }), "Sales, Within 5 minutes");
});
test("about one in five is left alone, and it's always the same ones", () => { const ids = Array.from({ length: 4000 }, (_, i) => String(20210000000 + i * 37)), n = ids.filter(R.heldBack).length; assert.ok(n > 640 && n < 960, n); assert.equal(R.heldBack("20221872624"), R.heldBack("20221872624")); });

test("the registry reader asks for no person's name and escapes quotes", () => {
  assert.doesNotMatch(decodeURIComponent(G.missedUrl()), /agentfirstname|agentlastname|mailingaddress/);
  assert.match(decodeURIComponent(G.OTHERS.NY.url(["O'Brien & Sons, Inc."])), /'O''BRIEN & SONS, INC\.'/);
});
const ok = (j) => ({ ok: true, status: 200, json: async () => j });
test("a state that doesn't answer is reported, not hidden", async () => { const r = await G.others(async (u) => { if (/oregon/.test(u)) throw new Error("down"); return ok([]); }, ["Acme"]); assert.deepEqual(r.failed, ["OR"]); });
test("the saved copy keeps no street address and matches its own totals", () => { assert.ok(D.ROWS.every((r) => !/\d+ \w+ (st|ave|rd|blvd)/i.test(JSON.stringify(r)))); assert.equal(Object.values(D.COUNTS.byMonth).reduce((a, b) => a + b), D.COUNTS.missed); assert.equal(new Set(D.ROWS.map((r) => r.entityid)).size, D.ROWS.length); });

const ask = async (name, args, f) => { const r = (await handle({ id: 1, method: "tools/call", params: { name, arguments: args } }, f)).result; return r.isError ? { error: r.content[0].text } : JSON.parse(r.content[0].text); };
test("Claude's tools give the page's answers and fall back to the saved copy", async () => {
  const down = async () => { throw new Error("down"); }, list = await ask("who_missed_a_report", { limit: 3 }, down);
  assert.match(list.from, /Saved copy/); assert.deepEqual(list.companies.map((c) => c.name), ranked.slice(0, 3).map((x) => x.name));
  assert.ok((await ask("who_missed_a_report", { agent: "Cogency" }, down)).companies.every((c) => c.agent === "Cogency Global"));
  assert.equal((await ask("check_message", { text: "Final notice. File by Jan 31.", company: "Relativity Space, Inc." })).ok, false);
  assert.match((await ask("check_domain", { domain: "not a domain" })).error, /plain domain/); assert.match((await ask("plan_sending", { people: -1 })).error, /between/);
  assert.equal((await handle({ id: 1, method: "tools/list" })).result.tools.length, 5);
});
test("the workflow file is built from these rules, holds no key and starts switched off", () => {
  assert.equal(fs.readFileSync(path.join(root, "n8n/sixty-days.json"), "utf8"), N.text); assert.equal(N.workflow.active, false); assert.doesNotMatch(N.text, /xox[bp]-|sk-ant|pat-na/);
  for (const n of N.workflow.nodes) if (n.parameters.jsCode) assert.doesNotThrow(() => new Function(`return async()=>{${n.parameters.jsCode}}`), n.name);
  const names = new Set(N.workflow.nodes.map((n) => n.name)); for (const c of Object.values(N.workflow.connections)) for (const o of c.main) for (const t of o) assert.ok(names.has(t.node));
});
