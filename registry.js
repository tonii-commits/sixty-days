// Reads four free public registries. No key, no login. It only asks for company records and never for a person's name.
(function (root) {
  const R = typeof module !== "undefined" ? require("./rules.js") : root.RULES;
  const TYPES = ["FLLC", "FPC", "FNC", "FLP", "FO", "FLLP", "FLLLP", "FCOOP", "FLPA", "FLCA"]; // out-of-state companies
  const url = (base, q) => `${base}?${Object.entries(q).map(([k, v]) => `$${k}=${encodeURIComponent(v)}`).join("&")}`;
  const quote = (s) => `'${String(s).toUpperCase().replace(/'/g, "''")}'`;
  const missedUrl = () => url("https://data.colorado.gov/resource/4ykn-tg5h.json", {
    select: "entityid,entityname,entitystatus,jurisdictonofformation,principaladdress1,principalcity,principalstate,agentorganizationname,entityformdate",
    where: `entitystatus='Noncompliant' and entitytype in(${TYPES.map((t) => `'${t}'`).join(",")})`, order: "entityid", limit: 5000,
  });
  const parseMissed = (rows) => rows.map((r) => ({ entityid: String(r.entityid), entityname: r.entityname || "", status: r.entitystatus, home: r.jurisdictonofformation || "", city: r.principalcity || "", state: r.principalstate || "", agent: r.agentorganizationname || "", formed: (r.entityformdate || "").slice(0, 10), owner: R.ownerKey(r.principaladdress1, r.principalcity, r.principalstate) }));
  const names = (list) => [...new Set(list.flatMap((n) => [quote(n), quote(n.replace(/,/g, ""))]))].join(",");
  const OTHERS = {
    NY: { url: (l) => url("https://data.ny.gov/resource/n9v6-gdp6.json", { select: "current_entity_name,jurisdiction", where: `current_entity_name in(${names(l)})`, limit: 1000 }), parse: (r) => ({ state: "NY", name: r.current_entity_name, home: r.jurisdiction || "", status: "Active" }) },
    CT: { url: (l) => url("https://data.ct.gov/resource/n7gp-d28j.json", { select: "name,status,sub_status,formation_place", where: `upper(name) in(${names(l)})`, limit: 1000 }), parse: (r) => ({ state: "CT", name: r.name, home: r.formation_place || "", status: [r.status, /past due/i.test(r.sub_status || "") ? "annual report past due" : ""].filter(Boolean).join(", ") }) },
    OR: { url: (l) => url("https://data.oregon.gov/resource/tckn-sxa6.json", { select: "distinct business_name,jurisdiction", where: `upper(business_name) in(${names(l)})`, limit: 1000 }), parse: (r) => ({ state: "OR", name: r.business_name, home: r.jurisdiction || "", status: "Active" }) },
  };
  const get = async (f, u) => { const r = await f(u); if (!r.ok) throw new Error(`The registry answered ${r.status}`); const j = await r.json(); if (!Array.isArray(j)) throw new Error("The registry sent something unexpected"); return j; };
  const missed = async (f) => parseMissed(await get(f, missedUrl()));
  async function others(f, list, onStep = () => {}) {
    const hits = [], failed = new Set(), size = 40;
    for (let i = 0; i < list.length; i += size) {
      const part = list.slice(i, i + size);
      await Promise.all(Object.entries(OTHERS).map(async ([s, o]) => { try { hits.push(...(await get(f, o.url(part))).map(o.parse)); } catch { failed.add(s); } }));
      onStep(Math.min(i + size, list.length), list.length, hits);
    }
    return { hits, failed: [...failed] };
  }
  const api = { TYPES, missedUrl, parseMissed, OTHERS, missed, others };
  if (typeof module !== "undefined") module.exports = api; else root.REGISTRY = api;
})(this);
