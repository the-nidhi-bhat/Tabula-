-- pgcrypto lives in the `extensions` schema while these functions pin
-- search_path = ''. Qualify gen_random_bytes so slug + invite generation works.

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
  v_slug := left(coalesce(nullif(v_slug, ''), 'lab'), 56) || '-' || substr(encode(extensions.gen_random_bytes(3), 'hex'), 1, 6);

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
    v_code := encode(extensions.gen_random_bytes(4), 'hex');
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

revoke all on function public.create_room(text, text, text, text, text[], public.room_visibility, public.member_role, text, text) from public, anon;
revoke all on function public.rotate_invite_code(uuid) from public, anon;
grant execute on function public.create_room(text, text, text, text, text[], public.room_visibility, public.member_role, text, text) to authenticated;
grant execute on function public.rotate_invite_code(uuid) to authenticated;

-- Confirm the table default resolves against the extensions schema too.
alter table public.rooms
  alter column invite_code set default encode(extensions.gen_random_bytes(4), 'hex');
