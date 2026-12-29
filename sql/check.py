"""Runs window.sql in DuckDB and compares every row with the page's own rules. Needs: pip install duckdb"""
import json, pathlib, subprocess, sys
import duckdb

here = pathlib.Path(__file__).parent
js = """
const D=require('./data.js'),R=require('./rules.js');
const rows=D.ROWS.map(r=>({...r,home:R.home(r.home)})), hits=D.ELSEWHERE.map(e=>({...e,home:R.home(e.home),name_key:R.clean(e.name)}));
const want=D.ROWS.map(r=>{const t=R.timeLeft(r,D.SAVED_ON),p=R.elsewhere(r,D.ELSEWHERE).filter(e=>e.active&&e.match===true);return t.open?[r.entityid,t.days,p.length,p.some(e=>e.late)]:null}).filter(Boolean);
console.log(JSON.stringify({rows,hits,want,today:D.SAVED_ON}));
"""
d = json.loads(subprocess.run(["node", "-e", js], cwd=here.parent, capture_output=True, text=True, check=True).stdout)
db = duckdb.connect()
db.execute("create table missed(entityid text, entityname text, home text, agent text, owner text, formed text, status text)")
db.executemany("insert into missed values (?,?,?,?,?,?,?)", [[r[k] for k in ("entityid", "entityname", "home", "agent", "owner", "formed", "status")] for r in d["rows"]])
db.execute("create table elsewhere(state text, name_key text, home text, status text)")
db.executemany("insert into elsewhere values (?,?,?,?)", [[h[k] for k in ("state", "name_key", "home", "status")] for h in d["hits"]])
db.execute("create table today as select ? as today", [d["today"]])
got = {r[0]: (r[3], r[4], r[5]) for r in db.execute((here / "window.sql").read_text()).fetchall()}
want = {w[0]: tuple(w[1:]) for w in d["want"]}
wrong = {k: (got.get(k), want.get(k)) for k in got.keys() | want.keys() if got.get(k) != want.get(k)}
print(f"{len(got)} rows from SQL, {len(want)} from the page, {len(wrong)} different")
if wrong:
    print(wrong); sys.exit(1)
