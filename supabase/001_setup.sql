-- prasiddha.design admin: tables, roles and security rules.
-- Run once in Supabase > SQL Editor. Safe to run again.
-- The result of the last line is the private link that creates YOUR admin account.

-- ---------- Tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null default '',
  role text not null default 'author' check (role in ('admin','editor','author')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email like '%_@_%'),
  role text not null check (role in ('admin','editor','author')),
  code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz
);
create unique index if not exists invites_one_open_per_email on public.invites (lower(email)) where used_at is null;

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(trim(title)) > 0),
  description text not null default '',
  category text not null default '',
  author_name text not null default '',
  cover_url text not null default '',
  card_art text not null default 'sunflower' check (card_art in ('sunflower','grid')),
  status text not null default 'draft' check (status in ('draft','review','published')),
  published_at timestamptz,
  blocks jsonb not null default '[]' check (jsonb_typeof(blocks) = 'array'),
  constraint live_posts_have_a_date check (status <> 'published' or published_at is not null),
  author_id uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(trim(title)) > 0),
  category text not null default '',
  year text not null default '',
  intro text not null default '',
  role text not null default '',
  tech text not null default '',
  thumbnail text not null default '',
  flower_type text not null default '',
  offset_top boolean not null default false,
  status text not null default 'draft' check (status in ('draft','published')),
  sort_order integer not null default 0,
  content jsonb not null default '[]' check (jsonb_typeof(content) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists subscribers_email on public.subscribers (lower(email));

create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor text not null default '',
  action text not null,
  entity text not null,
  label text not null default '',
  created_at timestamptz not null default now()
);

-- ---------- Who is asking? ----------
create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and active
$$;

-- ---------- Accounts can only be created with a valid invite ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare inv public.invites;
begin
  select * into inv from public.invites
   where lower(email) = lower(new.email)
     and code = new.raw_user_meta_data->>'invite_code'
     and used_at is null and expires_at > now()
   for update;
  if not found then
    raise exception 'A valid invite is required';
  end if;
  insert into public.profiles (id, email, name, role)
  values (new.id, lower(new.email), left(coalesce(new.raw_user_meta_data->>'name', ''), 80), inv.role);
  update public.invites set used_at = now() where id = inv.id;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Managing people (admins only) ----------
