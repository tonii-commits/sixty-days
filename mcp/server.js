#!/usr/bin/env node
// Gives Claude the same answers as the page. Speaks MCP over stdin and stdout. Read-only: it can't send a message or change a record.
const D = require("../data.js"), R = require("../rules.js"), G = require("../registry.js");
const str = (d) => ({ type: "string", description: d }), num = (d) => ({ type: "number", description: d });
const TOOLS = [
  { name: "who_missed_a_report", description: "Out-of-state companies in Colorado that missed a report and still have time to fix it, ranked, with the reasons. Reads the live registries, or the saved copy if they don't answer.", inputSchema: { type: "object", properties: { agent: str("Only companies using this registered agent, such as CT or Cogency."), limit: num("How many to return. 15 if left out.") } }, open: true },
  { name: "check_message", description: "Check an email before a person sends it. Holds it if it breaks Colorado's rules for offers to file with the state, blames their agent, uses scare words, or names a state that isn't proven.", inputSchema: { type: "object", properties: { text: str("The whole email."), company: str("The company's name, if it's on the saved list.") }, required: ["text"] } },
  { name: "check_domain", description: "Read a domain's public email records and say what to fix before anything is sent.", inputSchema: { type: "object", properties: { domain: str("Such as example.com") }, required: ["domain"] }, open: true },
  { name: "plan_sending", description: "How many mailboxes and domains a campaign needs, and how to ramp up. The numbers are a starting point, not a rule.", inputSchema: { type: "object", properties: { people: num("People to email in a month."), touches: num("Emails each. 3 if left out.") }, required: ["people"] } },
  { name: "route_visitor", description: "Who should follow up with someone who read a page on the website, and how fast.", inputSchema: { type: "object", properties: { page: { type: "string", enum: Object.keys(R.PAGES) }, company: str("The company, if you know it."), missed_report: { type: "boolean" }, agent: str("Their registered agent, as the state writes it."), customer: { type: "boolean" }, asked_for_demo: { type: "boolean" } }, required: ["page"] } },
].map(({ open, ...t }) => ({ ...t, annotations: { readOnlyHint: true, openWorldHint: Boolean(open) } }));
const text = (v, name, max) => { if (typeof v !== "string" || !v.trim() || v.length > max) throw new Error(`Send ${name} as text, up to ${max.toLocaleString("en-US")} characters.`); return v.trim(); };
const today = () => new Date(Date.now() - 7 * 36e5).toISOString().slice(0, 10);
const get = (u) => fetch(u, { signal: AbortSignal.timeout(20000) });
async function live(f = get) {
  try {
    const rows = await G.missed(f), t = today(), open = rows.filter((r) => R.timeLeft(r, t).open);
    const names = R.accounts(open).filter((a) => R.agent(a.companies[0].agent).known || a.companies.length > 1).flatMap((a) => a.companies.map((c) => c.entityname));
    const { hits, failed } = await G.others(f, [...new Set(names)]);
    return { from: `Live registries, ${t}`, didNotAnswer: failed.map(R.stateName), list: R.rank(open, hits, t) };
  } catch { return { from: `Saved copy from ${D.SAVED_ON}. The live registry didn't answer.`, didNotAnswer: [], list: R.rank(D.ROWS, D.ELSEWHERE, D.SAVED_ON) }; }
}
async function call(name, a = {}, f = get) {
  if (name === "who_missed_a_report") {
    const { list, ...rest } = await live(f), want = a.agent ? R.agent(a.agent).key : null, q = a.agent ? R.clean(a.agent) : "";
    const hit = list.filter((x) => x.tier !== "skip" && (!a.agent || x.agentKey === want || R.clean(x.agent).startsWith(q)));
    return { ...rest, total: hit.length, companies: hit.slice(0, Math.min(50, Math.max(1, Math.trunc(a.limit) || 15))).map((x) => ({ name: x.name, related: x.size - 1, order: { call: "Call first", check: "Check first", leave: "Leave it" }[x.tier], daysLeft: x.days, agent: x.agent, provenIn: x.proven.map(R.stateName), why: x.reasons.map((r) => r[1]), yearlyAtListPrice: x.worth, record: `https://data.colorado.gov/resource/4ykn-tg5h.json?entityid=${x.id}` })), note: "The days left are for deciding who to call first. Colorado's rules keep deadlines out of the message." };
  }
  if (name === "check_message") {
    const x = a.company ? R.rank(D.ROWS, D.ELSEWHERE, D.SAVED_ON).find((y) => y.companies.some((c) => R.clean(c.name) === R.clean(a.company))) : null;
    if (a.company && !x) return { ...R.checkMessage(text(a.text, "the email", 6000)), note: "That company isn't in the saved copy, so its facts weren't checked." };
    return R.checkMessage(text(a.text, "the email", 6000), x);
  }
  if (name === "check_domain") {
    const d = text(a.domain, "the domain", 200).toLowerCase(); if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(d)) throw new Error("Send a plain domain, such as example.com.");
    const look = async (n, type) => { const r = await f(`https://dns.google/resolve?name=${encodeURIComponent(n)}&type=${type}`); if (!r.ok) throw new Error("The DNS lookup didn't answer."); return ((await r.json()).Answer || []).map((x) => String(x.data).replace(/^"|"$/g, "").replace(/" "/g, "")); };
    const [mx, txt, dmarc, dkim] = await Promise.all([look(d, "MX"), look(d, "TXT"), look(`_dmarc.${d}`, "TXT"), look(`google._domainkey.${d}`, "TXT")]);
    return R.checkDomain({ domain: d, mx, txt, dmarc, dkim });
  }
  if (name === "plan_sending") { const n = Number(a.people); if (!(n > 0 && n <= 100000)) throw new Error("Send a number of people between 1 and 100,000."); return { ...R.plan({ people: n, touches: Math.min(6, Math.max(1, Math.trunc(a.touches) || 3)) }), note: "25 a day per mailbox and two mailboxes per domain are starting points. Change them once you have your own numbers." }; }
  if (name === "route_visitor") { const g = R.agent(a.agent); return R.route({ page: a.page, company: a.company ? { name: a.company, missed: a.missed_report === true, agent: g.label, agentKey: g.known ? g.key : null } : null, customer: a.customer === true, asked: a.asked_for_demo === true }); }
  throw new Error(`Unknown tool: ${name}`);
}
async function handle(m, f) {
  const ok = (result) => ({ jsonrpc: "2.0", id: m.id, result });
  if (m.id === undefined) return null;
  if (m.method === "initialize") return ok({ protocolVersion: m.params?.protocolVersion ?? "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "sixty-days", version: "1.0.0" } });
  if (m.method === "ping") return ok({});
  if (m.method === "tools/list") return ok({ tools: TOOLS });
  if (m.method === "tools/call") { try { return ok({ content: [{ type: "text", text: JSON.stringify(await call(m.params?.name, m.params?.arguments, f), null, 2) }] }); } catch (e) { return ok({ content: [{ type: "text", text: e.message }], isError: true }); } }
  return { jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "Method not found" } };
}
if (require.main === module) require("node:readline").createInterface({ input: process.stdin }).on("line", async (l) => {
  if (!l.trim()) return;
  let m; try { m = JSON.parse(l); } catch { process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n"); return; }
  const r = await handle(m); if (r) process.stdout.write(JSON.stringify(r) + "\n");
});
module.exports = { handle };
