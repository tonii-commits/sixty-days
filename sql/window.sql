-- The same first cut as rules.js, for a warehouse. Tested in DuckDB against the page's own answers: python3 sql/check.py
-- missed: Colorado's records. elsewhere: the other states' records. today: one row, one date.
with clock as (select cast(today as date) as today from today),
cleaned as (
  select entityid, entityname, home, agent, owner,
         trim(regexp_replace(regexp_replace(replace(upper(entityname), '&', ' AND '), '[.,''"()]', '', 'g'), '[^A-Z0-9]+', ' ', 'g')) as name_key,
         case when regexp_matches(upper(agent), '^C ?T CORPORATION') then 'ct'
              when upper(agent) like 'CORPORATION SERVICE CO%' then 'csc'
              when upper(agent) like 'REGISTERED AGENT SOLUTIONS%' then 'rasi'
              when upper(agent) like 'COGENCY GLOBAL%' then 'cogency' end as agent_key,
         cast(formed as date) as formed
  from missed where status = 'Noncompliant'
),
-- The report is due two months after its month ends. Two more months and the status turns Delinquent.
timed as (
  select c.*, y.yr,
         last_day(make_date(y.yr, month(formed), 1) + interval 2 month) as due,
         last_day(make_date(y.yr, month(formed), 1) + interval 4 month) as last_day_to_file
  from cleaned c, clock, unnest([year(today), year(today) - 1]) as y(yr)
),
in_window as (
  select t.*, date_diff('day', today, last_day_to_file) as days_left
  from timed t, clock where today > due and today <= last_day_to_file
),
-- A name match counts only when the home state matches too.
alive as (
  select w.entityid, count(distinct e.state) as states, bool_or(e.status ilike '%past due%') as late_twice
  from in_window w join elsewhere e
    on e.name_key = w.name_key and e.status ilike 'active%' and coalesce(e.home, case when e.state = w.home then w.home end) = w.home
  group by 1
)
select w.entityid, w.entityname, w.agent_key, w.days_left, coalesce(a.states, 0) as proven_states, coalesce(a.late_twice, false) as late_twice
from in_window w left join alive a using (entityid)
order by proven_states desc, late_twice desc, days_left, w.entityid;
