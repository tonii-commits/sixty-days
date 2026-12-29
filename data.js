// A saved copy of real public records, read on December 28, 2026. The page uses it only when the live registries can't be reached.
// No person's name or street address is kept. "owner" is a number we gave to companies that share one address, so the address itself stays out.
(function (root) {
  const SAVED_ON = "2026-12-28";
  // id | name | registered agent on file | city | state | home state | formed or registered | shared address
  const ROWS = `
20191632335|Everdays, Inc.|C T CORPORATION SYSTEM|Birmingham|MI|DE|2019-08-05|
19871532876|HUGUS INVESTMENT COMPANY, INC.|C T CORPORATION SYSTEM|Tyler|TX|TX|1983-08-03|
19931082904|Marsh Private Client Life Insurance Services, Inc.|C T CORPORATION SYSTEM|New York|NY|CA|1993-08-12|
19951107406|National General Motor Club, Inc.|CORPORATION SERVICE COMPANY|Winston Salem|NC|NC|1995-08-28|
19961114076|SOUTHWEST HAZARD CONTROL, INC.|C T Corporation System|Tucson|AZ|AZ|1996-08-30|
19971133229|HADDOCK CORPORATION|C T Corporation System|Bel Aire|KS|KS|1997-08-20|
19981150695|AHERN RENTALS, INC.|INCORP SERVICES, INC.|Henderson|NV|NV|1998-08-19|
20191637061|Coherent Aerospace & Defense, Inc.|CORPORATION SERVICE COMPANY|Murrieta|CA|CA|2019-08-07|
20101458077|Bell Lumber & Pole Company|C T CORPORATION SYSTEM|Saint Paul|MN|Minnesota|2010-08-16|A1
20101460405|Bell Timber, Inc.|C T CORPORATION SYSTEM|Saint Paul|MN|Minnesota|2010-08-17|A1
20111442309|Colin Construction Company, Inc.|INCORP SERVICES, INC.|Auburn|CA|CA|2011-08-02|
20141503320|Propel PEO, Inc.|CORPORATE CREATIONS NETWORK INC.|Greenville|SC|SC|2014-08-21|
20151518393|Insurance Specialists, Inc.|Registered Agent Solutions, Inc.|Atlanta|GA|GA|2015-08-11|
20161595114|Category 5 Steel, Inc.|INCORP SERVICES, INC.|Spokane Valley|WA|WA|2016-08-31|
20171626137|Hand Held Products, Inc.|COGENCY GLOBAL INC.|Charlotte|NC|DE|2017-08-22|
20181645094|Groove Entertainment Technologies, Inc.|INCORP SERVICES, INC.|Midvale|UT|UT|2018-08-17|
20191662898|CALIFORNIA CREATIVE SOLUTIONS, INC.|CORPORATION SERVICE COMPANY|Poway|CA|CA|2019-08-21|
20211753886|Moderna US, Inc.|C T Corporation System|Princeton|NJ|DE|2021-08-18|
20211789743|DZS Services Inc.|C T CORPORATION SYSTEM|Plano|TX|DE|2021-08-26|
20221779052|Speakerbus Incorporated|CORPORATION SERVICE COMPANY|New York|NY|NY|2022-08-11|
20231816412|TrovaTrip, Inc.|COGENCY GLOBAL INC.|Portland|OR|DE|2023-08-02|
20231849165|Volli Communications, Inc.|Registered Agent Solutions, Inc.|Pickerington|OH|OH|2023-08-17|
20241826296|GORDON LUMBER HOLDINGS COMPANY|Registered Agent Solutions, Inc.|Perrysburg|OH|OH|2024-08-02|
20241853661|California Boiler Inc|CORPORATION SERVICE COMPANY|Santa Ana|CA|CA|2024-08-14|
20241865469|FUTURHEALTH, INC.|CORPORATION SERVICE COMPANY|San Diego|CA|DE|2024-08-20|
20251878714|Harte Hanks, Inc.|C T CORPORATION SYSTEM|Chelmsford|MA|DE|2025-08-11|A2
20251880757|Harte-Hanks Direct, Inc.|C T CORPORATION SYSTEM|Chelmsford|MA|NY|2025-08-12|A2
20251882260|Harte-Hanks Response Management/Austin, Inc.|C T CORPORATION SYSTEM|Chelmsford|MA|DE|2025-08-12|A2
20251889689|Alliance-One Services, Inc.|CORPORATE CREATIONS NETWORK INC.|Ashburn|VA|DE|2025-08-15|
20251895428|Nitricity Inc.|CORPORATION SERVICE COMPANY|Fremont|CA|DE|2025-08-18|
20251897854|Verified Network Inc.|CORPORATION SERVICE COMPANY|Cambridge|MA|DE|2025-08-19|
20251904108|Cakewalk Benefits, Inc.|C T CORPORATION SYSTEM|Chattanooga|TN|DE|2025-08-21|
20251939058|MLoptic Corp|C T CORPORATION SYSTEM|Redmond|WA|WA|2025-08-26|
20161578934|Unison Solutions, Inc.|C T Corporation System|Dubuque|IA|IA|2016-08-25|
20181641993|GetMed Staffing, Inc.|INCORP SERVICES, INC.|Omaha|NE|NE|2018-08-16|
20211791996|PollyEx, Inc.|C T CORPORATION SYSTEM|San Francisco|CA|DE|2021-08-26|DROP
20251880875|Ralo Corporation|CORPORATION SERVICE COMPANY|New York|NY|DE|2025-08-12|
20241825361|PPMX, Inc.|C T CORPORATION SYSTEM|Novato|CA|CA|2024-08-02|
20211758155|PAINTED TREE NORTHGLENN LLC|COGENCY GLOBAL INC.|Little Rock|AR|AR|2021-08-20|A3
20251888086|Ordway DG, LLC|Colorado Registered Agents Inc|Birmingham|AL|DE|2025-08-14|A4
20251888106|Del Norte DG, LLC|Colorado Registered Agents Inc|Birmingham|AL|DE|2025-08-14|A4
20251900845|Oak Wood Corporate LLC|CAPITOL CORPORATE SERVICES, INC.|Dallas|TX|TX|2025-08-20|A5
20251900890|Oak Wood Management LLC|CAPITOL CORPORATE SERVICES, INC.|Dallas|TX|TX|2025-08-20|A5
20221796088|1341 N COOK (DENVER) SM-2, LLC|CORPORATION SERVICE COMPANY|Chicago|IL|DE|2022-08-19|A6
20221796114|1341 N COOK (DENVER) SM-1, LLC|CORPORATION SERVICE COMPANY|Chicago|IL|DE|2022-08-19|A6
20251908539|Prime Energy Solutions, LLC|Colorado Registered Agents Inc|Sheridan|WY|WY|2025-08-22|DROP
20251827797|Rocky Mountain Industrial, LLC|CAPITOL CORPORATE SERVICES, INC.|Phoenix|AZ|AZ|2025-08-26|A7
20241955745|Alt Legal, Inc.|CORPORATION SERVICE COMPANY|New York|NY|DE|2024-09-16|
20221894603|BABY LIST, INC.|Registered Agent Solutions, Inc.|Emeryville|CA|DE|2022-09-16|
20241962452|Checkbook Payment Holdings Inc.|Registered Agent Solutions, Inc.|San Mateo|CA|DE|2024-09-13|
20221875479|CISO Global, Inc.|CAPITOL CORPORATE SERVICES, INC.|Scottsdale|AZ|DE|2022-09-07|
20241946538|Cogir Management USA Inc.|Registered Agent Solutions, Inc.|Scottsdale|AZ|DE|2024-09-06|
19931093223|COLUMN FINANCIAL, INC.|CORPORATION SERVICE COMPANY|New York|NY|DE|1993-09-07|
20221862950|Continental American Insurance Company|CORPORATION SERVICE COMPANY|Columbia|SC|NE|2022-09-01|
19971146792|CW GOVERNMENT TRAVEL, INC.|CORPORATION SERVICE COMPANY|Minnetonka|MN|DE|1997-09-15|
20191753319|Focus Workforce Management, Inc|INCORP SERVICES, INC.|Overland Park|KS|KS|2019-09-23|
20071414754|Galen Healthcare Solutions Inc.|CORPORATION SERVICE COMPANY|Chicago|IL|Michigan|2007-09-10|
20258020999|GFS Home Loans, Inc.|INCORP SERVICES, INC.|San Antonio|TX|TX|2025-09-17|
20181771979|GuideSoft, Inc.|INCORP SERVICES, INC.|Indianapolis|IN|IN|2018-09-28|
20251965741|Huntington Securities, Inc.|C T CORPORATION SYSTEM|Columbus|OH|DE|2025-09-02|
20258031268|Mobile Fixture and Equipment Co Inc|COGENCY GLOBAL INC.|Mobile|AL|AL|2025-09-22|
20221942283|Pinnacle Structural Engineers, Inc.|Registered Agent Solutions, Inc.|Houston|TX|Texas|2022-09-27|
20251985408|Prometheus Payment Systems Inc.|COGENCY GLOBAL INC.|Pasadena|CA|DE|2025-09-08|
20101493987|Redapt, Inc.|NATIONAL REGISTERED AGENTS, INC.|Woodinville|WA|WA|2010-09-03|
20221872624|Relativity Space, Inc.|Registered Agent Solutions, Inc.|Long Beach|CA|DE|2022-09-06|
20171721482|REV Group, Inc.|C T CORPORATION SYSTEM|Brookfield|WI|DE|2017-09-25|
20251983421|Sentra, Inc.|C T CORPORATION SYSTEM|New York|NY|DE|2025-09-08|
19941110096|SG INTERESTS, INC.|C T CORPORATION SYSTEM|Houston|TX|TX|1994-09-30|A8
19911075286|SG INTERESTS I, LTD.|C T CORPORATION SYSTEM|Houston|TX|TX|1991-09-20|A8
20201779604|Stark Lab Inc.|CORPORATION SERVICE COMPANY|Princeton|NJ|DE|2020-09-08|
20221939572|Storj Labs Inc.|C T Corporation System|Atlanta|GA|GA|2022-09-27|
20238006861|UNITED HARDWARE DISTRIBUTING CO.|C T CORPORATION SYSTEM|Maple Grove|MN|MN|2023-09-27|
19871051438|USV OPTICAL, INC.|CORPORATION SERVICE COMPANY|Blackwood|NJ|TX|1972-09-12|
20248004325|T5 Desert Inn, LLC|Registered Agent Solutions, Inc.|Torrance|CA|DE|2024-09-20|A9
20241938652|MEQ T5 LLC|Registered Agent Solutions, Inc.|Torrance|CA|DE|2024-09-04|A9
20241938679|MEQ T5 RLA LLC|Registered Agent Solutions, Inc.|Torrance|CA|DE|2024-09-04|A9
20241938717|MEQ T5 OC, LLC|Registered Agent Solutions, Inc.|Torrance|CA|DE|2024-09-04|A9
20241938623|MEQ T5 NV LLC|Registered Agent Solutions, Inc.|Torrance|CA|DE|2024-09-04|A9
20231998590|Coalies Ops Holdings, LLC|CORPORATE CREATIONS NETWORK INC.|Alpharetta|GA|WY|2023-09-26|A10
20231998609|DGOD Holdings, LLC|CORPORATE CREATIONS NETWORK INC.|Alpharetta|GA|WY|2023-09-26|A10
20248056343|Painted Tree Colorado Springs, LLC|COGENCY GLOBAL INC.|Little Rock|AR|AR|2024-09-30|A3
20251978329|FST Employment LLC|CORPORATE CREATIONS NETWORK INC.|Ft. Lauderdale|FL|DE|2025-09-05|A11
20251978385|MVFHG Telluride Holdings LLC|CORPORATE CREATIONS NETWORK INC.|Ft. Lauderdale|FL|DE|2025-09-05|A11
20258064358|Harrison Properties, L.L.C.|CAPITOL CORPORATE SERVICES, INC.|Phoenix|AZ|AZ|2025-09-25|A7
20258064394|Buckeye & 5th Street, LLC|CAPITOL CORPORATE SERVICES, INC.|Phoenix|AZ|AZ|2025-09-25|A7
20201790367|GREEN TREE CORP.|BUSINESS FILINGS INCORPORATED|Wilmington|DE|DE|2020-09-14|DROP
`.trim().split("\n").map((l) => { const [entityid, entityname, agent, city, state, home, formed, addr] = l.split("|"); return { entityid, entityname, agent, city, state, home, formed, status: "Noncompliant", owner: addr && addr !== "DROP" ? addr : null }; });

  // What New York, Texas, Connecticut and Oregon show for the same names, read the same day.
  // state | name | home state it lists | status words
  const ELSEWHERE = `
NY|AHERN RENTALS, INC.|Nevada|Active
NY|ALLIANCE-ONE SERVICES, INC.|Delaware|Active
NY|BABY LIST, INC.|Delaware|Active
NY|BELL TIMBER, INC.|Minnesota|Active
NY|CAKEWALK BENEFITS, INC.|Delaware|Active
NY|CALIFORNIA CREATIVE SOLUTIONS, INC.|California|Active
NY|CHECKBOOK PAYMENT HOLDINGS INC.|Delaware|Active
NY|CISO GLOBAL, INC.|Delaware|Active
NY|COLUMN FINANCIAL, INC.|Delaware|Active
NY|CW GOVERNMENT TRAVEL, INC.|Delaware|Active
NY|EVERDAYS, INC.|Delaware|Active
NY|FUTURHEALTH, INC.|Delaware|Active
NY|GALEN HEALTHCARE SOLUTIONS INC.|Michigan|Active
NY|GETMED STAFFING, INC.|Nebraska|Active
NY|HAND HELD PRODUCTS, INC.|Delaware|Active
NY|HARTE-HANKS DIRECT, INC.||Active
NY|HARTE HANKS, INC.|Delaware|Active
NY|HUNTINGTON SECURITIES, INC.|Delaware|Active
NY|MODERNA US, INC.|Delaware|Active
NY|PROPEL PEO, INC.|North Carolina|Active
NY|REDAPT, INC.|Texas|Active
NY|RELATIVITY SPACE, INC.|Delaware|Active
NY|SENTRA, INC.|Delaware|Active
NY|SPEAKERBUS INCORPORATED|New York|Active
NY|TROVATRIP, INC.|Delaware|Active
NY|USV OPTICAL, INC.|Texas|Active
NY|VERIFIED NETWORK INC.|Delaware|Active
CT|AHERN RENTALS, INC.||Withdrawn
CT|ALLIANCE-ONE SERVICES, INC.||Active
CT|ALT LEGAL, INC.||Active
CT|Cakewalk Benefits, Inc.||Active
CT|California Creative Solutions, Inc.||Active
CT|CHECKBOOK PAYMENT HOLDINGS INC.||Active
CT|COLUMN FINANCIAL, INC.||Withdrawn
CT|CW GOVERNMENT TRAVEL, INC.||Active
CT|GETMED STAFFING, INC.|NE|Active, annual report past due
CT|HUNTINGTON SECURITIES, INC.||Active
CT|MODERNA US, INC.||Active
CT|PROPEL PEO, INC.||Active
CT|RELATIVITY SPACE, INC.|DELAWARE|Active
CT|Speakerbus Incorporated||Active, annual report past due
CT|USV OPTICAL, INC.|TX|Active, annual report past due
CT|USV OPTICAL, INC.|PA|Withdrawn
OR|ALT LEGAL, INC.|DE|Active
OR|AHERN RENTALS, INC.|NV|Active
OR|GETMED STAFFING, INC.|NE|Active
OR|PROPEL PEO, INC.|SC|Active
OR|CW GOVERNMENT TRAVEL, INC.|DE|Active
OR|UNISON SOLUTIONS, INC.|IA|Active
OR|TROVATRIP, INC.|DE|Active
OR|ALLIANCE-ONE SERVICES, INC.|DE|Active
OR|MODERNA US, INC.|DE|Active
OR|CAKEWALK BENEFITS, INC.|DE|Active
OR|BELL TIMBER, INC.|MN|Active
OR|EVERDAYS, INC.|DE|Active
OR|CATEGORY 5 STEEL, INC.|WA|Active
OR|GFS HOME LOANS, INC.|TX|Active
OR|SENTRA, INC.|DE|Active
OR|CHECKBOOK PAYMENT HOLDINGS INC.|DE|Active
`.trim().split("\n").map((l) => { const [state, name, home, status] = l.split("|"); return { state, name, home, status }; });

  // Counts across the whole registry on the same day, out-of-state companies only. m = month the company registered.
  const COUNTS = { missed: 1333, byMonth: { 1: 21, 2: 35, 3: 67, 4: 47, 5: 13, 6: 26, 7: 19, 8: 497, 9: 521, 10: 29, 11: 31, 12: 27 } };
  // Out-of-state companies registered since 2023, by the agent on file. The same agent's different spellings are added together.
  const AGENTS = [
    { name: "CT Corporation", good: 4942 + 144, missed: 49 + 1, delinquent: 265 + 54 },
    { name: "CSC", good: 5996, missed: 27, delinquent: 194 },
    { name: "Registered Agent Solutions", good: 968, missed: 27, delinquent: 95 },
    { name: "Cogency Global", good: 1783, missed: 17, delinquent: 87 },
    { name: "Northwest", good: 2715, missed: 38, delinquent: 232 },
    { name: "Discern", good: 79, missed: 0, delinquent: 0 },
  ];
  // discern.com's public email records, read the same day.
  const DOMAIN = { domain: "discern.com", mx: ["1 aspmx.l.google.com."], txt: ["v=spf1 include:_spf.google.com ~all"], dmarc: ["v=DMARC1; p=quarantine; pct=100; rua=mailto:reports@example.com"], dkim: ["v=DKIM1; k=rsa; p=MIIB"] };
  const SOURCES = {
    registry: ["Colorado's business registry", "https://data.colorado.gov/Business/Business-Entities-in-Colorado/4ykn-tg5h"],
    status: ["Colorado: what each status means", "https://www.sos.state.co.us/pubs/business/FAQs/status.html"],
    window: ["Colorado: when late becomes delinquent", "https://www.sos.state.co.us/pubs/business/FAQs/delinquency.html"],
    fees: ["Colorado: fees", "https://www.sos.state.co.us/pubs/info_center/fees/business.html"],
    law: ["Colorado law 6-1-733", "https://colorado.public.law/statutes/crs_6-1-733"],
    ny: ["New York: active corporations", "https://data.ny.gov/d/n9v6-gdp6"],
    ct: ["Connecticut: business registry", "https://data.ct.gov/d/n7gp-d28j"],
    or: ["Oregon: active businesses", "https://data.oregon.gov/d/tckn-sxa6"],
    price: ["Discern's price page", "https://www.discern.com/pricing"],
    google: ["Google: rules for senders", "https://support.google.com/a/answer/14229414"],
  };
  const api = { SAVED_ON, ROWS, ELSEWHERE, COUNTS, AGENTS, DOMAIN, SOURCES };
  if (typeof module !== "undefined") module.exports = api; else root.DATA = api;
})(this);
