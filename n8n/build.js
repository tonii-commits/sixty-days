// Builds n8n/sixty-days.json from the same rules as the page, so the two can't disagree. Run: node n8n/build.js
const fs = require("node:fs"), path = require("node:path"), root = path.join(__dirname, "..");
const file = (f) => fs.readFileSync(path.join(root, f), "utf8").trim();
const setup = `const R = (() => { const module = { exports: {} };\n${file("rules.js")}\nreturn module.exports; })();\nconst G = (() => { const module = { exports: {} }, require = () => R;\n${file("registry.js")}\nreturn module.exports; })();\n`;
const safe = `const safe = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");\n`;
const missedUrl = require("../registry.js").missedUrl();

const find = `${setup}
// Colorado didn't answer, or answered with nothing? Say so. An empty morning and a broken morning look the same otherwise.
const r = $input.first().json, body = Array.isArray(r.body) ? r.body : null;
if (Number(r.statusCode) !== 200 || !body || !body.length) return [{ json: { ok: false, text: "*This morning's list didn't run.* Colorado's registry didn't answer. Nobody was ranked, so don't read this as a quiet day." } }];
const today = new Date(Date.now() - 7 * 36e5).toISOString().slice(0, 10), rows = G.parseMissed(body), open = rows.filter((x) => R.timeLeft(x, today).open);
const ask = [...new Set(R.accounts(open).filter((a) => R.agent(a.companies[0].agent).known || a.companies.length > 1).flatMap((a) => a.companies.map((c) => c.entityname)))], out = [];
for (let i = 0; i < Math.max(1, ask.length); i += 40) for (const [state, o] of Object.entries(G.OTHERS)) out.push({ json: { ok: true, state, url: o.url(ask.slice(i, i + 40)) } });
return out;`;
const rank = `${setup}
// Puts the other states' answers together, then the rules rank everyone. Only shows companies nobody has seen yet.
const asked = $("Who's in the window?").all(), hits = [], quiet = new Set();
$input.all().forEach((i, n) => { const s = asked[n].json.state; if (Number(i.json.statusCode) === 200 && Array.isArray(i.json.body)) hits.push(...i.json.body.map(G.OTHERS[s].parse)); else quiet.add(R.stateName(s)); });
const today = new Date(Date.now() - 7 * 36e5).toISOString().slice(0, 10), rows = G.parseMissed($("Read Colorado").first().json.body), all = R.rank(rows, hits, today);
const memory = $getWorkflowStaticData("global"); memory.shown = memory.shown || {};
const still = new Set(rows.map((r) => r.entityid)); // anyone we've shown who left the missed list in time has most likely fixed it
for (const [id, s] of Object.entries(memory.shown)) if (!s.fixed && !still.has(id) && today <= s.last) s.fixed = today;
const fresh = all.filter((x) => x.tier === "call" && !memory.shown[x.id]);
const base = { today, quiet: [...quiet], total: all.filter((x) => x.tier !== "skip").length, calls: all.filter((x) => x.tier === "call").length };
const held = fresh.filter((x) => R.heldBack(x.id)), show = fresh.filter((x) => !R.heldBack(x.id)).slice(0, 10);
for (const x of held) memory.shown[x.id] = { last: x.last, held: true };
return show.length ? show.map((x) => ({ json: { ...base, held: held.length, account: x, ask: R.nice(x.name) } })) : [{ json: { ...base, held: held.length, account: null, ask: "nobody" } }];`;
const write = `${setup}${safe}
// HubSpot answers first. Customers and open deals come out. No answer means a person looks.
const picked = $("Rank everyone").all().map((i) => i.json), memory = $getWorkflowStaticData("global"), lines = [], first = picked[0]; let out = 0;
$input.all().forEach((i, n) => {
  const x = (picked[n] || {}).account; if (!x) return;
  const list = Array.isArray(i.json.results) ? i.json.results.map((c) => c.properties || {}) : null, mine = (list || []).filter((c) => R.clean(c.name) === R.clean(x.name)), stage = mine.map((c) => String(c.lifecyclestage || ""));
  if (stage.includes("customer") || stage.includes("opportunity")) { out += 1; return; }
  memory.shown[x.id] = { last: x.last, held: false };
  lines.push(\`*\${safe(R.nice(x.name))}\${x.size > 1 ? \` and \${x.size - 1} more\` : ""}* (\${x.days} days left, about $\${x.worth.toLocaleString("en-US")} a year)\\n\${safe(x.reasons.filter((r) => r[0] !== "note").map((r) => r[1]).join(" "))}\\n\${list ? "" : "_HubSpot didn't answer. Check for an owner first._\\n"}<https://www.sos.state.co.us/biz/BusinessEntityDetail.do?quitButtonDestination=BusinessEntityResults&nameTyp=ENT&masterFileId=\${x.id}&entityId2=\${x.id}&fileId=\${x.id}&srchTyp=ENTITY|Open the state record>\`);
});
const s = Object.values(memory.shown), count = (held) => { const g = s.filter((v) => Boolean(v.held) === held); return \`\${g.filter((v) => v.fixed).length} of \${g.length}\`; };
const text = [lines.length ? \`*\${lines.length} new to call today*\` : "*Nobody new to call today.* The registry was read and it's a real zero.", ...lines,
  first.quiet.length ? \`\${first.quiet.join(" and ")} didn't answer, so some companies may be ranked too low.\` : "", out ? \`\${out} left out: already a customer or in an open deal.\` : "",
  s.length ? \`Off the state's missed list in time: \${count(false)} we showed you, \${count(true)} we left alone.\` : ""].filter(Boolean).join("\\n\\n");
return [{ json: { text: text.slice(0, 3800) } }];`;
const clean = `${setup}
// One visit: a company name, the page they read, and whether they asked for a demo.
const b = $input.first().json.body || {}, page = Object.keys(R.PAGES).find((k) => String(b.path || "").replace(/^https?:\\/\\/(www\\.)?discern\\.com/i, "").split(/[?#]/)[0].replace(/\\/$/, "") === R.PAGES[k].path) || null;
const company = String(b.company || "").trim().slice(0, 160), asked = b.asked === true;
const q = company ? company.toUpperCase().replace(/'/g, "''") : "NOBODY AT ALL";
return [{ json: { company, page, asked, path: String(b.path || "").slice(0, 200), source: String(b.source || "unknown").slice(0, 80), at: new Date().toISOString(), url: "https://data.colorado.gov/resource/4ykn-tg5h.json?$select=entityname,entitystatus,agentorganizationname&$limit=20&$where=" + encodeURIComponent(\`upper(entityname)='\${q}'\`) } }];`;
const decide = `${setup}${safe}
const v = $("Clean the visit").first().json, co = $("Ask Colorado about them").first().json, hub = $input.first().json;
const rows = Array.isArray(co.body) ? co.body : [], row = rows.find((r) => r.entitystatus === "Noncompliant") || rows.find((r) => r.entitystatus === "Good Standing") || rows[0], a = R.agent(row && row.agentorganizationname);
const list = Array.isArray(hub.results) ? hub.results.map((c) => c.properties || {}) : null, customer = (list || []).some((c) => R.clean(c.name) === R.clean(v.company) && c.lifecyclestage === "customer");
const company = v.company ? { name: v.company, missed: Boolean(row && row.entitystatus === "Noncompliant"), agent: a.label, agentKey: a.known ? a.key : null } : null;
const r = R.route({ page: v.page, company, customer, asked: v.asked }), check = v.company && !list ? " HubSpot didn't answer, so check for an owner first." : "";
return [{ json: { company: v.company, page: v.path, source: v.source, at: v.at, who: r.who, when: r.when, why: r.why + check, tell: r.who === "Sales" || (r.who === "Customer success"), text: \`*\${safe(r.who)}, \${safe(r.when.toLowerCase())}: \${safe(v.company || "Someone new")}*\\n\${safe(r.why + check)}\\nCame from: \${safe(v.source)}\` } }];`;

