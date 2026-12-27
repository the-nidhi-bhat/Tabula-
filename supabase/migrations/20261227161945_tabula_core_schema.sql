-- Tabula: core schema for structured discussion labs

-- ============================================================
-- Enums
-- ============================================================
create type public.room_visibility as enum ('public', 'private');
create type public.room_status as enum ('active', 'resolved', 'locked');
create type public.member_role as enum ('host', 'moderator', 'participant', 'observer');
create type public.contribution_type as enum ('thesis', 'evidence', 'counterargument', 'question', 'synthesis');
create type public.contribution_status as enum ('active', 'flagged', 'hidden', 'resolved');
create type public.link_relation as enum ('supports', 'challenges', 'responds_to', 'synthesizes', 'raises_question');
create type public.reaction_type as enum ('endorse', 'well_sourced', 'thoughtful', 'crux');

-- ============================================================
-- Utility trigger functions
-- ============================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- profiles
-- ============================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Reader',
  handle text unique,
  bio text not null default '',
  avatar_url text,
  default_view text not null default 'thread' check (default_view in ('thread', 'map')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_handle text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Reader'
  );
  v_handle := lower(regexp_replace(split_part(coalesce(new.email, 'reader'), '@', 1), '[^a-zA-Z0-9_]', '', 'g'));
  if v_handle is null or length(v_handle) < 3 then
    v_handle := 'reader';
  end if;
  v_handle := left(v_handle, 22) || '_' || substr(md5(new.id::text), 1, 5);

  insert into public.profiles (id, display_name, handle)
  values (new.id, left(v_name, 60), v_handle)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- rooms
