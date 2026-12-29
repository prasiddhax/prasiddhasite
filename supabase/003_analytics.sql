-- prasiddha.design analytics. Run once in Supabase > SQL Editor. Safe to run again.
-- No cookies and no IP addresses are stored. A visitor is a scrambled code that changes every day.

create table if not exists public.page_views (
  id uuid primary key,
  at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  visitor text not null,
  visit uuid not null,
  path text not null,
  source text not null default '',
  campaign text not null default '',
  country text not null default '',
  city text not null default '',
  device text not null default '',
  browser text not null default '',
  os text not null default '',
  language text not null default '',
  seconds integer not null default 0,
  scroll smallint not null default 0
);
create index if not exists page_views_at on public.page_views (at);
create index if not exists page_views_visitor on public.page_views (visitor, seen_at desc);
create index if not exists page_views_visit on public.page_views (visit);
create index if not exists page_views_seen on public.page_views (seen_at);

create table if not exists public.site_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  visitor text not null,
  visit uuid not null,
  path text not null default '',
  name text not null,
  detail text not null default ''
);
create index if not exists site_events_at on public.site_events (at);
create index if not exists site_events_visitor on public.site_events (visitor, at desc);

-- Today's secret for scrambling visitors. Older ones are deleted, so old codes can never be traced back.
create table if not exists public.analytics_salt (day date primary key, salt text not null);

alter table public.page_views enable row level security;
alter table public.site_events enable row level security;
alter table public.analytics_salt enable row level security;
revoke all on public.page_views, public.site_events, public.analytics_salt from public, anon, authenticated;

