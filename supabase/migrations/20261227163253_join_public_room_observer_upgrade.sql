-- Let an existing observer take a participant seat in an active public lab
-- whose default join role is participant (used by the "Join as Participant" CTA).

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

  select m.role into v_role from public.room_members m
  where m.room_id = p_room_id and m.user_id = v_uid;

  if v_role is not null then
    if v_role = 'observer'
       and v_room.default_join_role = 'participant'
       and v_room.status = 'active' then
      update public.room_members
      set role = 'participant'
      where room_id = p_room_id and user_id = v_uid;
      return 'participant';
    end if;
    return v_role;
  end if;

  if v_room.status = 'locked' then
    raise exception 'This lab is locked';
  end if;

  insert into public.room_members (room_id, user_id, role)
  values (p_room_id, v_uid, v_room.default_join_role);

  return v_room.default_join_role;
end;
$$;

revoke all on function public.join_public_room(uuid) from public, anon;
grant execute on function public.join_public_room(uuid) to authenticated;
