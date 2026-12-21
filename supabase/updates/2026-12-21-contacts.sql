-- For databases created before 21 December 2026: the team can see the names of
-- in-person participants. Each name sits alone in contacts, never next to the
-- answers, and only facilitators can read it. Keeps all data. New databases
-- only need schema.sql. Empty contacts after the one-week follow-up.
begin;

create table public.contacts (
  participant_id  text primary key references public.participants (id) on delete cascade,
  full_name       text not null check (length(full_name) between 1 and 200),
  updated_at      timestamptz not null default now()
);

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

alter table public.contacts enable row level security;
revoke all on public.contacts from public, anon, authenticated;
grant select on public.contacts to authenticated;
create policy "facilitators read contacts" on public.contacts
  for select to authenticated using (public.is_facilitator());

revoke execute on function public.save_contact(uuid, text) from public, anon, authenticated;
grant execute on function public.save_contact(uuid, text) to anon, authenticated;

commit;
