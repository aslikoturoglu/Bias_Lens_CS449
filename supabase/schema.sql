-- Bias Lens study database (Supabase / Postgres).
-- Run once in the Supabase SQL editor, then run seed_answer_key.sql and
-- follow the "After running" notes at the bottom.
--
-- Security model: the public site only holds the publishable key, which maps
-- to the "anon" role. That role has NO access to any table. It can only call
-- four functions, and every write needs the participant's secret token.
-- Names never enter participants or records: an in-person participant's name
-- sits alone in contacts, which only facilitators can read. Empty it after
-- the one-week follow-up (consent form: the contact list is then deleted).

-- ---------------------------------------------------------------- tables --

create table public.participants (
  id          text primary key,
  number      int  not null unique,
  token       uuid not null unique,
  mode        text not null check (mode in ('in_person', 'remote')),
  is_demo     boolean not null default false,
  condition   text not null check (condition in ('cards', 'sheet')),
  set_order   text not null check (set_order in ('A->B', 'B->A')),
  consent     jsonb not null,
  status      text not null default 'registered'
              check (status in ('registered', 'in_progress', 'completed', 'ended_early')),
  status_at   timestamptz not null default '-infinity',
  device_id   text not null,
  created_at  timestamptz not null default now()
);

-- One row per app record. "data" is the record exactly as the app stored it.
create table public.records (
  id                 uuid primary key,
  participant_id     text not null references public.participants (id) on delete cascade,
  kind               text not null check (kind in
                       ('session', 'card_result', 'lens_result', 'event',
                        'test_response', 'form_response')),
  data               jsonb not null,
  client_updated_at  timestamptz not null,
  received_at        timestamptz not null default now()
);
create index records_participant_kind on public.records (participant_id, kind);

-- The separate contact list: who is behind a participant ID.
create table public.contacts (
  participant_id  text primary key references public.participants (id) on delete cascade,
  full_name       text not null check (length(full_name) between 1 and 200),
  updated_at      timestamptz not null default now()
);

-- Last number handed out per range. Numbers are never reused, so a phone can
-- never receive an ID it already holds for somebody else.
create table public.id_counters (
  range_name   text primary key,
  first_number int not null,
  last_allowed int not null,
  last_used    int not null
);
insert into public.id_counters values
  ('in_person',   1, 499,   0),
  ('remote',    501, 899, 500),
  ('demo',      901, 989, 900);   -- P990-P999 are left for offline demos

create table public.study_settings (
  only_row          boolean primary key default true check (only_row),
  facilitator_code  text not null,
  remote_open       boolean not null default false
);

create table public.answer_key (
  item_id            text primary key,
  set_id             text not null check (set_id in ('A', 'B', 'C')),
  has_problem        boolean not null,
  lens_id            text not null,
  problem_sentences  int[] not null
);

create table public.facilitators (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- ------------------------------------------------------------- functions --

-- Balanced assignment in blocks of four. Odd numbers see set A first, even
-- numbers set B, and each condition gets both orders equally often:
--   1 cards A->B | 2 sheet B->A | 3 sheet A->B | 4 cards B->A
create function public.condition_for_number(n int) returns text
language sql immutable set search_path = '' as $$
  select case when (n - 1) % 4 in (0, 3) then 'cards' else 'sheet' end
$$;

create function public.is_facilitator() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.facilitators f where f.user_id = auth.uid())
$$;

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

-- Stores a batch of records for the participant who owns the token.
-- Safe to repeat: the same record id is updated, never duplicated, and a
-- record that belongs to somebody else is left untouched.
create function public.push_records(
  p_token      uuid,
  p_records    jsonb,
  p_status     text default null,
  p_status_at  timestamptz default null
) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_id    text;
  v_count int;
begin
  select id into v_id from public.participants where token = p_token;
  if v_id is null then
    raise exception 'unknown_token';
  end if;
  if jsonb_typeof(p_records) is distinct from 'array'
     or jsonb_array_length(p_records) > 200
     or length(p_records::text) > 1000000 then
    raise exception 'invalid_batch';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_records) r
    where jsonb_typeof(r -> 'data') is distinct from 'object'
       or (r -> 'data') ? 'fullName'
       or (r -> 'data' ->> 'participantId') is distinct from v_id
  ) then
    raise exception 'invalid_record';
  end if;
  if (select count(*) from public.records where participant_id = v_id) > 5000 then
    raise exception 'too_many_records';
  end if;

  insert into public.records as t (id, participant_id, kind, data, client_updated_at)
  select distinct on ((r ->> 'id')::uuid)
         (r ->> 'id')::uuid, v_id, r ->> 'kind', r -> 'data',
         (r ->> 'updatedAt')::timestamptz
    from jsonb_array_elements(p_records) r
   order by (r ->> 'id')::uuid, (r ->> 'updatedAt')::timestamptz desc
  on conflict (id) do update
     set data = excluded.data,
         client_updated_at = excluded.client_updated_at,
         received_at = now()
   where t.participant_id = excluded.participant_id
     and t.kind = excluded.kind
     and t.client_updated_at <= excluded.client_updated_at;
  get diagnostics v_count = row_count;

  if p_status is not null and p_status_at is not null then
    update public.participants
       set status = p_status, status_at = p_status_at
     where id = v_id and status_at <= p_status_at;
  end if;
  return v_count;
