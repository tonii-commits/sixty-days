// Every decision lives here. The page, the n8n workflow and the Claude tools all use this file, so they can't disagree.
(function (root) {
  const PRICE = 350; // Discern's list price per state registration, per year. Source: discern.com/pricing
  const DAY = 86400000;
  const clean = (s) => String(s ?? "").toUpperCase().replace(/&/g, " AND ").replace(/[.,'’"()]/g, "").replace(/[^A-Z0-9]+/g, " ").trim();
  const STATES = { ALABAMA: "AL", ALASKA: "AK", ARIZONA: "AZ", ARKANSAS: "AR", CALIFORNIA: "CA", COLORADO: "CO", CONNECTICUT: "CT", DELAWARE: "DE", FLORIDA: "FL", GEORGIA: "GA", HAWAII: "HI", IDAHO: "ID", ILLINOIS: "IL", INDIANA: "IN", IOWA: "IA", KANSAS: "KS", KENTUCKY: "KY", LOUISIANA: "LA", MAINE: "ME", MARYLAND: "MD", MASSACHUSETTS: "MA", MICHIGAN: "MI", MINNESOTA: "MN", MISSISSIPPI: "MS", MISSOURI: "MO", MONTANA: "MT", NEBRASKA: "NE", NEVADA: "NV", "NEW HAMPSHIRE": "NH", "NEW JERSEY": "NJ", "NEW MEXICO": "NM", "NEW YORK": "NY", "NORTH CAROLINA": "NC", "NORTH DAKOTA": "ND", OHIO: "OH", OKLAHOMA: "OK", OREGON: "OR", PENNSYLVANIA: "PA", "RHODE ISLAND": "RI", "SOUTH CAROLINA": "SC", "SOUTH DAKOTA": "SD", TENNESSEE: "TN", TEXAS: "TX", UTAH: "UT", VERMONT: "VT", VIRGINIA: "VA", WASHINGTON: "WA", "WEST VIRGINIA": "WV", WISCONSIN: "WI", WYOMING: "WY" };
  const NAMES = Object.fromEntries(Object.entries(STATES).map(([n, c]) => [c, n.toLowerCase().replace(/\b\w/g, (x) => x.toUpperCase())]));
  const home = (s) => { const c = clean(s); return STATES[c] || c || null; };
  const stateName = (c) => NAMES[c] || c;

  // 1. One agent, many spellings.
  const AGENTS = [
    ["discern", "Discern", /^DISCERN REGISTERED AGENT/], ["ct", "CT Corporation", /^C ?T CORPORATION|^CT CORP/], ["csc", "CSC", /^CORPORATION SERVICE CO|^CSC /],
    ["nra", "National Registered Agents", /^NATIONAL REGISTERED AGENTS/], ["rasi", "Registered Agent Solutions", /^REGISTERED AGENT SOLUTIONS/], ["cogency", "Cogency Global", /^COGENCY GLOBAL/],
    ["capitol", "Capitol Corporate Services", /^CAPITOL CORPORATE/], ["creations", "Corporate Creations", /^CORPORATE CREATIONS/], ["incorp", "InCorp", /^INCORP SERVICES/],
    ["northwest", "Northwest", /^NORTHWEST REGISTERED AGENT/], ["rai", "Registered Agents Inc", /^REGISTERED AGENTS INC/], ["cra", "Colorado Registered Agents", /^COLORADO REGISTERED AGENTS? /],
    ["paracorp", "Paracorp", /^PARACORP/], ["bizfilings", "Business Filings", /^BUSINESS FILINGS/], ["legalinc", "Legalinc", /^LEGALINC/], ["vcorp", "Vcorp", /^VCORP/], ["unitedagent", "United Agent Group", /^UNITED AGENT GROUP/],
  ];
  function agent(name) {
    if (!name || name === "-") return { key: null, label: "No company listed", known: false };
    const hit = AGENTS.find(([, , re]) => re.test(clean(name) + " "));
    return hit ? { key: hit[0], label: hit[1], known: true } : { key: clean(name), label: "A smaller agent, or itself", known: false };
  }

  // 2. How long they have. Colorado: the report is due two months after the report month ends, then there are two more months before "Delinquent".
  const monthEnd = (y, m) => new Date(Date.UTC(y, m + 1, 0));
  const day = (d) => { const x = d instanceof Date ? d : new Date(`${String(d).slice(0, 10)}T00:00:00Z`); return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate())); };
  const iso = (d) => d.toISOString().slice(0, 10);
  function timeLeft(row, today) {
    if (row.status !== "Noncompliant") return { open: false, why: `The state shows it as ${row.status || "unknown"}, so there's no missed report to fix.` };
    if (!/^\d{4}-\d{2}-\d{2}/.test(row.formed || "")) return { open: false, why: "There's no registration date, so the report month is unknown. Open the record." };
    const t = day(today), m = Number(row.formed.slice(5, 7)) - 1;
    for (const y of [t.getUTCFullYear(), t.getUTCFullYear() - 1]) {
      const due = monthEnd(y, m + 2), last = monthEnd(y, m + 4);
      if (t > due && t <= last) return { open: true, month: m, due: iso(due), last: iso(last), days: Math.round((last - t) / DAY) };
    }
    return { open: false, why: "The timing doesn't fit a missed report. It may have no registered agent, or a different report month. Open the record." };
  }

  // 3. Which companies are really one buyer. A shared address isn't enough: thousands of companies use the same mail drops.
  const MAIL_DROPS = /30 N GOULD|1309 COFFEEN|251 LITTLE FALLS|1209 (N )?ORANGE|8 THE GREEN|16192 COASTAL|1500 N GRANT|1942 BROADWAY|2590 WELTON|548 MARKET|2261 MARKET|5900 BALCONES|17350 STATE HIGHWAY 249|131 CONTINENTAL|7901 4TH ST|1624 MARKET|1312 17TH|PMB/;
  const DULL = new Set("THE A AN AND OF LLC INC CORP CORPORATION COMPANY CO LTD LP LLP HOLDINGS GROUP SERVICES MANAGEMENT PROPERTIES INVESTMENTS CAPITAL PARTNERS AMERICAN NATIONAL COLORADO DENVER US USA NORTH SOUTH EAST WEST FIRST NEW".split(" "));
  const words = (n) => clean(n).split(" ").filter((w) => w.length > 1 && !DULL.has(w));
  function ownerKey(address, city, state) {
    const a = clean(address);
    if (!a || MAIL_DROPS.test(a)) return null;
    return [a.replace(/\b(STREET|ST)\b/g, "ST").replace(/\b(AVENUE|AVE)\b/g, "AVE").replace(/\b(ROAD|RD)\b/g, "RD").replace(/\b(SUITE|STE|UNIT)\b/g, "STE").replace(/\b(BOULEVARD|BLVD)\b/g, "BLVD"), clean(city), home(state)].join("|");
  }
  const sameBuyer = (a, b) => { const x = agent(a.agent), y = agent(b.agent); if (x.key && x.known && x.key === y.key) return true; const w = new Set(words(a.entityname)); return words(b.entityname).some((v) => w.has(v)); };
  function accounts(rows) {
    const byOwner = new Map(), out = [];
    for (const r of rows) {
      const list = r.owner ? byOwner.get(r.owner) || [] : [];
      const hit = list.find((g) => sameBuyer(g.companies[0], r));
      if (hit) { hit.companies.push(r); continue; }
      const g = { id: r.entityid, companies: [r] }; out.push(g);
      if (r.owner) byOwner.set(r.owner, [...list, g]);
    }
    return out;
  }

  // 4. Are they still in business somewhere else? A name match alone proves nothing, so the home state has to match too.
  function elsewhere(row, hits) {
    const mine = home(row.home), found = hits.filter((h) => h.state !== "CO" && clean(h.name) === clean(row.entityname)), out = [];
    for (const st of [...new Set(found.map((h) => h.state))]) {
      const here = found.filter((h) => h.state === st).map((h) => {
        const active = /^active/i.test(h.status), theirs = home(h.home), match = theirs ? theirs === mine : st === mine ? true : null;
        return { state: st, active, late: active && /past due/i.test(h.status), match, home: theirs };
      }).sort((a, b) => (b.match === true) - (a.match === true) || (a.match === false) - (b.match === false) || b.active - a.active);
      out.push(here[0]);
    }
    return out;
  }

  // 5. Who to call first, with the reasons.
  function rate(acct, hits, today) {
    const first = acct.companies[0], size = acct.companies.length, a = agent(first.agent), left = acct.companies.map((c) => timeLeft(c, today)).filter((x) => x.open).sort((x, y) => x.days - y.days)[0];
    const base = { id: acct.id, name: first.entityname, size, companies: acct.companies.map((c) => ({ id: c.entityid, name: c.entityname })), agent: a.label, agentKey: a.known ? a.key : null, city: first.city, state: first.state, home: home(first.home) };
    if (a.key === "discern") return { ...base, tier: "skip", points: 0, reasons: [["stop", "Discern is already their agent. This goes to customer success."]], seen: [], proven: [] };
    if (!left) return { ...base, tier: "skip", points: 0, reasons: [["stop", timeLeft(first, today).why]], seen: [], proven: [] };
    const seen = acct.companies.flatMap((c) => elsewhere(c, hits).map((e) => ({ ...e, company: c.entityname }))), reasons = []; let points = 0;
    const add = (n, text) => { points += n; reasons.push([n > 0 ? "plus" : n < 0 ? "minus" : "note", text]); };
    const proven = seen.filter((e) => e.active && e.match === true), states = [...new Set(proven.map((e) => e.state))].sort((a, b) => stateName(a).localeCompare(stateName(b))), late = proven.filter((e) => e.late), gone = seen.filter((e) => !e.active && e.match !== false && !proven.some((p) => p.state === e.state)), clash = seen.filter((e) => e.match === false), unsure = seen.filter((e) => e.active && e.match === null);
    if (states.length) add(3 + Math.min(states.length - 1, 2), `Active in ${list(states.map(stateName))}, with the same home state on file. So it probably hasn't closed.`);
    if (late.length) add(3, `Also late in ${list([...new Set(late.map((e) => stateName(e.state)))])}. That's two states, so it isn't a one-off.`);
    if (size > 1) add(size > 2 ? 3 : 2, `${size} companies at one address all missed a report. That's likely one buyer.`);
    if (a.known) add(1, `${a.label} is the agent on file, so there's something to switch from.`);
    if (left.days >= 14) add(1, "There's still time to help before the status gets worse.");
    if (gone.length) add(-2, `It withdrew from ${list([...new Set(gone.map((e) => stateName(e.state)))])}. It may be closing down.`);
    if (unsure.length) add(0, `${list([...new Set(unsure.map((e) => stateName(e.state)))])} shows an active company with this name but no home state, so it isn't counted.`);
    if (clash.length) add(0, `${list([...new Set(clash.map((e) => stateName(e.state)))])} has the same name with a different home state (${[...new Set(clash.map((e) => e.home))].join(", ")}). A person should check it.`);
    if (!states.length) reasons.push(["note", "No other state we checked shows it as active. A late report often just means a company closed."]);
    const tier = states.length && points >= 5 ? "call" : states.length || size > 1 || unsure.length || clash.length ? "check" : "leave";
    const registrations = size + new Set(proven.map((e) => e.state + e.company)).size;
    return { ...base, missed: true, tier, points, reasons, seen, proven: states, late: [...new Set(late.map((e) => e.state))], days: left.days, last: left.last, due: left.due, registrations, worth: registrations * PRICE };
  }
  const ORDER = { call: 0, check: 1, leave: 2, skip: 3 };
  const rank = (rows, hits, today) => accounts(rows).map((a) => rate(a, hits, today)).sort((x, y) => ORDER[x.tier] - ORDER[y.tier] || y.points - x.points || x.days - y.days || y.worth - x.worth || x.name.localeCompare(y.name));
  const list = (a) => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
  const nice = (n) => { // SHOUTED names read badly in a letter
    if (n !== n.toUpperCase()) return n;
    const LOWER = /^(INC|AND|THE|OF|CO|LTD|FOR|NEW|ALL|BY|TO|IN|AT|ONE|BIG|RED|OIL|GAS|AIR|CAR|ART|SUN|TOP|BOX|PET|LAW|MY|SEA|SKY|HOT|FUN|DAY)$/, KEEP = /^(LLLP|CISO|PPMX)$/;
    return n.replace(/[A-Z0-9&'’-]+/g, (w) => KEEP.test(w) || (w.length <= 3 && !LOWER.test(w)) ? w : w[0] + w.slice(1).toLowerCase());
  };

  // 6. The email. Colorado has a law about offers to file with the Secretary of State for a fee, so the draft follows it and the check holds anything that breaks it.
  // A list of banned words always leaks. So only approved wording passes by itself, and any new sentence goes to a person.
  const NOTICE = "This is an advertisement. This offer is not being made by, or on behalf of, any government agency. You are not required to make any payment or take any other action in response to this offer.";
  const FILE_LINK = "https://www.coloradosos.gov/pubs/business/main.html";
  function draft(x) {
    const others = list((x.proven || []).filter((s) => s !== "CO").map(stateName)), more = x.size > 1 ? `${nice(x.name)} and ${x.size - 1} related ${x.size === 2 ? "company" : "companies"}` : nice(x.name);
    return `${NOTICE}\n\nHi [first name],\n\nColorado's public site shows ${more} as noncompliant. You can fix that yourself with the state, and you don't need us for it: ${FILE_LINK}\n\nI'm writing because ${others ? `you're also registered in ${others}` : "when a company is in several states, these are easy to lose track of"}. Discern files the reports and is the registered agent, so every state sits in one place.\n\nWho keeps track of this for you today?\n\n[Your name], Discern\n[Street address]`;
  }
  const phone = (x) => `Hi, I'm with Discern. We're a registered agent, not the state. Colorado's public site shows ${x.size > 1 ? `${nice(x.name)} and ${x.size - 1} related ${x.size === 2 ? "company" : "companies"}` : nice(x.name)} as noncompliant, and you can fix that yourself on their site.${x.proven?.filter((s) => s !== "CO").length ? ` I called because I also see you in ${list(x.proven.filter((s) => s !== "CO").map(stateName))}.` : ""} Who keeps track of all that today?`;
  function checkMessage(text, x) {
    const t = String(text ?? "").replace(/[’‘]/g, "'"), c = clean(t), body = t.replace(new RegExp(NOTICE.slice(0, 22) + "[\\s\\S]*?this offer\\.", "i"), ""), out = [];
    // A company's own name can hold any word: "Risk Management", "Urgent Care", "Texas Oil". Set it aside before the word rules run.
    const own = x ? [x.name, ...(x.companies || []).map((k) => k.name)].flatMap((k) => [k, nice(k)]).map((k) => String(k).replace(/[’‘]/g, "'")).sort((a, b) => b.length - a.length) : [];
    const said = own.reduce((b, k) => b.split(k).join("the company"), body);
    const need = (ok, kind, say) => { if (!ok) out.push({ kind, say }); };
    need(c.startsWith(clean(NOTICE)), "law", "Start with the state's notice, word for word. It has to be the first thing they read.");
    need(/(coloradosos\.gov|sos\.state\.co\.us)/i.test(t), "law", "Say where they can file it themselves, with the state's link.");
    need(/\[street address\]|\b\d{1,6}\s+(\w+\s+){1,3}(st|street|ave|avenue|rd|road|blvd|dr|drive|way|ln|suite|ste)\b/i.test(t), "law", "Add your name and a street address.");
    need(!/\b(deadline|due (date|by|on)|days? (left|to|remaining)|within \d+|(before|by|until) (the )?(end|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|mon\w*day|tuesday|wednesday|thursday|friday)|expires?|time is (running|short)|asap|sixty days|(one|two|three|a few) weeks?|this (week|month|friday)|tonight|tomorrow|last chance|don't wait|end of (the )?(week|month|year))\b|\b\d+ days?\b|\b\d{1,2}\/\d{1,2}\b/i.test(said), "law", "Take out the deadline. The date tells you who to call first. It can't go in the message.");
    need(!/\b(must|required to|requires you|have to file|legally|state of colorado (notice|office)|final notice|official notice|official message|failure to|need to file|you owe|past due|the state is asking|compliance (department|division|unit|notice)|invoice|amount due|remit|your state filing (office|unit))\b/i.test(said), "law", "This reads like it came from the state, or like they have to act. Reword it.");
    need(!/\b(shut ?down|dissolv\w+|lose (your|the) (name|business|company)|penalt\w+|lawsuit|sued|fines|fined|risk|urgent|act fast|immediately|act now|revoke\w*|cancel\w*|delinquen\w*|breaking the law|consequences|serious)\b/i.test(said), "tone", "Take out the scare words.");
    need(!/\b(dropped the ball|failed you|let you down|your (agent|registered agent|provider) (missed|failed|forgot|didn'?t|isn'?t)|because of (ct|csc|cogency|northwest|incorp)|(ct|csc|cogency|northwest|incorp|corporation) (missed|failed|forgot|should have))\b/i.test(said), "facts", "Don't blame their agent. The record doesn't say whose job the report was.");
    if (x) {
      const shown = new Set([...(x.proven || []), x.home, x.state, "CO"].filter(Boolean)), named = Object.entries(STATES).filter(([n]) => new RegExp(`\\b${n}\\b`, "i").test(said)).map(([, code]) => code).filter((code) => !shown.has(code) && !(code === "VA" && /west virginia/i.test(said)));
      need(!named.length, "facts", `${list(named.map(stateName))} isn't proven for this company. Take it out.`);
      need(c.includes(clean(x.name).split(" ").slice(0, 2).join(" ")), "facts", "Name the company the record is about.");
    }
    const n = body.replace(/https?:\S+/g, "").trim().split(/\s+/).filter(Boolean).length, q = (said.replace(/https?:\S+/g, "").match(/\?/g) || []).length;
    need(n <= 110, "tone", `It's ${n} words without the notice. Keep it under 110.`);
    need(q === 1, "tone", q ? "Ask one question, not several." : "End with one easy question.");
    const fresh = newLines(body, x);
    return { ok: !out.length && !fresh.length, state: out.length ? "hold" : fresh.length ? "read" : "pass", words: n, problems: out, fresh };
  }
  // Sentences nobody has approved yet. A greeting, a name line and an address line can change freely.
  const sentences = (s) => s.replace(/https?:\S+/g, "").replace(/\b(Inc|Co|Corp|Ltd|L\.L\.C|L\.P|P\.C)\.(?=[\s,])/gi, "$1").split(/\n+|(?<=[.?!:])\s+/).map(clean).filter(Boolean);
  function newLines(body, x) {
    const any = { name: "the company", size: 1, proven: [] }, known = new Set(sentences(draft(x || any).replace(NOTICE, "")));
    const parts = body.replace(/https?:\S+/g, "").replace(/\b(Inc|Co|Corp|Ltd|L\.L\.C|L\.P|P\.C)\.(?=[\s,])/gi, "$1").split(/\n+|(?<=[.?!:])\s+/).map((s) => s.trim()).filter((s) => clean(s));
    return parts.filter((s) => !known.has(clean(s)) && !/^hi [\p{L}'’\- ]{1,30},?$/iu.test(s) && !/^[\p{L}'’\-. ]{2,40}, Discern$/iu.test(s) && !/^\d{1,6} [\w .,#\-]{5,90}$/.test(s));
  }

  // 7. Sending. Reads a domain's public email records, plans the ramp and says when to stop.
  function checkDomain(d) {
    const spf = (d.txt || []).filter((t) => /^v=spf1/i.test(t)), dm = (d.dmarc || []).find((t) => /^v=DMARC1/i.test(t)), p = dm && (dm.match(/\bp=(\w+)/i) || [])[1]?.toLowerCase(), senders = spf.length ? [...spf[0].matchAll(/include:(\S+)/g)].map((m) => m[1]) : [], google = (d.mx || []).some((m) => /google/i.test(m));
    const checks = [
      { name: "Who's allowed to send (SPF)", ok: spf.length === 1, say: spf.length > 1 ? "There are two SPF records. Mail servers treat that as broken." : spf.length ? (senders.length ? `${list(senders.map((s) => /google/.test(s) ? "Google" : s))} ${senders.length === 1 ? "is the only sender" : "are the only senders"} on the list.` : "There's a record, but it names no outside sender.") : "There's no record. Anyone can claim to be this domain." },
      { name: "Signed mail (DKIM)", ok: (d.dkim || []).some((k) => /p=\w/.test(k)) ? true : null, say: (d.dkim || []).some((k) => /p=\w/.test(k)) ? "Google's signing key is in place." : "No Google key was found. It may be signed another way, so ask whoever runs it." },
      { name: "What happens to fakes (DMARC)", ok: p === "quarantine" || p === "reject" ? true : p === "none" ? null : false, say: !p ? "There's no policy. Gmail asks big senders for one." : p === "none" ? "It only watches. Fakes still get through." : p === "reject" ? "Fakes are refused." : "Fakes go to spam." },
      { name: "Reports", ok: Boolean(dm && /rua=/i.test(dm)), say: dm && /rua=/i.test(dm) ? "Someone is getting the reports." : "Nobody gets a report when mail fails." },
    ];
    const strict = p === "quarantine" || p === "reject", bad = checks.some((c) => c.ok === false);
    return { domain: d.domain, checks, senders, google, advice: bad ? "Fix the red lines before anything is sent from here." : strict && senders.length ? `It's set up right. That also means mail from a new sending tool can land in spam until it's added. Keep cold email on separate domains, so a bad week never touches ${d.domain}.` : `Good enough to start. Keep cold email on separate domains, so a bad week never touches ${d.domain}.` };
  }
  const RAMP = [5, 10, 15, 25];
  function plan({ people, touches = 3, perBox = 25, days = 20 }) {
    const perDay = Math.ceil(people * touches / days), boxes = Math.max(1, Math.ceil(perDay / perBox)), domains = Math.ceil(boxes / 2);
    const ramp = RAMP.map((n, i) => ({ week: i + 1, perBox: Math.min(n, perBox), total: Math.min(n, perBox) * boxes }));
    return { emails: people * touches, perDay, boxes, domains, ramp, firstMonth: ramp.reduce((s, r) => s + r.total * 5, 0) };
  }
  function health({ sent = 0, bounced = 0, spamRate = 0 }) {
    const b = sent ? bounced / sent : 0;
    if (spamRate >= 0.3) return { state: "stop", say: "Stop today. Gmail stops helping senders at 0.3% spam reports." };
    if (sent >= 50 && b >= 0.03) return { state: "stop", say: `Stop and clean the list. ${(b * 100).toFixed(1)}% bounced.` };
    if (spamRate >= 0.1) return { state: "slow", say: "Cut the volume in half and fix the message. Gmail wants this under 0.1%." };
    if (sent < 200) return { state: "wait", say: "Too few sent to judge. Hold the volume where it is." };
    return { state: "go", say: "Healthy. Go up one step next week, not two." };
  }

  // 8. People already on the website. What they read, matched with what the state shows.
  const PAGES = {
    compare: { label: "Cogency Global vs Discern", path: "/resources/cogency-global-vs-discern", about: "cogency" },
    pricing: { label: "Pricing", path: "/pricing" },
    fix: { label: "The Shibumi story: two reinstatements in a day", path: "/resources/shibumi" },
    foreign: { label: "Foreign registrations", path: "/product/foreign-registrations" },
    delaware: { label: "Delaware tax filing", path: "/product/delaware-tax-filing" },
    careers: { label: "Work at Discern", path: "/about/careers" },
  };
  function route({ page, company = null, customer = false, asked = false }) {
    const p = PAGES[page]; if (!p) return { who: "Nobody", when: "Hold", why: "That page isn't on the list yet. Add it before anything is sent." };
    if (page === "careers") return { who: "Nobody", when: "Never", why: "They're looking for a job, not an agent." };
    if (customer) return { who: "Customer success", when: "Today", why: "They're already a customer. Sales stays out of it." };
    if (asked) return { who: "Sales", when: "Within 5 minutes", why: "They asked for a demo. Everything else waits." };
    if (!company) return { who: "Nobody", when: "Hold", why: "We don't know who this is. Save the page they read and don't guess." };
    const late = Boolean(company.missed);
    if (p.about && company.agentKey === p.about) return { who: "Sales", when: "Today", why: `They're reading about ${company.agent}, and that's the agent on their record.` };
    if (late && ["pricing", "fix", "compare"].includes(page)) return { who: "Sales", when: "Today", why: `They read "${p.label}" and Colorado shows a missed report. Two signs, not one.` };
    if (late) return { who: "Sales", when: "This week", why: "The missed report is real, but this page is early reading. Send something useful first." };
    if (page === "pricing" || page === "compare") return { who: "Sales", when: "This week", why: "They're comparing. There's no missed report, so lead with the other states." };
    return { who: "Email list", when: "Next issue", why: "They're learning. One page isn't a reason to call." };
  }
  // One in five is left alone on purpose. Plenty of companies fix a late report by themselves, and we shouldn't take credit for them.
  const heldBack = (id) => [...String(id)].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9973, 7) % 5 === 0;

  const api = { PRICE, NOTICE, FILE_LINK, PAGES, RAMP, clean, home, stateName, agent, timeLeft, ownerKey, accounts, elsewhere, rate, rank, nice, list, draft, phone, checkMessage, checkDomain, plan, health, route, heldBack };
  if (typeof module !== "undefined") module.exports = api; else root.RULES = api;
})(this);