const node = (name, type, typeVersion, x, y, parameters, more = {}) => ({ id: name.toLowerCase().replace(/[^a-z]+/g, "-"), name, type: `n8n-nodes-base.${type}`, typeVersion, position: [x * 220, y * 160], parameters, ...more });
const yes = (left) => ({ conditions: { options: { caseSensitive: true, leftValue: "", typeValidation: "strict" }, conditions: [{ id: "yes", leftValue: left, rightValue: "", operator: { type: "boolean", operation: "true", singleValue: true } }], combinator: "and" }, options: {} });
const read = (url) => ({ url, options: { timeout: 60000, response: { response: { fullResponse: true, neverError: true, responseFormat: "json" } } } });
const post = (url, body, more = {}) => ({ method: "POST", url, sendBody: true, specifyBody: "json", jsonBody: body, options: { timeout: 10000 }, ...more });
const retry = { retryOnFail: true, maxTries: 3, waitBetweenTries: 2000 }, soft = { ...retry, onError: "continueRegularOutput" };
const hub = (name) => post("https://api.hubapi.com/crm/v3/objects/companies/search", `={{ JSON.stringify({ query: ${name}, properties: ['name', 'domain', 'lifecyclestage'], limit: 20 }) }}`, { authentication: "predefinedCredentialType", nodeCredentialType: "hubspotAppToken" });
const channel = "https://hooks.slack.com/services/ADD-YOURS", say = post(channel, "={{ JSON.stringify({ text: $json.text }) }}");
const columns = ["company", "page", "source", "who", "when", "why", "at"];
const nodes = [
  node("Every weekday at 7", "scheduleTrigger", 1.2, 0, 0, { rule: { interval: [{ field: "cronExpression", expression: "0 7 * * 1-5" }] } }),
  node("Read Colorado", "httpRequest", 4.2, 1, 0, read(missedUrl), soft),
  node("Who's in the window?", "code", 2, 2, 0, { jsCode: find }),
  node("Did it run?", "if", 2, 3, 0, yes("={{ $json.ok }}")),
  node("Look in the other states", "httpRequest", 4.2, 4, 0, read("={{ $json.url }}"), soft),
  node("Rank everyone", "code", 2, 5, 0, { jsCode: rank }),
  node("Look them up in HubSpot", "httpRequest", 4.2, 6, 0, hub("$json.ask"), soft),
  node("Write the morning list", "code", 2, 7, 0, { jsCode: write }),
  node("Show sales", "httpRequest", 4.2, 8, 0, say, retry),
  node("Say it didn't run", "httpRequest", 4.2, 4, 1, say, { ...retry, executeOnce: true }),
  node("Someone read a page", "webhook", 2, 0, 3, { httpMethod: "POST", path: "visit", authentication: "headerAuth", responseMode: "onReceived", options: {} }, { webhookId: "sixty-days-visit" }),
  node("Clean the visit", "code", 2, 1, 3, { jsCode: clean }),
  node("Ask Colorado about them", "httpRequest", 4.2, 2, 3, read("={{ $json.url }}"), soft),
  node("Are they a customer?", "httpRequest", 4.2, 3, 3, hub("$('Clean the visit').first().json.company || 'nobody'"), soft),
  node("Who should know?", "code", 2, 4, 3, { jsCode: decide }),
  node("Make the log if it's missing", "dataTable", 1.1, 5, 3, { resource: "table", operation: "create", tableName: "discern_visits", columns: { column: columns.map((c) => ({ name: c, type: "string" })) }, options: { createIfNotExists: true } }),
  node("Save the visit", "dataTable", 1.1, 6, 3, { resource: "row", operation: "insert", dataTableId: { __rl: true, mode: "name", value: "discern_visits" }, columns: { mappingMode: "defineBelow", value: Object.fromEntries(columns.map((c) => [c, `={{ $("Who should know?").first().json.${c} }}`])), matchingColumns: [], schema: columns.map((id) => ({ id, displayName: id, required: false, defaultMatch: false, display: true, type: "string", canBeUsedToMatch: true })) }, options: {} }),
  node("Worth telling someone?", "if", 2, 7, 3, yes("={{ $('Who should know?').first().json.tell }}")),
  node("Tell them", "httpRequest", 4.2, 8, 3, post(channel, "={{ JSON.stringify({ text: $('Who should know?').first().json.text }) }}"), retry),
];
const link = {}, wire = (from, ...outs) => { link[from] = { main: outs.map((o) => o ? [{ node: o, type: "main", index: 0 }] : []) }; }, chain = (...n) => n.slice(1).forEach((to, i) => wire(n[i], to));
chain("Every weekday at 7", "Read Colorado", "Who's in the window?", "Did it run?"); wire("Did it run?", "Look in the other states", "Say it didn't run"); chain("Look in the other states", "Rank everyone", "Look them up in HubSpot", "Write the morning list", "Show sales");
chain("Someone read a page", "Clean the visit", "Ask Colorado about them", "Are they a customer?", "Who should know?", "Make the log if it's missing", "Save the visit", "Worth telling someone?", "Tell them");
const workflow = { name: "Sixty Days", nodes, connections: link, settings: { executionOrder: "v1", timezone: "America/Denver" }, active: false };
const text = JSON.stringify(workflow, null, 2) + "\n";
if (require.main === module) { fs.writeFileSync(path.join(__dirname, "sixty-days.json"), text); console.log("Wrote n8n/sixty-days.json"); }
module.exports = { text, workflow };