create or replace function public.set_member(p_id uuid, p_role text, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Only admins can do this'; end if;
  lock table public.profiles in share row exclusive mode;
  update public.profiles set role = p_role, active = p_active where id = p_id;
  if not exists (select 1 from public.profiles where role = 'admin' and active) then
    raise exception 'The site needs at least one active admin';
  end if;
end $$;

create or replace function public.remove_member(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Only admins can do this'; end if;
  if p_id = auth.uid() then raise exception 'You cannot remove your own account'; end if;
  delete from auth.users where id = p_id;
end $$;

create or replace function public.set_my_name(p_name text) returns void
language sql security definer set search_path = '' as $$
  update public.profiles set name = left(trim(p_name), 80) where id = auth.uid() and active
$$;

-- ---------- Public forms ----------
create or replace function public.submit_contact(p_name text, p_email text, p_message text, p_website text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(p_website, '') <> '' then return; end if; -- hidden field, only bots fill it
  if length(trim(coalesce(p_name,''))) not between 1 and 120
     or length(coalesce(p_email,'')) > 200 or coalesce(p_email,'') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
     or length(trim(coalesce(p_message,''))) not between 1 and 5000 then
    raise exception 'Please check the form and try again';
  end if;
  if (select count(*) from public.messages where lower(email) = lower(p_email) and created_at > now() - interval '1 hour') >= 5
     or (select count(*) from public.messages where created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Too many messages, please try again later';
  end if;
  insert into public.messages (name, email, message) values (trim(p_name), trim(p_email), trim(p_message));
end $$;

create or replace function public.subscribe(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if length(coalesce(p_email,'')) > 200 or coalesce(p_email,'') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid email';
  end if;
  if (select count(*) from public.subscribers where created_at > now() - interval '10 minutes') >= 50 then
    raise exception 'Please try again later';
  end if;
  insert into public.subscribers (email) values (lower(trim(p_email))) on conflict do nothing;
end $$;

-- ---------- Housekeeping ----------
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at = clock_timestamp(); return new; end $$;

create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
        act text := case tg_op when 'INSERT' then 'created' when 'DELETE' then 'deleted' else 'updated' end;
        who text;
begin
  if auth.uid() is null then return null; end if; -- setup scripts are not logged
  if tg_op = 'UPDATE' and r ? 'status' and to_jsonb(old)->>'status' is distinct from r->>'status' then
    act := case r->>'status' when 'published' then 'published' when 'review' then 'sent for review' else 'unpublished' end;
  end if;
  select coalesce(nullif(name, ''), email) into who from public.profiles where id = auth.uid();
  insert into public.activity_log (actor_id, actor, action, entity, label)
  values (auth.uid(), coalesce(who, ''), act, tg_argv[0], coalesce(r->>'title', r->>'email', r->>'key', ''));
  return null;
end $$;

do $$ declare t text; begin
  foreach t in array array['posts','projects','site_settings'] loop
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;
drop trigger if exists log on public.posts;
create trigger log after insert or update or delete on public.posts for each row execute function public.log_activity('article');
drop trigger if exists log on public.projects;
create trigger log after insert or update or delete on public.projects for each row execute function public.log_activity('project');
drop trigger if exists log on public.site_settings;
create trigger log after insert or update or delete on public.site_settings for each row execute function public.log_activity('website section');
drop trigger if exists log on public.profiles;
create trigger log after update or delete on public.profiles for each row execute function public.log_activity('person');
drop trigger if exists log on public.invites;
create trigger log after insert or delete on public.invites for each row execute function public.log_activity('invite');

-- ---------- Permissions: nothing is allowed unless listed below ----------
alter table public.profiles enable row level security;
alter table public.invites enable row level security;
alter table public.posts enable row level security;
alter table public.projects enable row level security;
alter table public.site_settings enable row level security;
alter table public.messages enable row level security;
alter table public.subscribers enable row level security;
alter table public.activity_log enable row level security;

revoke all on public.profiles, public.invites, public.posts, public.projects, public.site_settings,
  public.messages, public.subscribers, public.activity_log from anon, authenticated;
grant select on public.posts, public.projects, public.site_settings to anon, authenticated;
grant insert, update, delete on public.posts, public.projects, public.site_settings to authenticated;
grant select on public.profiles, public.activity_log to authenticated;
grant select, insert, delete on public.invites to authenticated;
grant select, delete on public.messages, public.subscribers to authenticated;
grant update (read) on public.messages to authenticated;

revoke execute on function public.my_role(), public.set_member(uuid,text,boolean), public.remove_member(uuid),
  public.set_my_name(text), public.submit_contact(text,text,text,text), public.subscribe(text),
  public.handle_new_user(), public.log_activity(), public.touch_updated_at() from public, anon, authenticated;
grant execute on function public.my_role(), public.submit_contact(text,text,text,text), public.subscribe(text) to anon, authenticated;
grant execute on function public.set_member(uuid,text,boolean), public.remove_member(uuid), public.set_my_name(text) to authenticated;

do $$ declare p record; begin
  for p in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('profiles','invites','posts','projects','site_settings','messages','subscribers','activity_log')
  loop execute format('drop policy %I on public.%I', p.policyname, p.tablename); end loop;
end $$;

create policy "own profile" on public.profiles for select to authenticated using (id = auth.uid());
create policy "admins see people" on public.profiles for select to authenticated using (public.my_role() = 'admin');
create policy "admins manage invites" on public.invites for all to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

create policy "public reads live posts" on public.posts for select to anon, authenticated
  using (status = 'published' and published_at <= now());
create policy "editors manage posts" on public.posts for all to authenticated
  using (public.my_role() in ('admin','editor')) with check (public.my_role() in ('admin','editor'));
create policy "authors see own posts" on public.posts for select to authenticated
  using (public.my_role() = 'author' and author_id = auth.uid());
create policy "authors write own posts" on public.posts for insert to authenticated
  with check (public.my_role() = 'author' and author_id = auth.uid() and status in ('draft','review'));
create policy "authors edit own unpublished posts" on public.posts for update to authenticated
  using (public.my_role() = 'author' and author_id = auth.uid() and status in ('draft','review'))
  with check (public.my_role() = 'author' and author_id = auth.uid() and status in ('draft','review'));
create policy "authors delete own drafts" on public.posts for delete to authenticated
  using (public.my_role() = 'author' and author_id = auth.uid() and status = 'draft');

create policy "public reads live projects" on public.projects for select to anon, authenticated using (status = 'published');
create policy "editors manage projects" on public.projects for all to authenticated
  using (public.my_role() in ('admin','editor')) with check (public.my_role() in ('admin','editor'));

create policy "public reads settings" on public.site_settings for select to anon, authenticated using (true);
create policy "editors manage settings" on public.site_settings for all to authenticated
  using (public.my_role() in ('admin','editor')) with check (public.my_role() in ('admin','editor'));

create policy "editors manage messages" on public.messages for all to authenticated
  using (public.my_role() in ('admin','editor')) with check (public.my_role() in ('admin','editor'));
create policy "admins manage subscribers" on public.subscribers for all to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy "admins read activity" on public.activity_log for select to authenticated using (public.my_role() = 'admin');

-- ---------- Uploaded files ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 15728640, array['image/jpeg','image/png','image/webp','image/gif','application/pdf','video/mp4'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "media list" on storage.objects;
create policy "media list" on storage.objects for select to authenticated using (bucket_id = 'media' and public.my_role() is not null);
drop policy if exists "media upload" on storage.objects;
create policy "media upload" on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.my_role() is not null);
drop policy if exists "media delete" on storage.objects;
create policy "media delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (public.my_role() in ('admin','editor') or (public.my_role() = 'author' and owner_id = auth.uid()::text)));

-- ---------- Your own admin invite ----------
-- Change the email here first if you want to sign in with a different one.
delete from public.invites where used_at is null and expires_at < now();
insert into public.invites (email, role, expires_at)
select 'prasiddha.business@gmail.com', 'admin', now() + interval '30 days'
where not exists (select 1 from public.profiles where role = 'admin')
on conflict do nothing;

select coalesce(
  (select 'https://prasiddha.design/admin/join?email=' || email || '&code=' || code from public.invites
    where used_at is null and role = 'admin' and not exists (select 1 from public.profiles where role = 'admin') limit 1),
  'Setup is complete and an admin already exists.') as "Open this link to create your admin account";