-- ---------- Counting (called by api/visit.js) ----------
create or replace function public.track(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  kind text := p->>'t';
  today date := (now() at time zone 'Asia/Kathmandu')::date;
  s text; who text; v uuid; first public.page_views; view_id uuid;
begin
  if p->>'id' is not null then
    if p->>'id' !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then return; end if;
    view_id := (p->>'id')::uuid;
  end if;

  if kind = 'leave' then
    update public.page_views set seen_at = now(),
      seconds = greatest(seconds, least(3600, coalesce(substring(p->>'seconds' from '^\d{1,6}')::int, 0))),
      scroll = greatest(scroll, least(100, coalesce(substring(p->>'scroll' from '^\d{1,3}')::int, 0)))
    where id = view_id and at > now() - interval '1 day';
    return;
  end if;

  if kind not in ('view', 'event') or coalesce(p->>'key', '') !~ '^[0-9a-f]{64}$' then return; end if;
  insert into public.analytics_salt values (today, gen_random_uuid()::text || gen_random_uuid()::text) on conflict do nothing;
  if found then delete from public.analytics_salt where day < today; end if;
  select salt into s from public.analytics_salt where day = today;
  who := left(encode(sha256(convert_to(s || (p->>'key'), 'UTF8')), 'hex'), 20);

  -- A visit ends after 30 quiet minutes.
  select * into first from public.page_views where visitor = who and seen_at > now() - interval '30 minutes' order by seen_at desc limit 1;

  if kind = 'event' then
    if first.id is null or coalesce(p->>'name', '') !~ '^[a-z_]{2,30}$'
       or (select count(*) from public.site_events where visitor = who and at > now() - interval '10 minutes') >= 60
       or (select count(*) from public.site_events where at > now() - interval '10 minutes') >= 3000 then return; end if;
    update public.page_views set seen_at = now() where id = first.id;
    insert into public.site_events (visitor, visit, path, name, detail)
    values (who, first.visit, left(coalesce(p->>'path', ''), 200), p->>'name', left(coalesce(p->>'detail', ''), 200));
    return;
  end if;

  if view_id is null or coalesce(p->>'path', '') !~ '^/'
     or (select count(*) from public.page_views where visitor = who and at > now() - interval '10 minutes') >= 100
     or (select count(*) from public.page_views where at > now() - interval '10 minutes') >= 3000 then return; end if;
  v := coalesce(first.visit, gen_random_uuid());
  insert into public.page_views (id, visitor, visit, path, source, campaign, country, city, device, browser, os, language)
  values (view_id, who, v, left(p->>'path', 200),
    left(case when first.id is null then coalesce(p->>'source', '') else first.source end, 100),
    left(case when first.id is null then coalesce(p->>'campaign', '') else first.campaign end, 100),
    left(coalesce(p->>'country', ''), 2), left(coalesce(p->>'city', ''), 80), left(coalesce(p->>'device', ''), 20),
    left(coalesce(p->>'browser', ''), 30), left(coalesce(p->>'os', ''), 30), left(coalesce(p->>'language', ''), 10))
  on conflict (id) do nothing;

  if random() < 0.002 then -- now and then, forget everything older than 25 months
    delete from public.page_views where at < now() - interval '25 months';
    delete from public.site_events where at < now() - interval '25 months';
  end if;
end $$;

-- ---------- Reports (admins and editors only) ----------
create or replace function public.analytics_rows(a timestamptz, b timestamptz, f jsonb) returns setof public.page_views
language sql stable set search_path = '' as $$
  select * from public.page_views
  where at >= a and at < b
    and (f->>'path' is null or path = f->>'path') and (f->>'source' is null or source = f->>'source')
    and (f->>'campaign' is null or campaign = f->>'campaign') and (f->>'country' is null or country = f->>'country')
    and (f->>'city' is null or city = f->>'city') and (f->>'device' is null or device = f->>'device')
    and (f->>'browser' is null or browser = f->>'browser') and (f->>'os' is null or os = f->>'os')
    and (f->>'language' is null or language = f->>'language')
$$;

create or replace function public.analytics_totals(a timestamptz, b timestamptz, f jsonb) returns jsonb
language sql stable set search_path = '' as $$
  with x as (select visit, count(*) n, sum(seconds) secs from public.analytics_rows(a, b, f) group by visit)
  select jsonb_build_object(
    'visitors', (select count(distinct visitor) from public.analytics_rows(a, b, f)),
    'views', coalesce(sum(n), 0), 'visits', count(*), 'seconds', coalesce(round(avg(secs)), 0),
    'engaged', coalesce(round(100.0 * count(*) filter (where n > 1 or secs >= 10) / nullif(count(*), 0)), 0)) from x
$$;

create or replace function public.analytics_series(p_from date, p_to date, unit text, f jsonb) returns jsonb
language sql stable set search_path = '' as $$
  with r as (select date_trunc(unit, at at time zone 'Asia/Kathmandu') t, visitor
             from public.analytics_rows(p_from::timestamp at time zone 'Asia/Kathmandu', (p_to + 1)::timestamp at time zone 'Asia/Kathmandu', f)),
       g as (select t, count(*) views, count(distinct visitor) visitors from r group by t)
  select coalesce(jsonb_agg(jsonb_build_object('t', to_char(d, 'YYYY-MM-DD"T"HH24:MI'), 'visitors', coalesce(g.visitors, 0), 'views', coalesce(g.views, 0)) order by d), '[]')
  from generate_series(date_trunc(unit, p_from::timestamp), p_to::timestamp + interval '23 hours', ('1 ' || unit)::interval) d left join g on g.t = d
$$;

create or replace function public.analytics(p_from date, p_to date, p_filter jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  f jsonb := coalesce(p_filter, '{}'); days int := p_to - p_from + 1; out jsonb; k text; part jsonb;
  a timestamptz := p_from::timestamp at time zone 'Asia/Kathmandu';
  b timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Kathmandu';
  unit text := case when p_to = p_from then 'hour' when p_to - p_from <= 92 then 'day' else 'month' end;
begin
  if coalesce(public.my_role(), '') not in ('admin', 'editor') then raise exception 'Your role does not allow this.'; end if;
  if days is null or days < 1 or days > 800 then raise exception 'Please choose dates up to two years apart.'; end if;

  out := jsonb_build_object('unit', unit,
    'totals', public.analytics_totals(a, b, f),
    'before', public.analytics_totals((p_from - days)::timestamp at time zone 'Asia/Kathmandu', least(a, now() - days * interval '1 day'), f), -- same time of day, so a half day is not compared with a full one
    'series', public.analytics_series(p_from, p_to, unit, f),
    'seriesBefore', public.analytics_series(p_from - days, p_from - 1, unit, f),
    'since', (select min(at) from public.page_views),
    'live', (select count(distinct visitor) from public.page_views where seen_at > now() - interval '5 minutes'),
    'pages', (select coalesce(jsonb_agg(x), '[]') from (select path as name, count(distinct visitor) visitors, count(*) views, round(avg(seconds)) seconds, round(avg(scroll)) scroll
              from public.analytics_rows(a, b, f) group by path order by 2 desc, 3 desc, 1 limit 100) x),
    'entries', (select coalesce(jsonb_agg(x), '[]') from (select path as name, count(distinct visitor) visitors, count(*) views
              from (select distinct on (visit) visit, visitor, path from public.analytics_rows(a, b, f) order by visit, at) e group by path order by 2 desc, 1 limit 100) x),
    'hours', (select coalesce(jsonb_agg(x), '[]') from (select extract(isodow from at at time zone 'Asia/Kathmandu')::int as day, extract(hour from at at time zone 'Asia/Kathmandu')::int as hour, count(*) views
              from public.analytics_rows(a, b, f) group by 1, 2) x),
    'events', (select coalesce(jsonb_agg(x), '[]') from (select name, detail, count(*) times, count(distinct visitor) visitors from public.site_events
              where at >= a and at < b and (f = '{}' or visit in (select visit from public.analytics_rows(a, b, f))) group by name, detail order by 3 desc, 1, 2 limit 200) x));

  foreach k in array array['source', 'campaign', 'country', 'city', 'device', 'browser', 'os', 'language'] loop
    execute format('select coalesce(jsonb_agg(x), ''[]'') from (select %1$I as name, count(distinct visitor) visitors, count(*) views%2$s
      from public.analytics_rows($1, $2, $3) %3$s group by 1 order by 2 desc, 3 desc, 1 limit 100) x',
      k, case when k = 'city' then ', max(country) as country' else '' end, case when k in ('campaign', 'city') then format('where %I <> ''''', k) else '' end)
      into part using a, b, f;
    out := out || jsonb_build_object(k, part);
  end loop;
  return out;
end $$;

revoke execute on function public.track(jsonb), public.analytics(date, date, jsonb), public.analytics_rows(timestamptz, timestamptz, jsonb),
  public.analytics_totals(timestamptz, timestamptz, jsonb), public.analytics_series(date, date, text, jsonb) from public, anon, authenticated;
grant execute on function public.track(jsonb) to anon, authenticated;
grant execute on function public.analytics(date, date, jsonb) to authenticated;

-- ---------- Privacy policy: say what is really collected ----------
-- Only changes the original text, which mentioned Google Analytics and cookies. Text you have rewritten is left alone.
update public.site_settings set value = jsonb_set(jsonb_set(value, '{updated}', '"December 29, 2026"'), '{sections}', (
  select jsonb_agg(case
    when sec->>'title' = 'DATA COLLECTION' then jsonb_set(sec, '{body}', to_jsonb($t$When you visit the site, I count the pages you open, roughly how long you stay, which website you came from, your country and city, and your type of device, browser and language. I also count a few actions, such as downloading my CV.

• No cookies are used for this, and nothing is stored on your device to follow you.
• Your IP address is not saved. It is turned into a scrambled code that changes every day, so I cannot recognise you from one day to the next.
• If your browser sends a “Do Not Track” or “Global Privacy Control” signal, your visit is not counted.

If you use the contact form or newsletter, I keep the details you type in.$t$::text))
    when sec->>'title' = 'USE OF INFORMATION' then jsonb_set(sec, '{body}', to_jsonb($t$I use the visit numbers to understand which work people enjoy and to improve the site. I use contact details only to reply to you or to send the newsletter you asked for. Visit numbers are deleted after about two years.$t$::text))
    when sec->>'title' = 'THIRD PARTY SERVICES' then jsonb_set(sec, '{body}', to_jsonb($t$I do not sell or share your information for advertising. The site is hosted by Vercel, its database is run by Supabase, and contact messages reach me through Gmail. These companies handle the information only to provide those services.$t$::text))
    else sec end order by n)
  from jsonb_array_elements(value->'sections') with ordinality as t(sec, n)))
where key = 'privacy' and value::text like '%Google Analytics%';

notify pgrst, 'reload schema';
select 'Analytics is ready' as result;
