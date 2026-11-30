-- Future Inventors (the kids site) inside the Living Things Supabase project.
-- Run in the SQL Editor. Running it again is safe (if not exists / or replace).
--
-- Teachers and the admin are ordinary Supabase Auth accounts (email confirmation, password reset, email change
-- all come from Supabase). Children have no email: class sign-in name + nickname + password, checked here,
-- with our own session tokens (kids_sessions). Every kids table is closed (RLS on, no policies, no grants);
-- the site reaches the data only through the kids_* functions below, which apply the same rules as the
-- local server in server/*.mjs. Every function takes p_token: the child's session token, or null for adults.
--
-- After the first run, make yourself the admin (your own email, not committed anywhere):
--   insert into public.kids_admins (email) values ('you@example.com') on conflict do nothing;
--   update public.kids_staff set role = 'admin', status = 'approved'
--     where id = (select id from auth.users where email = 'you@example.com');

create extension if not exists pgcrypto with schema extensions;
create schema if not exists kids_private;
revoke all on schema kids_private from public;

-- ───────────────────────── tables ─────────────────────────
create table if not exists public.kids_admins (email text primary key);

-- No foreign key to auth.users: deleting a portal account must never fail because of the kids site.
create table if not exists public.kids_staff (
  id uuid primary key,
  role text not null check (role in ('admin', 'teacher')),
  status text not null check (status in ('pending', 'approved')),
  name text not null, school text not null default '', city text not null default '',
  created timestamptz not null default now());

create table if not exists public.kids_classes (
  id uuid primary key default gen_random_uuid(),
  teacher uuid not null references public.kids_staff(id),
  name text not null, school text not null, age text not null check (age in ('teen', 'young')),
  login_name text not null unique, join_code text not null unique,
  join_open boolean not null default true, closed boolean not null default false,
  created timestamptz not null default now());

create table if not exists public.kids_students (
  id uuid primary key default gen_random_uuid(),
  class uuid not null references public.kids_classes(id),
  nickname text, nickname_key text, password text not null,
  consent boolean not null default false, must_change boolean not null default false,
  deleted boolean not null default false, created timestamptz not null default now(),
  unique (class, nickname_key));

create table if not exists public.kids_sessions (
  token text primary key,
  student uuid not null references public.kids_students(id) on delete cascade,
  expires timestamptz not null);

create sequence if not exists public.kids_work_seq;

create table if not exists public.kids_works (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references public.kids_students(id),
  class uuid not null references public.kids_classes(id),
  status text not null check (status in ('draft', 'published', 'deleted')),
  hidden boolean not null default false, help boolean not null default false,
  version int not null default 0, seq bigint not null,
  data jsonb, facts jsonb, picture bytea, picture_type text, picture_sha text,
  created timestamptz not null default now(), updated timestamptz not null default now());

create table if not exists public.kids_versions (
  work uuid not null references public.kids_works(id), version int not null,
  saved_at text not null, data jsonb, fingerprint text not null, certificate text not null unique,
  primary key (work, version));

create table if not exists public.kids_lineage (
  child uuid not null references public.kids_works(id), parent uuid not null references public.kids_works(id),
  primary key (child, parent));

create table if not exists public.kids_reviews (
  id uuid primary key default gen_random_uuid(), n bigserial,
  work uuid not null references public.kids_works(id), author uuid not null,
  text text not null, created timestamptz not null default now(), hidden boolean not null default false);

create table if not exists public.kids_reports (
  id uuid primary key default gen_random_uuid(), reporter uuid not null,
  work uuid references public.kids_works(id), review uuid references public.kids_reviews(id) on delete set null,
  reason text not null, note text not null, created timestamptz not null default now(), resolved boolean not null default false);

create table if not exists public.kids_notifications (
  id uuid primary key default gen_random_uuid(), n bigserial, account uuid not null, kind text not null,
  work uuid references public.kids_works(id), review uuid references public.kids_reviews(id) on delete cascade,
  created timestamptz not null default now(), read boolean not null default false);

-- Counters for rate limits (sign-in failures, reviews, reports, certificate checks).
create table if not exists public.kids_hits (key text not null, at timestamptz not null default now());

create index if not exists kids_works_author on public.kids_works(author);
create index if not exists kids_works_status on public.kids_works(status, updated);
create index if not exists kids_lineage_parent on public.kids_lineage(parent);
create index if not exists kids_reviews_work on public.kids_reviews(work, created);
create index if not exists kids_notifications_account on public.kids_notifications(account, created);
create index if not exists kids_hits_key on public.kids_hits(key, at);
create index if not exists kids_sessions_student on public.kids_sessions(student);

do $$
declare t text;
begin
  foreach t in array array['kids_admins', 'kids_staff', 'kids_classes', 'kids_students', 'kids_sessions', 'kids_works',
    'kids_versions', 'kids_lineage', 'kids_reviews', 'kids_reports', 'kids_notifications', 'kids_hits'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
revoke all on sequence public.kids_work_seq from anon, authenticated;

-- ───────────────────────── private helpers ─────────────────────────
do $$ begin
  create type kids_private.who as (id uuid, role text, status text, class_id uuid, must_change boolean);
exception when duplicate_object then null; end $$;

-- Who is calling: a child (by session token) or an adult (by Supabase Auth). All fields null = nobody.
-- A child whose password the teacher reset sees nothing but the "choose your password" screen (gate).
create or replace function kids_private.who(p_token text, p_gate boolean default true) returns kids_private.who
language plpgsql stable set search_path = public, extensions, pg_temp as $$
declare r kids_private.who;
begin
  if coalesce(p_token, '') <> '' then
    select s.id, 'student', 'approved', s.class, s.must_change into r
      from kids_sessions x join kids_students s on s.id = x.student
      where x.token = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and x.expires > now() and not s.deleted;
    if r.id is not null then
      if p_gate and r.must_change then raise exception 'passwordChange'; end if;
      return r;
    end if;
  end if;
  if auth.uid() is not null then
    select k.id, k.role, k.status, null::uuid, false into r from kids_staff k where k.id = auth.uid();
  end if;
  return r;
end $$;

create or replace function kids_private.signed(u kids_private.who) returns kids_private.who language plpgsql immutable as $$
begin if u.id is null then raise exception 'signIn'; end if; return u; end $$;

create or replace function kids_private.teacher(u kids_private.who) returns kids_private.who language plpgsql immutable as $$
begin
  perform kids_private.signed(u);
  if u.role not in ('teacher', 'admin') then raise exception 'forbidden'; end if;
  if u.status <> 'approved' then raise exception 'teacherPending'; end if;
  return u;
end $$;

create or replace function kids_private.admin(u kids_private.who) returns kids_private.who language plpgsql immutable as $$
begin perform kids_private.signed(u); if u.role <> 'admin' then raise exception 'forbidden'; end if; return u; end $$;

create or replace function kids_private.student(u kids_private.who) returns kids_private.who language plpgsql immutable as $$
begin perform kids_private.signed(u); if u.role <> 'student' then raise exception 'forbidden'; end if; return u; end $$;

-- May this person see published works at all? (a teacher still waiting for approval may not)
create or replace function kids_private.member(u kids_private.who) returns boolean language sql immutable as $$
  select u.id is not null and (u.role = 'student' or u.status = 'approved') $$;

-- 'author' | 'open' | null: what this person may see of the work.
create or replace function kids_private.access(u kids_private.who, w public.kids_works) returns text
language plpgsql stable set search_path = public, pg_temp as $$
begin
  if w.id is null or w.status = 'deleted' or u.id is null then return null; end if;
  if w.author = u.id then return 'author'; end if;
  if not kids_private.member(u) then return null; end if;
  if u.role = 'admin' then return case when w.status = 'published' then 'open' end; end if;
  if u.role = 'teacher' and exists (select 1 from kids_classes c where c.id = w.class and c.teacher = u.id)
    and (w.status = 'published' or w.help) then return 'open'; end if;
  return case when w.status = 'published' and not w.hidden then 'open' end;
end $$;

create or replace function kids_private.visible(u kids_private.who, p_id uuid) returns public.kids_works
language plpgsql stable set search_path = public, pg_temp as $$
declare w kids_works;
begin
  perform kids_private.signed(u);
  select * into w from kids_works where id = p_id;
  if kids_private.access(u, w) is null then raise exception 'missing'; end if;
  return w;
end $$;

-- The class of this teacher (or any class for the admin); others get 'missing', as if it did not exist.
create or replace function kids_private.own_class(u kids_private.who, p_id uuid) returns public.kids_classes
language plpgsql stable set search_path = public, pg_temp as $$
declare c kids_classes;
begin
  perform kids_private.teacher(u);
  select * into c from kids_classes where id = p_id;
  if c.id is null or (c.teacher <> u.id and u.role <> 'admin') then raise exception 'missing'; end if;
  return c;
end $$;

create or replace function kids_private.class_student(c public.kids_classes, p_student uuid) returns public.kids_students
language plpgsql stable set search_path = public, pg_temp as $$
declare s kids_students;
begin
  select * into s from kids_students where id = p_student and class = c.id and not deleted;
  if s.id is null then raise exception 'missing'; end if;
  return s;
end $$;

create or replace function kids_private.class_view(c public.kids_classes) returns jsonb language sql immutable as $$
  select jsonb_build_object('id', c.id, 'name', c.name, 'school', c.school, 'age', c.age, 'loginName', c.login_name,
    'joinCode', c.join_code, 'joinOpen', c.join_open and not c.closed, 'closed', c.closed) $$;

-- Caller's address, for limits on sign-in failures and certificate checks.
create or replace function kids_private.ip() returns text language sql stable as $$
  select coalesce(split_part(nullif(current_setting('request.headers', true), '')::json->>'x-forwarded-for', ',', 1), 'local') $$;

create or replace function kids_private.over(p_key text, p_max int, p_window interval) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select count(*) >= p_max from kids_hits where key = p_key and at > now() - p_window $$;

create or replace function kids_private.record(p_key text) returns void language plpgsql set search_path = public, pg_temp as $$
begin
  insert into kids_hits (key) values (p_key);
  if random() < 0.02 then delete from kids_hits where at < now() - interval '1 day'; end if;
end $$;

-- Counts an allowed action; refuses with 'rate' once the limit is reached.
create or replace function kids_private.take(p_key text, p_max int, p_window interval) returns void language plpgsql as $$
begin
  if kids_private.over(p_key, p_max, p_window) then raise exception 'rate'; end if;
  perform kids_private.record(p_key);
end $$;

-- Random code letters without I/O/0/1 (children copy them from a board). Same alphabet as shared/codes.js.
create or replace function kids_private.rand(n int) returns text language sql volatile set search_path = extensions, pg_temp as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(b, i) % 32 + 1, 1), '' order by i)
  from (select extensions.gen_random_bytes(n) as b) x, generate_series(0, n - 1) i $$;

-- shared/codes.js validNickname / nicknameKey.
create or replace function kids_private.nickname(v text) returns text language sql immutable as $$
  select case when n ~ '^[[:alpha:][:digit:]֑-ׇ _-]{2,24}$' then n end
  from (select regexp_replace(btrim(normalize(coalesce(v, ''), NFC), E' \t\r\n'), '\s+', ' ', 'g') as n) x $$;

create or replace function kids_private.hash(p text) returns text language sql volatile set search_path = extensions, pg_temp as $$
  select extensions.crypt(p, extensions.gen_salt('bf', 8)) $$;

create or replace function kids_private.matches(p text, stored text) returns boolean language sql stable set search_path = extensions, pg_temp as $$
  select coalesce(stored, '') <> '' and extensions.crypt(coalesce(p, ''), stored) = stored $$;

create or replace function kids_private.sha(t text) returns text language sql immutable as $$
  select encode(sha256(convert_to(t, 'UTF8')), 'hex') $$;

-- shared/fingerprint.js canonical(): keys sorted, no spaces, so a fingerprint can be recomputed anywhere.
create or replace function kids_private.canonical(v jsonb) returns text language sql immutable as $$
  select case jsonb_typeof(v)
    when 'object' then '{' || coalesce((select string_agg(to_json(e.key)::text || ':' || kids_private.canonical(e.value), ',' order by e.key collate "C")
      from jsonb_each(v) e), '') || '}'
    when 'array' then '[' || coalesce((select string_agg(kids_private.canonical(a.value), ',' order by a.ord)
      from jsonb_array_elements(v) with ordinality a(value, ord)), '') || ']'
    when 'null' then 'null'
    else coalesce(v::text, 'null') end $$;

create or replace function kids_private.now_iso() returns text language sql volatile as $$
  select to_char(clock_timestamp() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') $$;

-- shared/model.js validateWork: the same checks and the same error keys, first error first.
create or replace function kids_private.validate(w jsonb, p_publish boolean) returns text[] language plpgsql immutable as $$
declare
  e text[] := '{}';
  areas text[] := array['house', 'vehicle', 'aircraft', 'ship', 'factory', 'city', 'robot', 'other'];
  props text[] := array['keeps', 'heals', 'senses', 'adapts', 'learns', 'grows'];
  p jsonb; ps jsonb; cl jsonb; how jsonb; item record; f text;
begin
  if w is null or jsonb_typeof(w) <> 'object' then return array['invalid']; end if;
  if jsonb_typeof(w->'title') is distinct from 'string' or btrim(w->>'title', E' \t\r\n') = '' then e := array_append(e, 'titleRequired'); end if;
  ps := coalesce(nullif(w->'properties', 'null'), '[]');
  p := coalesce(nullif(w->'parents', 'null'), '[]');
  cl := coalesce(nullif(w->'closed', 'null'), '{"how":{},"details":""}');
  if coalesce(jsonb_typeof(w->'title'), 'string') not in ('string', 'null') or coalesce(jsonb_typeof(w->'idea'), 'string') <> 'string'
    or coalesce(jsonb_typeof(w->'area'), 'string') <> 'string' or jsonb_typeof(ps) <> 'array' or jsonb_typeof(p) <> 'array'
    or jsonb_typeof(cl) <> 'object' or coalesce(jsonb_typeof(cl->'details'), 'string') <> 'string'
    or coalesce(jsonb_typeof(cl->'how'), 'object') <> 'object' then
    return array['invalid'] || e;
  end if;
  if exists (select 1 from jsonb_array_elements(ps) x where jsonb_typeof(x) <> 'string' or not (x #>> '{}') = any (props))
    or (select count(*) <> count(distinct x) from jsonb_array_elements(ps) x) then e := array_append(e, 'invalid'); end if;
  if coalesce(w->>'area', '') <> '' and not (w->>'area') = any (areas) then e := array_append(e, 'invalid'); end if;
  if exists (select 1 from jsonb_array_elements(p) x where jsonb_typeof(x) <> 'string')
    or (select count(*) <> count(distinct x) from jsonb_array_elements(p) x) then e := array_append(e, 'invalid'); end if;
  if jsonb_array_length(p) > 5 then e := array_append(e, 'tooManyParents'); end if;
  if length(coalesce(w->>'title', '')) > 120 or length(coalesce(w->>'idea', '')) > 300 or length(coalesce(cl->>'details', '')) > 20000 then
    e := array_append(e, 'tooLong');
  end if;
  how := coalesce(nullif(cl->'how', 'null'), '{}');
  for item in select key, value from jsonb_each(how) loop
    if not item.key = any (props) or jsonb_typeof(item.value) <> 'object' then e := array_append(e, 'invalid'); continue; end if;
    foreach f in array array['senses', 'does', 'result'] loop
      if coalesce(jsonb_typeof(item.value->f), 'null') not in ('string', 'null') then e := array_append(e, 'invalid');
      elsif length(coalesce(item.value->>f, '')) > 2000 then e := array_append(e, 'tooLong'); end if;
    end loop;
  end loop;
  if p_publish then
    if btrim(coalesce(w->>'idea', ''), E' \t\r\n') = '' then e := array_append(e, 'ideaRequired'); end if;
    if coalesce(w->>'area', '') = '' then e := array_append(e, 'areaRequired'); end if;
    if jsonb_array_length(ps) = 0 then e := array_append(e, 'propertyRequired'); end if;
    if coalesce(w->>'picture', '') = '' then e := array_append(e, 'pictureRequired'); end if;
  end if;
  return array(select distinct on (x) x from unnest(e) with ordinality u(x, o) order by x, o);
end $$;

-- First error in the order validateWork reports them.
create or replace function kids_private.first_error(w jsonb, p_publish boolean) returns text language sql immutable as $$
  select x from unnest(kids_private.validate(w, p_publish)) with ordinality u(x, o)
  order by array_position(array['invalid', 'titleRequired', 'tooManyParents', 'tooLong', 'ideaRequired', 'areaRequired',
    'propertyRequired', 'pictureRequired'], x) limit 1 $$;

-- shared/model.js cleanWork: only known fields are kept.
create or replace function kids_private.clean(w jsonb, p_parents jsonb, p_picture text) returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'title', regexp_replace(w->>'title', '^\s+|\s+$', '', 'g'),
    'idea', regexp_replace(coalesce(w->>'idea', ''), '^\s+|\s+$', '', 'g'),
    'area', coalesce(w->>'area', ''),
    'properties', coalesce(nullif(w->'properties', 'null'), '[]'),
    'parents', p_parents,
    'picture', to_jsonb(p_picture),
    'closed', jsonb_build_object(
      'how', coalesce((select jsonb_object_agg(k, jsonb_build_object('senses', coalesce(a->>'senses', ''), 'does', coalesce(a->>'does', ''), 'result', coalesce(a->>'result', '')))
        from (select k, w->'closed'->'how'->k as a from unnest(array['keeps', 'heals', 'senses', 'adapts', 'learns', 'grows']) k) h
        where a is not null and a <> 'null' and a <> 'false'), '{}'),
      'details', coalesce(w->'closed'->>'details', ''))) $$;

create or replace function kids_private.open_part(d jsonb) returns jsonb language sql immutable as $$
  select jsonb_build_object('title', d->'title', 'idea', d->'idea', 'area', d->'area', 'properties', d->'properties',
    'parents', d->'parents', 'picture', d->'picture') $$;

-- A new version: fingerprint of {work, version, savedAt} and a random certificate number.
create or replace function kids_private.add_version(w public.kids_works, p_data jsonb) returns jsonb
language plpgsql set search_path = public, pg_temp as $$
declare v int := w.version + 1; saved text := kids_private.now_iso(); fp text; cert text;
begin
  fp := kids_private.sha(kids_private.canonical(jsonb_build_object('work', p_data, 'version', v, 'savedAt', saved)));
  loop
    cert := 'FI-' || kids_private.rand(8);
    exit when not exists (select 1 from kids_versions where certificate = cert);
  end loop;
  insert into kids_versions (work, version, saved_at, data, fingerprint, certificate) values (w.id, v, saved, p_data, fp, cert);
  update kids_works set version = v, data = p_data, updated = saved::timestamptz where id = w.id;
  return jsonb_build_object('id', w.id, 'version', v, 'fingerprint', fp, 'certificate', cert, 'savedAt', saved);
end $$;

create or replace function kids_private.latest(p_work uuid) returns text language sql stable set search_path = public, pg_temp as $$
  select certificate from kids_versions where work = p_work order by version desc limit 1 $$;

create or replace function kids_private.iso(t timestamptz) returns text language sql immutable as $$
  select to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') $$;

create or replace function kids_private.work_view(w public.kids_works, lvl text) returns jsonb
language plpgsql stable set search_path = public, pg_temp as $$
declare who record; r jsonb;
begin
  select s.nickname, c.school, c.name as class_name, s.consent into who
    from kids_students s join kids_classes c on c.id = s.class where s.id = w.author;
  r := jsonb_build_object('id', w.id, 'status', w.status, 'help', w.help, 'hidden', w.hidden, 'version', w.version,
    'created', kids_private.iso(w.created), 'updated', kids_private.iso(w.updated), 'mine', lvl = 'author',
    'author', jsonb_build_object('nickname', who.nickname, 'school', who.school, 'className', who.class_name),
    'work', case when lvl = 'author' then w.data else kids_private.open_part(w.data) end,
    'certificate', kids_private.latest(w.id));
  if lvl = 'author' then
    r := r || jsonb_build_object('consent', who.consent, 'versions', coalesce((select jsonb_agg(jsonb_build_object('version', version,
      'savedAt', saved_at, 'fingerprint', fingerprint, 'certificate', certificate) order by version desc) from kids_versions where work = w.id), '[]'));
  end if;
  return r;
end $$;

-- Keeps only area and properties (for the research export); everything the child wrote or drew is removed.
create or replace function kids_private.delete_work(p_id uuid) returns void language plpgsql set search_path = public, pg_temp as $$
begin
  update kids_works set facts = jsonb_build_object('area', data->'area', 'properties', data->'properties') where id = p_id;
  update kids_works set status = 'deleted', data = null, picture = null, picture_type = null, picture_sha = null, help = false where id = p_id;
  update kids_versions set data = null where work = p_id;
  delete from kids_notifications where work = p_id or review in (select id from kids_reviews where work = p_id);
  update kids_reports set review = null where review in (select id from kids_reviews where work = p_id);
  delete from kids_reviews where work = p_id;
end $$;

create or replace function kids_private.start_session(p_student uuid) returns text
language plpgsql set search_path = public, extensions, pg_temp as $$
declare token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  delete from kids_sessions where expires < now();
  insert into kids_sessions (token, student, expires) values (kids_private.sha(token), p_student, now() + interval '7 days');
  return token;
end $$;

create or replace function kids_private.node(u kids_private.who, w public.kids_works) returns jsonb
language sql stable set search_path = public, pg_temp as $$
  select case
    when w.status = 'deleted' then jsonb_build_object('id', w.id, 'state', 'deleted')
    when kids_private.access(u, w) is null then jsonb_build_object('id', w.id, 'state', 'hidden')
    else jsonb_build_object('id', w.id, 'title', w.data->>'title', 'nickname', (select nickname from kids_students where id = w.author)) end $$;

-- ───────────────────────── accounts ─────────────────────────
create or replace function public.kids_session(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.who(p_token, false); r record;
begin
  if u.id is null then
    -- Signed in to Supabase but not yet a kids teacher: the site finishes the profile from the sign-up form.
    return jsonb_build_object('user', null, 'profileMissing', auth.uid() is not null);
  end if;
  if u.role = 'student' then
    select s.nickname, s.consent, s.must_change, c.id as class_id, c.name as class_name, c.school into r
      from kids_students s join kids_classes c on c.id = s.class where s.id = u.id;
    return jsonb_build_object('user', jsonb_build_object('id', u.id, 'role', 'student', 'status', 'approved', 'nickname', r.nickname,
      'classId', r.class_id, 'className', r.class_name, 'school', r.school, 'consent', r.consent)
      || case when r.must_change then '{"mustChange":true}'::jsonb else '{}'::jsonb end);
  end if;
  select name, school into r from kids_staff where id = u.id;
  return jsonb_build_object('user', jsonb_build_object('id', u.id, 'role', u.role, 'status', u.status, 'name', r.name, 'school', r.school));
end $$;

-- After sign-up (and email confirmation) the teacher's profile is created from the sign-up form.
-- An email listed in kids_admins becomes the admin; everyone else waits for the admin's approval.
create or replace function public.kids_staff_join(p_name text, p_school text, p_city text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare n text := btrim(coalesce(p_name, '')); s text := btrim(coalesce(p_school, '')); c text := btrim(coalesce(p_city, ''));
  mail text; admin boolean;
begin
  if auth.uid() is null then raise exception 'signIn'; end if;
  if n = '' or s = '' or c = '' then raise exception 'fieldsRequired'; end if;
  if length(n) > 120 or length(s) > 120 or length(c) > 120 then raise exception 'tooLong'; end if;
  select lower(email) into mail from auth.users where id = auth.uid();
  admin := exists (select 1 from kids_admins where lower(email) = mail);
  insert into kids_staff (id, role, status, name, school, city)
    values (auth.uid(), case when admin then 'admin' else 'teacher' end, case when admin then 'approved' else 'pending' end, n, s, c)
    on conflict (id) do nothing;
  return public.kids_session(null);
end $$;

create or replace function public.kids_admin_teachers(p_token text, p_status text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform kids_private.admin(kids_private.who(p_token));
  return coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name, 'email', u.email, 'school', k.school, 'city', k.city,
    'status', k.status, 'created', kids_private.iso(k.created)) order by k.created)
    from kids_staff k left join auth.users u on u.id = k.id where k.role = 'teacher' and k.status = coalesce(nullif(p_status, ''), 'pending')), '[]');
end $$;

create or replace function public.kids_approve_teacher(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform kids_private.admin(kids_private.who(p_token));
  update kids_staff set status = 'approved' where id = p_id and role = 'teacher' and status = 'pending';
  if not found then raise exception 'missing'; end if;
  return '{}';
end $$;

create or replace function public.kids_create_class(p_token text, p_name text, p_school text, p_age text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.teacher(kids_private.who(p_token)); n text := btrim(coalesce(p_name, ''));
  s text := btrim(coalesce(p_school, '')); c kids_classes; login text; code text;
begin
  if n = '' or s = '' then raise exception 'fieldsRequired'; end if;
  if length(n) > 80 or length(s) > 120 then raise exception 'tooLong'; end if;
  if p_age is null or p_age not in ('teen', 'young') then raise exception 'invalid'; end if;
  loop login := lower(kids_private.rand(5)); exit when not exists (select 1 from kids_classes where login_name = login); end loop;
  loop code := kids_private.rand(6); exit when not exists (select 1 from kids_classes where join_code = code); end loop;
  insert into kids_classes (teacher, name, school, age, login_name, join_code) values (u.id, n, s, p_age, login, code) returning * into c;
  return kids_private.class_view(c);
end $$;

create or replace function public.kids_classes_list(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.teacher(kids_private.who(p_token));
begin
  return coalesce((select jsonb_agg(kids_private.class_view(c) order by c.closed, c.created) from kids_classes c where c.teacher = u.id), '[]');
end $$;

create or replace function public.kids_class(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin return kids_private.class_view(kids_private.own_class(kids_private.who(p_token), p_id)); end $$;

create or replace function public.kids_new_code(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare c kids_classes := kids_private.own_class(kids_private.who(p_token), p_id); code text;
begin
  if c.closed then raise exception 'classClosed'; end if;
  loop code := kids_private.rand(6); exit when not exists (select 1 from kids_classes where join_code = code); end loop;
  update kids_classes set join_code = code where id = c.id returning * into c;
  return kids_private.class_view(c);
end $$;

create or replace function public.kids_set_join(p_token text, p_id uuid, p_open boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare c kids_classes := kids_private.own_class(kids_private.who(p_token), p_id);
begin
  if c.closed then raise exception 'classClosed'; end if;
  update kids_classes set join_open = coalesce(p_open, false) where id = c.id returning * into c;
  return kids_private.class_view(c);
end $$;

create or replace function public.kids_close_class(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare c kids_classes := kids_private.own_class(kids_private.who(p_token), p_id);
begin
  update kids_classes set closed = true, join_open = false where id = c.id;
  return '{}';
end $$;

create or replace function public.kids_class_students(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare c kids_classes := kids_private.own_class(kids_private.who(p_token), p_id);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'nickname', s.nickname, 'consent', s.consent,
      'published', (select count(*) from kids_works w where w.author = s.id and w.status = 'published'),
      'helpRequests', (select count(*) from kids_works w where w.author = s.id and w.status <> 'deleted' and w.help),
      'helpWorks', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'title', w.data->>'title') order by w.updated desc)
        from kids_works w where w.author = s.id and w.status <> 'deleted' and w.help), '[]')) order by s.nickname_key)
    from kids_students s where s.class = c.id and not s.deleted), '[]');
end $$;

create or replace function public.kids_set_consent(p_token text, p_class uuid, p_student uuid, p_consent boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.who(p_token); c kids_classes := kids_private.own_class(u, p_class);
  s kids_students := kids_private.class_student(c, p_student);
begin
  if not coalesce(p_consent, false) and u.role <> 'admin'
    and exists (select 1 from kids_works where author = s.id and status = 'published') then raise exception 'consentLocked'; end if;
  update kids_students set consent = coalesce(p_consent, false) where id = s.id;
  if not coalesce(p_consent, false) then update kids_works set status = 'draft' where author = s.id and status = 'published'; end if;
  return '{}';
end $$;

-- Temporary password: the child must choose their own before seeing anything, and is told it was reset.
create or replace function public.kids_reset_password(p_token text, p_class uuid, p_student uuid, p_password text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare c kids_classes := kids_private.own_class(kids_private.who(p_token), p_class); s kids_students := kids_private.class_student(c, p_student);
begin
  if p_password is null or length(p_password) < 6 or length(p_password) > 200 then raise exception 'passwordShort'; end if;
  update kids_students set password = kids_private.hash(p_password), must_change = true where id = s.id;
  delete from kids_sessions where student = s.id;
  insert into kids_notifications (account, kind) values (s.id, 'passwordReset');
  return '{}';
end $$;

-- Sign-in failures are counted per address and returned as {error}, not raised: a raise would undo the count.
create or replace function public.kids_student_join(p_code text, p_nickname text, p_password text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare c kids_classes; nick text := kids_private.nickname(p_nickname); id uuid; key text := 'fail:' || kids_private.ip();
begin
  if kids_private.over(key, 10, interval '15 minutes') then raise exception 'rate'; end if;
  select * into c from kids_classes where join_code = upper(btrim(coalesce(p_code, '')));
  if c.id is null then perform kids_private.record(key); return '{"error":"codeUnknown"}'; end if;
  if not c.join_open or c.closed then raise exception 'joinClosed'; end if;
  if nick is null then raise exception 'nicknameInvalid'; end if;
  if p_password is null or length(p_password) < 6 or length(p_password) > 200 then raise exception 'passwordShort'; end if;
  if exists (select 1 from kids_students where class = c.id and nickname_key = lower(nick)) then raise exception 'nicknameTaken'; end if;
  begin
    insert into kids_students (class, nickname, nickname_key, password) values (c.id, nick, lower(nick), kids_private.hash(p_password)) returning kids_students.id into id;
  exception when unique_violation then raise exception 'nicknameTaken';
  end;
  return jsonb_build_object('token', kids_private.start_session(id));
end $$;

create or replace function public.kids_student_login(p_login text, p_nickname text, p_password text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare s kids_students; key text := 'fail:' || kids_private.ip();
begin
  if kids_private.over(key, 10, interval '15 minutes') then raise exception 'rate'; end if;
  select st.* into s from kids_classes c join kids_students st on st.class = c.id
    where c.login_name = lower(btrim(coalesce(p_login, ''))) and st.nickname_key = lower(kids_private.nickname(p_nickname)) and not st.deleted;
  if s.id is null or not kids_private.matches(p_password, s.password) then
    perform kids_private.record(key);
    return '{"error":"wrongPassword"}';
  end if;
  return jsonb_build_object('token', kids_private.start_session(s.id));
end $$;

create or replace function public.kids_student_password(p_token text, p_current text, p_password text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.student(kids_private.who(p_token, false)); stored text;
begin
  if p_password is null or length(p_password) < 6 or length(p_password) > 200 then raise exception 'passwordShort'; end if;
  select password into stored from kids_students where id = u.id;
  if u.must_change then
    if kids_private.matches(p_password, stored) then raise exception 'samePassword'; end if;
  elsif not kids_private.matches(p_current, stored) then raise exception 'wrongPassword';
  end if;
  update kids_students set password = kids_private.hash(p_password), must_change = false where id = u.id;
  return '{}';
end $$;

create or replace function public.kids_logout(p_token text) returns jsonb
language sql security definer set search_path = public, pg_temp as $$
  delete from kids_sessions where token = kids_private.sha(coalesce(p_token, '')) returning '{}'::jsonb $$;

-- A child's account goes with all their works; an adult's kids profile only when they have no classes left.
-- (The adult's Supabase account itself is shared with the Living Things portal and stays.)
create or replace function public.kids_delete_account(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.signed(kids_private.who(p_token)); w uuid;
begin
  if u.role = 'student' then
    for w in select id from kids_works where author = u.id and status <> 'deleted' loop perform kids_private.delete_work(w); end loop;
    delete from kids_notifications where account = u.id or review in (select id from kids_reviews where author = u.id);
    update kids_reports set review = null where review in (select id from kids_reviews where author = u.id);
    delete from kids_reviews where author = u.id;
    update kids_students set nickname = null, nickname_key = null, password = '', deleted = true where id = u.id;
    delete from kids_sessions where student = u.id;
  else
    if exists (select 1 from kids_classes where teacher = u.id) then raise exception 'hasClasses'; end if;
    delete from kids_staff where id = u.id;
  end if;
  return '{}';
end $$;

-- ───────────────────────── works ─────────────────────────
create or replace function public.kids_my_works(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.student(kids_private.who(p_token));
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'status', w.status, 'help', w.help, 'hidden', w.hidden,
    'title', w.data->>'title', 'hasPicture', w.picture_sha is not null, 'updated', kids_private.iso(w.updated),
    'certificate', kids_private.latest(w.id)) order by w.updated desc) from kids_works w where w.author = u.id and w.status <> 'deleted'), '[]');
end $$;

create or replace function public.kids_save_work(p_token text, p_work jsonb, p_id uuid, p_version int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.student(kids_private.who(p_token)); w kids_works; err text; seq bigint;
  old jsonb := '[]'; merged jsonb; parent kids_works; pid text; data jsonb;
begin
  err := kids_private.first_error(p_work, false);
  if err is not null then raise exception '%', err; end if;
  if p_id is not null then
    select * into w from kids_works where id = p_id and author = u.id and status <> 'deleted' for update;
    if w.id is null then raise exception 'missing'; end if;
    if w.version is distinct from p_version then raise exception 'stale'; end if;
    seq := w.seq;
    old := coalesce(w.data->'parents', '[]');
  else
    seq := nextval('kids_work_seq');
  end if;
  -- "Grew from": only older works the child may see; a parent once recorded is never removed.
  for pid in select jsonb_array_elements_text(coalesce(nullif(p_work->'parents', 'null'), '[]')) loop
    continue when old ? pid;
    parent := null;
    if pid ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select * into parent from kids_works where id = pid::uuid;
    end if;
    if parent.id is null or parent.id = w.id or parent.status = 'deleted' or parent.seq >= seq
      or not (parent.author = u.id or (parent.status = 'published' and not parent.hidden)) then raise exception 'invalidParent'; end if;
  end loop;
  select coalesce(jsonb_agg(x order by o), '[]') into merged from (
    select distinct on (x) x, o from (select x, o from jsonb_array_elements_text(old) with ordinality a(x, o)
      union all select x, o + 1000 from jsonb_array_elements_text(coalesce(nullif(p_work->'parents', 'null'), '[]')) with ordinality b(x, o)) y
    order by x, o) z;
  data := kids_private.clean(p_work, merged, w.picture_sha);
  if w.status = 'published' then
    err := kids_private.first_error(data, true);
    if err is not null then raise exception '%', err; end if;
  end if;
  if w.id is null then
    insert into kids_works (author, class, status, version, seq, data) values (u.id, u.class_id, 'draft', 0, seq, '{}') returning * into w;
  end if;
  delete from kids_lineage where child = w.id;
  insert into kids_lineage (child, parent) select w.id, x::uuid from jsonb_array_elements_text(merged) x;
  return kids_private.add_version(w, data);
end $$;

create or replace function public.kids_work(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.who(p_token); w kids_works := kids_private.visible(u, p_id);
begin return kids_private.work_view(w, kids_private.access(u, w)); end $$;

-- The picture arrives as base64 (JPEG or WebP, at most 400 KB) and is checked by its first bytes.
create or replace function public.kids_set_picture(p_token text, p_id uuid, p_type text, p_data text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.student(kids_private.who(p_token)); w kids_works; b bytea; ok boolean; h text;
begin
  if length(coalesce(p_data, '')) > 560000 then raise exception 'large'; end if;
  begin b := decode(coalesce(p_data, ''), 'base64'); exception when others then raise exception 'pictureInvalid'; end;
  if length(b) > 409600 then raise exception 'large'; end if;
  ok := length(b) > 12 and case p_type
    when 'image/jpeg' then get_byte(b, 0) = 255 and get_byte(b, 1) = 216 and get_byte(b, 2) = 255
    when 'image/webp' then substring(b from 1 for 4) = '\x52494646'::bytea and substring(b from 9 for 4) = '\x57454250'::bytea
    else false end;
  if not ok then raise exception 'pictureInvalid'; end if;
  select * into w from kids_works where id = p_id and author = u.id and status <> 'deleted' for update;
  if w.id is null then raise exception 'missing'; end if;
  h := encode(sha256(b), 'hex');
  update kids_works set picture = b, picture_type = p_type, picture_sha = h where id = w.id;
  return kids_private.add_version(w, w.data || jsonb_build_object('picture', h));
end $$;

create or replace function public.kids_picture(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare w kids_works := kids_private.visible(kids_private.who(p_token), p_id);
begin
  if w.picture is null then raise exception 'missing'; end if;
  return jsonb_build_object('type', w.picture_type, 'data', encode(w.picture, 'base64'));
end $$;

create or replace function public.kids_publish(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.student(kids_private.who(p_token)); w kids_works; err text;
begin
  select * into w from kids_works where id = p_id and author = u.id and status <> 'deleted';
  if w.id is null then raise exception 'missing'; end if;
  if not (select consent from kids_students where id = u.id) then raise exception 'consentMissing'; end if;
  err := kids_private.first_error(w.data, true);
  if err is not null then raise exception '%', err; end if;
  update kids_works set status = 'published', updated = now() where id = w.id;
  return '{}';
end $$;

create or replace function public.kids_unpublish(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.student(kids_private.who(p_token));
begin
  update kids_works set status = 'draft' where id = p_id and author = u.id and status <> 'deleted';
  if not found then raise exception 'missing'; end if;
  return '{}';
end $$;

create or replace function public.kids_set_help(p_token text, p_id uuid, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.student(kids_private.who(p_token));
begin
  update kids_works set help = coalesce(p_on, false) where id = p_id and author = u.id and status <> 'deleted';
  if not found then raise exception 'missing'; end if;
  return '{}';
end $$;

create or replace function public.kids_delete_work(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.student(kids_private.who(p_token));
begin
  if not exists (select 1 from kids_works where id = p_id and author = u.id and status <> 'deleted') then raise exception 'missing'; end if;
  perform kids_private.delete_work(p_id);
  return '{}';
end $$;

-- ───────────────────────── gallery, reviews, notifications, reports ─────────────────────────
create or replace function public.kids_gallery(p_token text, p_area text, p_property text, p_q text, p_page int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.signed(kids_private.who(p_token)); pg int := greatest(1, coalesce(p_page, 1));
  q text := lower(left(btrim(coalesce(p_q, '')), 100)); rows jsonb;
begin
  if not kids_private.member(u) then raise exception 'teacherPending'; end if;
  select coalesce(jsonb_agg(item order by o), '[]') into rows from (
    select jsonb_build_object('id', w.id, 'title', w.data->>'title', 'idea', w.data->>'idea', 'area', w.data->>'area',
      'properties', w.data->'properties', 'nickname', s.nickname, 'school', c.school, 'hasPicture', w.picture_sha is not null,
      'updated', kids_private.iso(w.updated),
      'children', (select count(*) from kids_lineage l join kids_works k on k.id = l.child where l.parent = w.id and k.status = 'published' and not k.hidden)) as item,
      row_number() over (order by w.updated desc, w.seq desc) as o
    from kids_works w join kids_students s on s.id = w.author join kids_classes c on c.id = w.class
    where w.status = 'published' and not w.hidden
      and (coalesce(p_area, '') = '' or w.data->>'area' = p_area)
      and (coalesce(p_property, '') = '' or w.data->'properties' ? p_property)
      and (q = '' or strpos(lower(w.data->>'title'), q) > 0 or strpos(lower(w.data->>'idea'), q) > 0)
    order by w.updated desc, w.seq desc limit 25 offset (pg - 1) * 24) x;
  return jsonb_build_object('items', coalesce((select jsonb_agg(e order by i) from jsonb_array_elements(rows) with ordinality a(e, i) where i <= 24), '[]'),
    'page', pg, 'more', jsonb_array_length(rows) > 24);
end $$;

create or replace function public.kids_lineage(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.who(p_token); w kids_works;
begin
  if not kids_private.member(kids_private.signed(u)) then raise exception 'teacherPending'; end if;
  w := kids_private.visible(u, p_id);
  return jsonb_build_object(
    'parents', coalesce((select jsonb_agg(kids_private.node(u, p) order by p.seq) from kids_lineage l join kids_works p on p.id = l.parent where l.child = w.id), '[]'),
    'children', coalesce((select jsonb_agg(kids_private.node(u, c) order by c.seq) from kids_lineage l join kids_works c on c.id = l.child where l.parent = w.id), '[]'));
end $$;

create or replace function public.kids_reviews(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.who(p_token); w kids_works;
begin
  if not kids_private.member(kids_private.signed(u)) then raise exception 'teacherPending'; end if;
  w := kids_private.visible(u, p_id);
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'text', r.text, 'created', kids_private.iso(r.created),
      'role', coalesce(k.role, 'student'), 'author', coalesce(s.nickname, k.name), 'mine', r.author = u.id) order by r.created, r.n)
    from kids_reviews r left join kids_students s on s.id = r.author left join kids_staff k on k.id = r.author
    where r.work = w.id and not r.hidden), '[]');
end $$;

-- Adults outside the child's class do not write to children: a teacher reviews only own-class works.
create or replace function public.kids_add_review(p_token text, p_id uuid, p_text text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.who(p_token); w kids_works; lvl text; v text := btrim(coalesce(p_text, '')); rid uuid;
begin
  if not kids_private.member(kids_private.signed(u)) then raise exception 'teacherPending'; end if;
  w := kids_private.visible(u, p_id);
  lvl := kids_private.access(u, w);
  if u.role = 'teacher' and not exists (select 1 from kids_classes where id = w.class and teacher = u.id) then raise exception 'forbidden'; end if;
  if not (w.status = 'published' or (w.help and u.role = 'teacher' and lvl = 'open')) then raise exception 'missing'; end if;
  if length(v) < 1 or length(v) > 1000 then raise exception 'reviewLength'; end if;
  perform kids_private.take('review:' || u.id, 10, interval '10 minutes');
  insert into kids_reviews (work, author, text) values (w.id, u.id, v) returning id into rid;
  if w.author <> u.id then
    insert into kids_notifications (account, kind, work, review) values (w.author, case when w.status = 'published' then 'review' else 'help' end, w.id, rid);
  end if;
  return jsonb_build_object('id', rid);
end $$;

create or replace function public.kids_delete_review(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.signed(kids_private.who(p_token)); r kids_reviews;
begin
  select * into r from kids_reviews where id = p_id;
  if r.id is null or not (r.author = u.id or u.role = 'admin') then raise exception 'missing'; end if;
  delete from kids_notifications where review = r.id;
  update kids_reports set review = null, resolved = true where review = r.id;
  delete from kids_reviews where id = r.id;
  return '{}';
end $$;

create or replace function public.kids_notifications(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.signed(kids_private.who(p_token));
begin
  return coalesce((select jsonb_agg(x order by o) from (
    select jsonb_build_object('id', n.id, 'kind', n.kind, 'work', n.work, 'created', kids_private.iso(n.created), 'read', n.read,
      'workTitle', w.data->>'title', 'text', left(r.text, 200)) as x, row_number() over (order by n.created desc, n.n desc) as o
    from kids_notifications n left join kids_works w on w.id = n.work left join kids_reviews r on r.id = n.review
    where n.account = u.id and (n.review is null or not r.hidden) order by n.created desc, n.n desc limit 50) y), '[]');
end $$;

create or replace function public.kids_read_notifications(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.signed(kids_private.who(p_token));
begin update kids_notifications set read = true where account = u.id; return '{}'; end $$;

create or replace function public.kids_report(p_token text, p_work uuid, p_review uuid, p_reason text, p_note text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.who(p_token); r kids_reviews; wid uuid; rid uuid;
begin
  if not kids_private.member(kids_private.signed(u)) then raise exception 'teacherPending'; end if;
  if p_reason is null or p_reason not in ('rude', 'personal', 'copied', 'other') then raise exception 'invalid'; end if;
  if p_review is not null then
    select * into r from kids_reviews where id = p_review and not hidden;
    if r.id is null then raise exception 'missing'; end if;
    perform kids_private.visible(u, r.work);
    rid := r.id; wid := r.work;
  else
    wid := (kids_private.visible(u, p_work)).id;
  end if;
  perform kids_private.take('report:' || u.id, 20, interval '1 hour');
  insert into kids_reports (reporter, work, review, reason, note) values (u.id, wid, rid, p_reason, left(btrim(coalesce(p_note, '')), 500));
  return '{}';
end $$;

create or replace function public.kids_admin_reports(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform kids_private.admin(kids_private.who(p_token));
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'reason', p.reason, 'note', p.note, 'created', kids_private.iso(p.created),
      'work', case when p.work is not null then jsonb_build_object('id', p.work, 'title', w.data->>'title', 'status', w.status, 'hidden', w.hidden) end,
      'review', case when p.review is not null then jsonb_build_object('id', p.review, 'text', r.text, 'hidden', r.hidden) end) order by p.created)
    from kids_reports p left join kids_works w on w.id = p.work left join kids_reviews r on r.id = p.review where not p.resolved), '[]');
end $$;

create or replace function public.kids_resolve_report(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform kids_private.admin(kids_private.who(p_token));
  update kids_reports set resolved = true where id = p_id;
  return '{}';
end $$;

create or replace function public.kids_hide_work(p_token text, p_id uuid, p_hidden boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform kids_private.admin(kids_private.who(p_token));
  update kids_works set hidden = coalesce(p_hidden, false) where id = p_id and status <> 'deleted';
  if not found then raise exception 'missing'; end if;
  if p_hidden then update kids_reports set resolved = true where work = p_id and review is null; end if;
  return '{}';
end $$;

create or replace function public.kids_hide_review(p_token text, p_id uuid, p_hidden boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform kids_private.admin(kids_private.who(p_token));
  update kids_reviews set hidden = coalesce(p_hidden, false) where id = p_id;
  if not found then raise exception 'missing'; end if;
  if p_hidden then update kids_reports set resolved = true where review = p_id; end if;
  return '{}';
end $$;

-- For research on inheritance and collective memory: structure only — no names, schools, texts or pictures.
create or replace function public.kids_export(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare map jsonb := '{"keeps":["preservation","regulation"],"heals":["recovery"],"senses":["diagnosis"],"adapts":["adaptation"],"learns":["inheritance"],"grows":[]}';
begin
  perform kids_private.admin(kids_private.who(p_token));
  return jsonb_build_object('exportedAt', kids_private.now_iso(), 'works', coalesce((select jsonb_agg(jsonb_build_object(
      'id', w.id, 'status', w.status, 'area', nullif(f->>'area', ''), 'properties', coalesce(f->'properties', '[]'),
      'portalProperties', coalesce((select jsonb_agg(distinct pp) from jsonb_array_elements_text(coalesce(f->'properties', '[]')) p,
        jsonb_array_elements_text(map->p) pp), '[]'),
      'created', kids_private.iso(w.created),
      'versions', coalesce((select jsonb_agg(jsonb_build_object('savedAt', v.saved_at, 'fingerprint', v.fingerprint) order by v.version)
        from kids_versions v where v.work = w.id), '[]'),
      'parents', coalesce((select jsonb_agg(l.parent) from kids_lineage l where l.child = w.id), '[]')) order by w.seq)
    from (select *, coalesce(data, facts, '{}') as f from kids_works) w), '[]'));
end $$;

-- Public check of a certificate. Numbers are random, so they cannot be listed one by one. The title only for a
-- work that is published and not hidden (its current title); the author always sees their own. Nickname and
-- school only to signed-in members.
create or replace function public.kids_verify(p_token text, p_number text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who; r record; res jsonb;
begin
  perform kids_private.take('verify:' || kids_private.ip(), 60, interval '1 minute');
  begin u := kids_private.who(p_token); exception when others then u := null; end;
  select v.certificate, v.saved_at, v.fingerprint, v.data as version_data, w.data as work_data, w.status, w.hidden, w.author, s.nickname, c.school into r
    from kids_versions v join kids_works w on w.id = v.work join kids_students s on s.id = w.author join kids_classes c on c.id = w.class
    where v.certificate = upper(btrim(coalesce(p_number, '')));
  if r.certificate is null then raise exception 'missing'; end if;
  res := jsonb_build_object('number', r.certificate, 'savedAt', r.saved_at, 'fingerprint', r.fingerprint, 'state', 'private', 'title', null);
  if r.status = 'deleted' then return res || '{"state":"removed"}'; end if;
  if u.id is not null and r.author = u.id then
    return res || jsonb_build_object('state', 'ok', 'title', r.version_data->>'title', 'nickname', r.nickname, 'school', r.school);
  end if;
  if r.status = 'published' and not r.hidden then
    res := res || jsonb_build_object('state', 'ok', 'title', r.work_data->>'title');
    if kids_private.member(u) then res := res || jsonb_build_object('nickname', r.nickname, 'school', r.school); end if;
  end if;
  return res;
end $$;
