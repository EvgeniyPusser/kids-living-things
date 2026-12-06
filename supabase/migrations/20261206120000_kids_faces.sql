-- Faces in pictures (2026-12-06). The browser looks for a face before upload (MediaPipe, on the child's device).
-- No face: the picture is open like before. A face: only the author, the class teacher and the admin see it,
-- until the class teacher approves it (the teacher holds the parents' consent). Rejected: stays hidden from others.
-- Safe to run again.

alter table public.kids_works add column if not exists picture_state text not null default 'clear';
alter table public.kids_works add column if not exists picture_at timestamptz;
do $$ begin
  alter table public.kids_works add constraint kids_works_picture_state
    check (picture_state in ('clear', 'face', 'approved', 'rejected'));
exception when duplicate_object then null; end $$;

-- May this person see the picture of the work? (The work itself is checked by kids_private.access.)
create or replace function kids_private.picture_open(u kids_private.who, w public.kids_works) returns boolean
language plpgsql stable set search_path = public, pg_temp as $$
begin
  if w.picture_state in ('clear', 'approved') then return true; end if;
  if u.id is null then return false; end if;
  if w.author = u.id or u.role = 'admin' then return true; end if;
  return u.role = 'teacher' and exists (select 1 from kids_classes c where c.id = w.class and c.teacher = u.id);
end $$;

-- Who decides about a face: the class teacher and the admin.
create or replace function kids_private.picture_judge(u kids_private.who, w public.kids_works) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select u.id is not null and (u.role = 'admin' or (u.role = 'teacher' and u.status = 'approved'
    and exists (select 1 from kids_classes c where c.id = w.class and c.teacher = u.id))) $$;

drop function if exists public.kids_set_picture(text, uuid, text, text);
create or replace function public.kids_set_picture(p_token text, p_id uuid, p_type text, p_data text, p_face boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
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
  update kids_works set picture = b, picture_type = p_type, picture_sha = h, picture_at = now(),
    picture_state = case when coalesce(p_face, false) then 'face' else 'clear' end where id = w.id;
  return kids_private.add_version(w, w.data || jsonb_build_object('picture', h));
end $$;

create or replace function public.kids_picture(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.who(p_token); w kids_works := kids_private.visible(u, p_id);
begin
  if w.picture is null or not kids_private.picture_open(u, w) then raise exception 'missing'; end if;
  return jsonb_build_object('type', w.picture_type, 'data', encode(w.picture, 'base64'));
end $$;

-- The work page: others do not get the picture while it waits for the teacher; those who may see it get its state.
create or replace function public.kids_work(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.who(p_token); w kids_works := kids_private.visible(u, p_id); r jsonb;
begin
  r := kids_private.work_view(w, kids_private.access(u, w));
  if w.picture_sha is null then return r; end if;
  if not kids_private.picture_open(u, w) then return jsonb_set(r, '{work,picture}', 'null'); end if;
  if w.picture_state in ('face', 'approved', 'rejected') and (w.author = u.id or kids_private.picture_judge(u, w)) then
    r := r || jsonb_build_object('pictureState', w.picture_state);
  end if;
  return r;
end $$;

create or replace function public.kids_my_works(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.student(kids_private.who(p_token));
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'status', w.status, 'help', w.help, 'hidden', w.hidden,
    'title', w.data->>'title', 'hasPicture', w.picture_sha is not null, 'pictureState', w.picture_state, 'updated', kids_private.iso(w.updated),
    'certificate', kids_private.latest(w.id)) order by w.updated desc) from kids_works w where w.author = u.id and w.status <> 'deleted'), '[]');
end $$;

create or replace function public.kids_gallery(p_token text, p_area text, p_property text, p_q text, p_page int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.signed(kids_private.who(p_token)); pg int := greatest(1, coalesce(p_page, 1));
  q text := lower(left(btrim(coalesce(p_q, '')), 100)); rows jsonb;
begin
  if not kids_private.member(u) then raise exception 'teacherPending'; end if;
  select coalesce(jsonb_agg(item order by o), '[]') into rows from (
    select jsonb_build_object('id', w.id, 'title', w.data->>'title', 'idea', w.data->>'idea', 'area', w.data->>'area',
      'properties', w.data->'properties', 'nickname', s.nickname, 'school', c.school,
      'hasPicture', w.picture_sha is not null and kids_private.picture_open(u, w),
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

-- The teacher's queue: published works of their classes whose picture has a face (the admin sees all classes).
create or replace function public.kids_face_queue(p_token text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.who(p_token);
begin
  if u.role = 'admin' then perform kids_private.admin(u); else perform kids_private.teacher(u); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'title', w.data->>'title', 'nickname', s.nickname,
      'className', c.name, 'picture', w.picture_sha, 'at', kids_private.iso(w.picture_at)) order by w.picture_at)
    from kids_works w join kids_students s on s.id = w.author join kids_classes c on c.id = w.class
    where w.picture_state = 'face' and w.status = 'published' and w.picture_sha is not null
      and (u.role = 'admin' or c.teacher = u.id)), '[]');
end $$;

create or replace function public.kids_face_decide(p_token text, p_id uuid, p_approve boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare u kids_private.who := kids_private.who(p_token);
begin
  if u.role = 'admin' then perform kids_private.admin(u); else perform kids_private.teacher(u); end if;
  update kids_works w set picture_state = case when coalesce(p_approve, false) then 'approved' else 'rejected' end
    where w.id = p_id and w.picture_state in ('face', 'approved', 'rejected') and w.status <> 'deleted'
      and (u.role = 'admin' or exists (select 1 from kids_classes c where c.id = w.class and c.teacher = u.id));
  if not found then raise exception 'missing'; end if;
  return '{}';
end $$;