end
$$;

-- Stores (or corrects) the name of the participant who owns the token.
create function public.save_contact(p_token uuid, p_full_name text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_id   text;
  v_name text := btrim(coalesce(p_full_name, ''));
begin
  select id into v_id from public.participants where token = p_token;
  if v_id is null then
    raise exception 'unknown_token';
  end if;
  if length(v_name) = 0 or length(v_name) > 200 then
    raise exception 'invalid_name';
  end if;
  insert into public.contacts (participant_id, full_name) values (v_id, v_name)
  on conflict (participant_id) do update
     set full_name = excluded.full_name, updated_at = now();
  return true;
end
$$;

-- What the day-7 page needs to know about the owner of a link.
create function public.day7_lookup(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'mode', p.mode, 'isDemo', p.is_demo,
    'condition', p.condition, 'setOrder', p.set_order,
    'postTestAt', (
      select max(r.data ->> 'completedAt') from public.records r
       where r.participant_id = p.id and r.kind = 'test_response'
         and r.data ->> 'testPoint' = 'post'),
    'answeredItemIds', coalesce((
      select jsonb_agg(distinct r.data ->> 'itemId') from public.records r
       where r.participant_id = p.id and r.kind = 'test_response'
         and r.data ->> 'testPoint' = 'day7'), '[]'::jsonb))
  from public.participants p
  where p.token = p_token
$$;

-- --------------------------------------------------------------- access --

alter table public.participants   enable row level security;
alter table public.records        enable row level security;
alter table public.id_counters    enable row level security;
alter table public.study_settings enable row level security;
alter table public.answer_key     enable row level security;
alter table public.facilitators   enable row level security;
alter table public.contacts       enable row level security;

revoke all on public.participants, public.records, public.id_counters,
              public.study_settings, public.answer_key, public.facilitators,
              public.contacts
  from public, anon, authenticated;

grant select, delete on public.participants to authenticated;
grant select         on public.records      to authenticated;
grant select         on public.answer_key   to authenticated;
grant select         on public.contacts     to authenticated;

create policy "facilitators read participants" on public.participants
  for select to authenticated using (public.is_facilitator());
create policy "facilitators delete participants" on public.participants
  for delete to authenticated using (public.is_facilitator());
create policy "facilitators read records" on public.records
  for select to authenticated using (public.is_facilitator());
create policy "facilitators read answer key" on public.answer_key
  for select to authenticated using (public.is_facilitator());
create policy "facilitators read contacts" on public.contacts
  for select to authenticated using (public.is_facilitator());

-- New functions are executable by everyone unless this is revoked first.
revoke execute on function
  public.condition_for_number(int),
  public.is_facilitator(),
  public.register_participant(uuid, text, boolean, jsonb, text, text, text),
  public.push_records(uuid, jsonb, text, timestamptz),
  public.save_contact(uuid, text),
  public.day7_lookup(uuid)
  from public, anon, authenticated;

grant execute on function
  public.register_participant(uuid, text, boolean, jsonb, text, text, text),
  public.push_records(uuid, jsonb, text, timestamptz),
  public.save_contact(uuid, text),
  public.day7_lookup(uuid)
  to anon, authenticated;
grant execute on function public.is_facilitator() to authenticated;

-- -------------------------------------------------------- after running --
-- 1. Choose the code facilitators type when they register someone:
--      insert into public.study_settings (facilitator_code) values ('CHOOSE-A-CODE');
-- 2. Authentication > Sign In / Providers: turn off "Allow new users to sign up".
-- 3. Authentication > Users > Add user (auto-confirm), then:
--      insert into public.facilitators select id from auth.users where email = 'TEAM-EMAIL';
-- 4. To open the remote link later:
--      update public.study_settings set remote_open = true;
