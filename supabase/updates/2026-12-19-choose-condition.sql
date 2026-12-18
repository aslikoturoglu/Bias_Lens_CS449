-- For databases created before 19 December 2026: lets the facilitator choose the
-- condition at sign-up. Keeps all data. New databases only need schema.sql.
begin;

drop function public.register_participant(uuid, text, boolean, jsonb, text, text);

create function public.register_participant(
  p_token      uuid,
  p_mode       text,
  p_is_demo    boolean,
  p_consent    jsonb,
  p_device_id  text,
  p_code       text default null,
  p_condition  text default null   -- null = balanced automatically
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_settings public.study_settings;
  v_range    text;
  v_number   int;
  v_row      public.participants;
begin
  -- Same token again = a retry after a lost answer. Return the same person.
  select * into v_row from public.participants where token = p_token;
  if not found then
    if p_token is null or p_mode is null or p_mode not in ('in_person', 'remote') then
      raise exception 'invalid_request';
    end if;
    if p_condition is not null
       and (p_condition not in ('cards', 'sheet') or p_mode = 'remote') then
      raise exception 'invalid_request';
    end if;
    if length(coalesce(p_device_id, '')) not between 1 and 100 then
      raise exception 'invalid_request';
    end if;

    select * into v_settings from public.study_settings;
    if p_mode = 'remote' and not coalesce(p_is_demo, false) then
      if not coalesce(v_settings.remote_open, false) then
        raise exception 'remote_closed';
      end if;
    elsif v_settings.facilitator_code is null
       or p_code is distinct from v_settings.facilitator_code then
      raise exception 'invalid_code';
    end if;

    if not (coalesce((p_consent ->> 'informed')::boolean, false)
        and coalesce((p_consent ->> 'risksData')::boolean, false)
        and coalesce((p_consent ->> 'voluntary')::boolean, false)
        and coalesce((p_consent ->> 'adult')::boolean, false)) then
      raise exception 'consent_required';
    end if;

    v_range := case when coalesce(p_is_demo, false) then 'demo' else p_mode end;
    -- The row lock taken by this update makes simultaneous sign-ups queue up.
    update public.id_counters
       set last_used = last_used + 1
     where range_name = v_range and last_used < last_allowed
    returning last_used into v_number;
    if v_number is null then
      raise exception 'range_full';
    end if;

    insert into public.participants
      (id, number, token, mode, is_demo, condition, set_order, consent, device_id)
    values (
      'P' || lpad(v_number::text, 3, '0'), v_number, p_token, p_mode,
      coalesce(p_is_demo, false),
      coalesce(p_condition, public.condition_for_number(v_number)),
      case when v_number % 2 = 1 then 'A->B' else 'B->A' end,
      jsonb_build_object(
        'informed', true, 'risksData', true, 'voluntary', true, 'adult', true,
        'at', p_consent ->> 'at'),
      p_device_id)
    returning * into v_row;
  end if;

  return jsonb_build_object(
    'id', v_row.id, 'mode', v_row.mode, 'isDemo', v_row.is_demo,
    'condition', v_row.condition, 'setOrder', v_row.set_order);
end
$$;

revoke execute on function
  public.register_participant(uuid, text, boolean, jsonb, text, text, text)
  from public, anon, authenticated;
grant execute on function
  public.register_participant(uuid, text, boolean, jsonb, text, text, text)
  to anon, authenticated;

commit;

notify pgrst, 'reload schema';