-- ============================================================
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null check (char_length(title) between 3 and 120),
  framing_question text not null check (char_length(framing_question) between 8 and 400),
  context_brief text not null default '',
  ground_rules text not null default '',
  tags text[] not null default '{}',
  visibility public.room_visibility not null default 'public',
  status public.room_status not null default 'active',
  default_join_role public.member_role not null default 'participant'
    check (default_join_role in ('participant', 'observer')),
  invite_code text unique not null default encode(gen_random_bytes(4), 'hex'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index rooms_visibility_status_idx on public.rooms (visibility, status);
create index rooms_created_by_idx on public.rooms (created_by);
create index rooms_tags_idx on public.rooms using gin (tags);
create index rooms_recent_idx on public.rooms (updated_at desc);

create trigger rooms_set_updated_at
  before update on public.rooms
  for each row execute function public.set_updated_at();

-- ============================================================
-- room_members
-- ============================================================
create table public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null default 'participant',
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index room_members_user_idx on public.room_members (user_id);

-- ============================================================
-- contributions
-- ============================================================
create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type public.contribution_type not null,
  status public.contribution_status not null default 'active',
  headline text not null check (char_length(headline) between 3 and 160),
  body text not null default '',
  source_url text,
  parent_id uuid references public.contributions(id) on delete set null,
  target_contribution_id uuid references public.contributions(id) on delete set null,
  relation public.link_relation,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index contributions_room_created_idx on public.contributions (room_id, created_at);
create index contributions_room_parent_idx on public.contributions (room_id, parent_id);
create index contributions_author_idx on public.contributions (author_id);

create or replace function public.touch_contribution()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.headline is distinct from old.headline
     or new.body is distinct from old.body
     or new.type is distinct from old.type
     or new.source_url is distinct from old.source_url
     or new.parent_id is distinct from old.parent_id
     or new.target_contribution_id is distinct from old.target_contribution_id
     or new.relation is distinct from old.relation then
    new.updated_at = now();
  end if;
  return new;
end;
$$;

create trigger contributions_touch
  before update on public.contributions
  for each row execute function public.touch_contribution();

create or replace function public.validate_contribution_refs()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.parent_id is not null then
    if new.parent_id = new.id then
      raise exception 'A contribution cannot reply to itself';
    end if;
    if not exists (
      select 1 from public.contributions c where c.id = new.parent_id and c.room_id = new.room_id
    ) then
      raise exception 'The reply target must belong to the same room';
    end if;
  end if;

  if new.target_contribution_id is not null then
    if new.target_contribution_id = new.id then
      raise exception 'A contribution cannot link to itself';
    end if;
    if not exists (
      select 1 from public.contributions c where c.id = new.target_contribution_id and c.room_id = new.room_id
    ) then
      raise exception 'The linked contribution must belong to the same room';
    end if;
    if new.relation is null then
      raise exception 'A relation is required when linking to another contribution';
    end if;
  end if;

  return new;
end;
$$;

create trigger contributions_validate_refs
  before insert or update on public.contributions
  for each row execute function public.validate_contribution_refs();

-- ============================================================
-- contribution_flags
-- ============================================================
create table public.contribution_flags (
  id uuid primary key default gen_random_uuid(),
  contribution_id uuid not null references public.contributions(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason text not null default '',
  created_at timestamptz not null default now(),
  unique (contribution_id, reporter_id)
);

create index contribution_flags_room_idx on public.contribution_flags (room_id);

-- ============================================================
-- contribution_links
-- ============================================================
create table public.contribution_links (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  source_id uuid not null references public.contributions(id) on delete cascade,
  target_id uuid not null references public.contributions(id) on delete cascade,
  relation public.link_relation not null,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (source_id, target_id, relation),
  check (source_id <> target_id)
);

create index contribution_links_room_idx on public.contribution_links (room_id);

create or replace function public.validate_contribution_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.contributions c where c.id = new.source_id and c.room_id = new.room_id)
     or not exists (select 1 from public.contributions c where c.id = new.target_id and c.room_id = new.room_id) then
    raise exception 'Both linked contributions must belong to the same room';
  end if;
  return new;
end;
$$;

create trigger contribution_links_validate
  before insert or update on public.contribution_links
  for each row execute function public.validate_contribution_link();

-- ============================================================
-- reactions
-- ============================================================
create table public.reactions (
  contribution_id uuid not null references public.contributions(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  reaction_type public.reaction_type not null,
  created_at timestamptz not null default now(),
  primary key (contribution_id, user_id, reaction_type)
);

create index reactions_room_idx on public.reactions (room_id);

create or replace function public.set_reaction_room()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room uuid;
begin
  select room_id into v_room from public.contributions where id = new.contribution_id;
  if v_room is null then
    raise exception 'Contribution not found';
  end if;
  new.room_id := v_room;
  return new;
end;
$$;

create trigger reactions_set_room
  before insert on public.reactions
  for each row execute function public.set_reaction_room();

-- ============================================================
-- ai_summaries
-- ============================================================
create table public.ai_summaries (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  kind text not null check (kind in ('summary', 'steelman', 'tone_check')),
  content jsonb not null,
  model text,
  contribution_count integer not null default 0,
  generated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_id, kind)
);

create trigger ai_summaries_set_updated_at
  before update on public.ai_summaries
  for each row execute function public.set_updated_at();

-- ============================================================
-- SECURITY DEFINER membership / permission helpers
-- (pin search_path to prevent privilege escalation and avoid RLS recursion)
-- ============================================================
create or replace function public.room_role(p_room_id uuid, p_user_id uuid default auth.uid())
returns public.member_role
language sql
stable
security definer
set search_path = ''
as $$
  select m.role from public.room_members m
  where m.room_id = p_room_id and m.user_id = p_user_id;
$$;

create or replace function public.is_room_member(p_room_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.room_members m
    where m.room_id = p_room_id and m.user_id = p_user_id
  );
$$;

create or replace function public.is_room_moderator(p_room_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.room_members m
    where m.room_id = p_room_id and m.user_id = p_user_id and m.role in ('host', 'moderator')
  );
$$;

create or replace function public.can_view_room(p_room_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.rooms r
    where r.id = p_room_id
      and (
        r.visibility = 'public'
        or exists (
          select 1 from public.room_members m
          where m.room_id = r.id and m.user_id = p_user_id
        )
      )
  );
$$;

create or replace function public.can_post_in_room(p_room_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.room_members m
    join public.rooms r on r.id = m.room_id
    where m.room_id = p_room_id
      and m.user_id = p_user_id
      and m.role in ('host', 'moderator', 'participant')
      and r.status = 'active'
  );
$$;

-- ============================================================
-- RPCs
-- ============================================================
create or replace function public.create_room(
  p_title text,
  p_framing_question text,
  p_context_brief text default '',
  p_ground_rules text default '',
  p_tags text[] default '{}',
  p_visibility public.room_visibility default 'public',
  p_default_join_role public.member_role default 'participant',
  p_opening_thesis_headline text default null,
  p_opening_thesis_body text default null
)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_slug text;
  v_tags text[];
  v_room public.rooms;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_title is null or char_length(trim(p_title)) < 3 then
    raise exception 'Title must be at least 3 characters';
  end if;
  if p_framing_question is null or char_length(trim(p_framing_question)) < 8 then
    raise exception 'Framing question must be at least 8 characters';
  end if;
  if p_default_join_role not in ('participant', 'observer') then
    raise exception 'Default join role must be participant or observer';
  end if;

  select coalesce(array_agg(distinct left(trim(t), 24)), '{}')
    into v_tags
  from unnest(coalesce(p_tags, '{}')) as t
  where length(trim(t)) > 0;

  v_slug := trim(both '-' from regexp_replace(lower(trim(p_title)), '[^a-z0-9]+', '-', 'g'));
  v_slug := left(coalesce(nullif(v_slug, ''), 'lab'), 56) || '-' || substr(encode(gen_random_bytes(3), 'hex'), 1, 6);

  insert into public.rooms (slug, title, framing_question, context_brief, ground_rules, tags, visibility, default_join_role, created_by)
  values (
    v_slug,
    trim(p_title),
    trim(p_framing_question),
    coalesce(p_context_brief, ''),
    coalesce(p_ground_rules, ''),
    v_tags,
    p_visibility,
    p_default_join_role,
    v_uid
  )
  returning * into v_room;

  insert into public.room_members (room_id, user_id, role)
  values (v_room.id, v_uid, 'host');

  if p_opening_thesis_headline is not null and char_length(trim(p_opening_thesis_headline)) >= 3 then
    insert into public.contributions (room_id, author_id, type, headline, body)
    values (v_room.id, v_uid, 'thesis', left(trim(p_opening_thesis_headline), 160), coalesce(p_opening_thesis_body, ''));
  end if;

  return v_room;
end;
$$;

create or replace function public.join_public_room(p_room_id uuid)
returns public.member_role
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms;
  v_role public.member_role;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select * into v_room from public.rooms where id = p_room_id;
  if not found then
    raise exception 'Lab not found';
  end if;
  if v_room.visibility <> 'public' then
    raise exception 'This lab is private. Use an invite code to join.';
  end if;
  if v_room.status = 'locked' then
    raise exception 'This lab is locked';
  end if;

  select m.role into v_role from public.room_members m where m.room_id = p_room_id and m.user_id = v_uid;
  if v_role is not null then
    return v_role;
  end if;

  insert into public.room_members (room_id, user_id, role)
  values (p_room_id, v_uid, v_room.default_join_role);

  return v_room.default_join_role;
end;
$$;

create or replace function public.join_room_by_invite_code(p_code text)
returns table (out_room_id uuid, out_slug text, out_role public.member_role)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms;
  v_role public.member_role;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select * into v_room from public.rooms where lower(invite_code) = lower(trim(coalesce(p_code, '')));
  if not found then
    raise exception 'That invite code does not match any lab';
  end if;

  select m.role into v_role from public.room_members m where m.room_id = v_room.id and m.user_id = v_uid;
  if v_role is null then
    if v_room.status = 'locked' then
      raise exception 'This lab is locked';
    end if;
    v_role := v_room.default_join_role;
    insert into public.room_members (room_id, user_id, role)
    values (v_room.id, v_uid, v_role)
    on conflict (room_id, user_id) do nothing;
  end if;

  return query select v_room.id as out_room_id, v_room.slug as out_slug, v_role as out_role;
end;
$$;

create or replace function public.set_member_role(p_room_id uuid, p_user_id uuid, p_role public.member_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.room_role(p_room_id) is distinct from 'host' then
    raise exception 'Only the host can change member roles';
  end if;
  if p_role = 'host' then
    raise exception 'The host role cannot be assigned';
  end if;
  update public.room_members
  set role = p_role
  where room_id = p_room_id and user_id = p_user_id and role <> 'host';
  if not found then
    raise exception 'Member not found or cannot be changed';
  end if;
end;
$$;

create or replace function public.get_room_invite(p_room_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if not public.is_room_moderator(p_room_id) then
    raise exception 'Only hosts and moderators can view the invite code';
  end if;
  select invite_code into v_code from public.rooms where id = p_room_id;
  return v_code;
end;
$$;

create or replace function public.rotate_invite_code(p_room_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if not public.is_room_moderator(p_room_id) then
    raise exception 'Only hosts and moderators can rotate the invite code';
  end if;

  loop
    v_code := encode(gen_random_bytes(4), 'hex');
    begin
      update public.rooms set invite_code = v_code where id = p_room_id;
      exit;
    exception when unique_violation then
      -- regenerate on collision
    end;
  end loop;

  return v_code;
end;
$$;

create or replace function public.moderate_contribution(p_contribution_id uuid, p_action text, p_reason text default '')
returns public.contributions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_c public.contributions;
  v_mod boolean;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select * into v_c from public.contributions where id = p_contribution_id;
  if not found then
    raise exception 'Contribution not found';
  end if;
  v_mod := public.is_room_moderator(v_c.room_id);

  if p_action = 'flag' then
    if not public.can_post_in_room(v_c.room_id) then
      raise exception 'Only participants can flag contributions';
    end if;
    if v_c.author_id = v_uid then
      raise exception 'You cannot flag your own contribution';
    end if;
    if v_c.status not in ('active', 'flagged') then
      raise exception 'This contribution is not open for flagging';
    end if;
    insert into public.contribution_flags (contribution_id, room_id, reporter_id, reason)
    values (p_contribution_id, v_c.room_id, v_uid, left(coalesce(p_reason, ''), 500))
    on conflict (contribution_id, reporter_id) do nothing;
    update public.contributions set status = 'flagged' where id = p_contribution_id returning * into v_c;

  elsif p_action = 'dismiss_flag' then
    if not v_mod then
      raise exception 'Only hosts and moderators can review flags';
    end if;
    delete from public.contribution_flags where contribution_id = p_contribution_id;
    update public.contributions
    set status = case when status = 'flagged' then 'active'::public.contribution_status else status end
    where id = p_contribution_id
    returning * into v_c;

  elsif p_action = 'hide' then
    if not v_mod then
      raise exception 'Only hosts and moderators can hide contributions';
    end if;
    update public.contributions set status = 'hidden' where id = p_contribution_id returning * into v_c;

  elsif p_action = 'restore' then
    if not v_mod then
      raise exception 'Only hosts and moderators can restore contributions';
    end if;
    delete from public.contribution_flags where contribution_id = p_contribution_id;
    update public.contributions set status = 'active' where id = p_contribution_id returning * into v_c;

  elsif p_action in ('pin', 'unpin') then
    if not v_mod then
      raise exception 'Only hosts and moderators can pin contributions';
    end if;
    update public.contributions set pinned = (p_action = 'pin') where id = p_contribution_id returning * into v_c;

  elsif p_action in ('resolve', 'unresolve') then
    if not (v_mod or v_c.author_id = v_uid) then
      raise exception 'Only the author or a moderator can resolve a contribution';
    end if;
    if p_action = 'resolve' and v_c.status <> 'active' then
      raise exception 'Only active contributions can be marked resolved';
    end if;
    if p_action = 'unresolve' and v_c.status <> 'resolved' then
      raise exception 'Only resolved contributions can be reopened';
    end if;
    update public.contributions
    set status = case when p_action = 'resolve' then 'resolved'::public.contribution_status else 'active'::public.contribution_status end
    where id = p_contribution_id
    returning * into v_c;

  else
    raise exception 'Unknown moderation action';
  end if;

  return v_c;
end;
$$;

-- ============================================================
-- Row Level Security
-- ============================================================
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.contributions enable row level security;
alter table public.contribution_flags enable row level security;
alter table public.contribution_links enable row level security;
alter table public.reactions enable row level security;
alter table public.ai_summaries enable row level security;

-- profiles: public display info, own writes
grant select on public.profiles to anon, authenticated;
grant insert (id, display_name, handle, bio, avatar_url, default_view) on public.profiles to authenticated;
grant update (display_name, handle, bio, avatar_url, default_view) on public.profiles to authenticated;

create policy "profiles_select_all" on public.profiles
  for select to anon, authenticated using (true);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- rooms: invite_code is never selectable directly; moderators fetch it via RPC
grant select (id, slug, title, framing_question, context_brief, ground_rules, tags, visibility, status, default_join_role, created_by, created_at, updated_at)
  on public.rooms to anon, authenticated;
grant update (title, framing_question, context_brief, ground_rules, tags, status, default_join_role, visibility)
  on public.rooms to authenticated;
grant delete on public.rooms to authenticated;

create policy "rooms_select_visible" on public.rooms
  for select to anon, authenticated
  using (visibility = 'public' or public.is_room_member(id));
create policy "rooms_update_moderator" on public.rooms
  for update to authenticated
  using (public.is_room_moderator(id))
  with check (public.is_room_moderator(id));
create policy "rooms_delete_host" on public.rooms
  for delete to authenticated
  using (public.room_role(id) is not distinct from 'host');

-- room_members
grant select on public.room_members to anon, authenticated;
grant insert, update, delete on public.room_members to authenticated;

create policy "room_members_select_visible" on public.room_members
  for select to anon, authenticated
  using (public.can_view_room(room_id));
create policy "room_members_self_join_public" on public.room_members
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and role = (
      select r.default_join_role from public.rooms r
      where r.id = room_members.room_id and r.visibility = 'public' and r.status <> 'locked'
    )
  );
create policy "room_members_host_manage" on public.room_members
  for update to authenticated
  using (public.room_role(room_id) is not distinct from 'host' and role <> 'host')
  with check (public.room_role(room_id) is not distinct from 'host' and role <> 'host');
create policy "room_members_leave_or_remove" on public.room_members
  for delete to authenticated
  using (
    (user_id = auth.uid() and role <> 'host')
    or public.room_role(room_id) is not distinct from 'host'
  );

-- contributions
grant select on public.contributions to anon, authenticated;
grant insert (room_id, type, headline, body, source_url, parent_id, target_contribution_id, relation)
  on public.contributions to authenticated;
grant update (type, headline, body, source_url, parent_id, target_contribution_id, relation)
  on public.contributions to authenticated;
grant delete on public.contributions to authenticated;

create policy "contributions_select_visible" on public.contributions
  for select to anon, authenticated
  using (
    public.can_view_room(room_id)
    and (status <> 'hidden' or public.is_room_moderator(room_id) or author_id = auth.uid())
  );
create policy "contributions_insert_posting_member" on public.contributions
  for insert to authenticated
  with check (author_id = auth.uid() and public.can_post_in_room(room_id));
create policy "contributions_update_own" on public.contributions
  for update to authenticated
  using (
    author_id = auth.uid()
    and status in ('active', 'flagged')
    and exists (select 1 from public.rooms r where r.id = contributions.room_id and r.status = 'active')
  )
  with check (author_id = auth.uid());
create policy "contributions_delete_own_or_moderator" on public.contributions
  for delete to authenticated
  using (
    (author_id = auth.uid() and exists (select 1 from public.rooms r where r.id = contributions.room_id and r.status = 'active'))
    or public.is_room_moderator(room_id)
  );

-- contribution_flags
grant select on public.contribution_flags to authenticated;
grant insert (contribution_id, room_id, reason) on public.contribution_flags to authenticated;

create policy "contribution_flags_select_reporter_or_moderator" on public.contribution_flags
  for select to authenticated
  using (reporter_id = auth.uid() or public.is_room_moderator(room_id));
create policy "contribution_flags_insert_member" on public.contribution_flags
  for insert to authenticated
  with check (reporter_id = auth.uid() and public.can_post_in_room(room_id));

-- contribution_links
grant select on public.contribution_links to anon, authenticated;
grant insert (room_id, source_id, target_id, relation) on public.contribution_links to authenticated;
grant delete on public.contribution_links to authenticated;

create policy "contribution_links_select_visible" on public.contribution_links
  for select to anon, authenticated
  using (public.can_view_room(room_id));
create policy "contribution_links_insert_posting_member" on public.contribution_links
  for insert to authenticated
  with check (created_by = auth.uid() and public.can_post_in_room(room_id));
create policy "contribution_links_delete_owner_or_moderator" on public.contribution_links
  for delete to authenticated
  using (created_by = auth.uid() or public.is_room_moderator(room_id));

-- reactions
grant select on public.reactions to anon, authenticated;
grant insert (contribution_id, reaction_type) on public.reactions to authenticated;
grant delete on public.reactions to authenticated;

create policy "reactions_select_visible" on public.reactions
  for select to anon, authenticated
  using (public.can_view_room(room_id));
create policy "reactions_insert_posting_member" on public.reactions
  for insert to authenticated
  with check (user_id = auth.uid() and public.can_post_in_room(room_id));
create policy "reactions_delete_own" on public.reactions
  for delete to authenticated
  using (user_id = auth.uid());

-- ai_summaries: written only by Edge Functions (service_role)
grant select on public.ai_summaries to anon, authenticated;
grant all on public.ai_summaries to service_role;
grant select, insert, update, delete on public.contributions to service_role;
grant select on public.rooms to service_role;
grant select on public.room_members to service_role;

create policy "ai_summaries_select_visible" on public.ai_summaries
  for select to anon, authenticated
  using (public.can_view_room(room_id));

-- ============================================================
-- Function privileges
-- ============================================================
revoke all on function public.room_role(uuid, uuid) from public;
revoke all on function public.is_room_member(uuid, uuid) from public;
revoke all on function public.is_room_moderator(uuid, uuid) from public;
revoke all on function public.can_view_room(uuid, uuid) from public;
revoke all on function public.can_post_in_room(uuid, uuid) from public;
grant execute on function public.room_role(uuid, uuid) to anon, authenticated, service_role;
grant execute on function public.is_room_member(uuid, uuid) to anon, authenticated, service_role;
grant execute on function public.is_room_moderator(uuid, uuid) to anon, authenticated, service_role;
grant execute on function public.can_view_room(uuid, uuid) to anon, authenticated, service_role;
grant execute on function public.can_post_in_room(uuid, uuid) to anon, authenticated, service_role;

revoke all on function public.create_room(text, text, text, text, text[], public.room_visibility, public.member_role, text, text) from public, anon;
revoke all on function public.join_public_room(uuid) from public, anon;
revoke all on function public.join_room_by_invite_code(text) from public, anon;
revoke all on function public.set_member_role(uuid, uuid, public.member_role) from public, anon;
revoke all on function public.get_room_invite(uuid) from public, anon;
revoke all on function public.rotate_invite_code(uuid) from public, anon;
revoke all on function public.moderate_contribution(uuid, text, text) from public, anon;
grant execute on function public.create_room(text, text, text, text, text[], public.room_visibility, public.member_role, text, text) to authenticated;
grant execute on function public.join_public_room(uuid) to authenticated;
grant execute on function public.join_room_by_invite_code(text) to authenticated;
grant execute on function public.set_member_role(uuid, uuid, public.member_role) to authenticated;
grant execute on function public.get_room_invite(uuid) to authenticated;
grant execute on function public.rotate_invite_code(uuid) to authenticated;
grant execute on function public.moderate_contribution(uuid, text, text) to authenticated;

-- ============================================================
-- Realtime
-- ============================================================
alter table public.rooms replica identity full;
alter table public.room_members replica identity full;
alter table public.contributions replica identity full;
alter table public.contribution_links replica identity full;
alter table public.reactions replica identity full;
alter table public.contribution_flags replica identity full;
alter table public.ai_summaries replica identity full;

alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.room_members;
alter publication supabase_realtime add table public.contributions;
alter publication supabase_realtime add table public.contribution_links;
alter publication supabase_realtime add table public.reactions;
alter publication supabase_realtime add table public.contribution_flags;
alter publication supabase_realtime add table public.ai_summaries;
