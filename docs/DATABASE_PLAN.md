# Future backend plan

Today every record lives only in the browser's IndexedDB
(`LocalDataStore`, Dexie) on whatever device ran the session. This
documents the plan for a real shared backend, so that multiple
facilitator devices and the eventual analysis step don't depend on
manually collecting JSON backups off individual phones/laptops forever.
Nothing here is built yet; `RemoteDataStore` (`src/data/RemoteDataStore.ts`)
is a stub that throws `"Remote backend not configured yet"` for every
method, selected via `VITE_DATA_BACKEND=remote`.

## Proposed schema

Mirrors `src/data/types.ts` §5 one-to-one. `contacts` is a separate
table so it can carry stricter access rules than everything else —
no app code path other than `contacts.csv` export should ever join a
name onto study data.

```sql
create table participants (
  id              text primary key,              -- "P001" style
  condition       text not null check (condition in ('cards', 'sheet')),
  set_order       text not null check (set_order in ('A->B', 'B->A')),
  is_demo         boolean not null default false,
  consent         jsonb not null,                 -- { adult, informed, voluntary, aggregate, at }
  status          text not null check (status in ('registered','in_progress','completed','ended_early')),
  device_id       uuid not null,
  schema_version  int not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  synced_at       timestamptz
);

-- Separate and access-restricted: see RLS note below.
create table contacts (
  participant_id  text primary key references participants(id) on delete cascade,
  full_name       text not null,
  schema_version  int not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  synced_at       timestamptz
);

create table sessions (
  id              uuid primary key,
  participant_id  text not null references participants(id) on delete cascade,
  started_at      timestamptz not null,
  ended_at        timestamptz,
  ended_early     boolean not null default false,
  condition       text not null check (condition in ('cards', 'sheet')),
  schema_version  int not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  synced_at       timestamptz
);

create table card_results (
  id                     uuid primary key,
  participant_id         text not null references participants(id) on delete cascade,
  session_id             uuid not null references sessions(id) on delete cascade,
  scenario_id            text not null,            -- "S01" .. "S08"
  lens_chosen            text not null,
  lens_correct           boolean not null,
  scenario_input_method  text not null check (scenario_input_method in ('qr','manual')),
  lens_input_method      text not null check (lens_input_method in ('qr','manual')),
  marked_sentences       int[] not null default '{}',
  intended_sentences     int[] not null default '{}',
  hits                   int not null,
  false_alarms           int not null,
  misses                 int not null,
  revision_text          text not null default '',
  strategy_text          text,
  strategy_quality       text,
  step_times_ms          jsonb not null default '{}',
  total_ms               int not null,
  completed_at           timestamptz not null,
  schema_version         int not null default 1,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  synced_at              timestamptz
);

create table lens_challenge_results (
  id                uuid primary key,
  participant_id    text not null references participants(id) on delete cascade,
  session_id        uuid not null references sessions(id) on delete cascade,
  lens_id           text not null,                 -- "L1" .. "L4"
  option_order      text[] not null,
  chosen_option_id  text not null,
  chosen_category   text not null,
  correct           boolean not null,
  time_to_answer_ms int not null,
  input_method      text not null check (input_method in ('qr','manual')),
  is_repeat         boolean not null default false,
  completed_at      timestamptz not null,
  schema_version    int not null default 1,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  synced_at         timestamptz
);

create table events (
  id                     uuid primary key,
  participant_id         text not null references participants(id) on delete cascade,
  session_id             uuid not null references sessions(id) on delete cascade,
  scenario_id            text,                      -- null for session/lens-challenge events
  type                   text not null,
  payload                jsonb not null default '{}',
  input_method           text check (input_method in ('qr','manual')),
  at                     timestamptz not null,
  ms_since_session_start int not null,
  schema_version         int not null default 1,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  synced_at              timestamptz
);

create table qr_trials (
  id              uuid primary key,
  expected        text not null,
  decoded         text not null,
  correct         boolean not null,
  ms              int not null,
  lighting        text not null check (lighting in ('normal','dim')),
  user_agent      text not null,
  at              timestamptz not null,
  schema_version  int not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  synced_at       timestamptz
);
```

## Recommended backend: Supabase

**Supabase** (managed Postgres + row-level security + auth) over
Firebase:

- The schema above is naturally relational (foreign keys, typed
  columns, array/jsonb columns for `markedSentences`/`payload`) —
  a good fit for Postgres, awkward to force into Firestore's
  document/collection model.
- Row-level security (RLS) policies map directly onto this project's
  one hard privacy rule: `contacts` must never be joined into study
  exports. A policy restricting `contacts` to a `facilitator` role (see
  auth below) while `participants`/`card_results`/etc. are readable to
  any authenticated facilitator keeps that boundary enforced by the
  database itself, not just app code.
- CSV/JSON export logic barely changes — it's still "query these
  tables, serialize," just against Postgres instead of Dexie.
- Firebase (Firestore) would need either denormalizing `contacts` data
  onto every other document (defeating the separation requirement) or
  a second security-rules-gated collection, which Firestore's rules
  language makes more awkward to express and test than Postgres RLS
  policies (which are just SQL `using (...)` / `with check (...)`
  clauses, testable with plain SQL).
- Supabase's free tier and SQL-first tooling also fit a short
  student-project timeline better than standing up custom auth/rules
  logic in Firebase.

## How `RemoteDataStore` will work

Same shape as today: it implements the `DataStore` interface
(`src/data/DataStore.ts`) using the `@supabase/supabase-js` client
instead of Dexie, so **no component changes** are needed when switching
`VITE_DATA_BACKEND` from `local` to `remote` — only `RemoteDataStore`'s
internals change. Each method becomes a Supabase query/insert against
the matching table above, translating between this project's camelCase
TypeScript fields and Postgres' snake_case columns at the boundary.

## Offline queue + sync

Every record already carries `syncedAt: string | null` for exactly this
purpose — it's unused today but never removed. The plan:

1. Keep writing to `LocalDataStore` (Dexie) as the fast, always-available
   local cache, even once a remote backend exists — the camera-scan path
   must never block on a network round-trip mid-session.
2. A background sync task periodically (and on reconnect) queries each
   Dexie table for rows where `syncedAt IS NULL`, upserts them to
   Supabase, and on success sets `syncedAt` to the sync time locally.
3. Conflict handling is simple because most tables are append-only from
   the device's perspective (a `CardResult`/`LensChallengeResult`/`Event`
   is written once, never edited) — sync is just "insert if the primary
   key doesn't exist yet." The few mutable rows (`Participant.status`,
   `Session.endedAt`) use last-write-wins by comparing `updatedAt`, since
   only one device should ever be actively running a given session.
4. The facilitator area's existing "Full JSON backup" export/import
   already exercises the same idempotent-merge logic (`skip
   duplicates`) that this sync would need — the sync task is really that
   same logic running automatically against Supabase instead of a
   manually imported file.

## Migrating existing local data

No separate migration tooling needed: the facilitator area's **Full JSON
backup** export (`exportJsonBackup()`) already serializes every table
into one `JsonBackup` object, and `importJsonBackup()` already
merges-and-skips-duplicates. The first `RemoteDataStore` implementation
can reuse this exact format — point a one-off script (or a hidden admin
button) at a device's exported JSON file, and push each record into the
matching Postgres table with the same skip-duplicate-by-id logic already
written and tested for the local→local import path.

## Facilitator authentication

The current `#/admin` PIN gate (`AdminGate.tsx`, default `1313`) is
explicitly *not* real security — it only prevents an idle participant
from poking around the facilitator area on a shared device. With a real
backend:

- **Supabase Auth** (email + magic link, or email + password) for
  facilitators, with a `facilitators` table recording which
  `device_id`s / sessions each facilitator is allowed to see.
- RLS policies on every table keyed off `auth.uid()` so a facilitator
  only ever queries their own study's data.
- The local PIN gate stays as-is for the fully-offline `local` backend
  mode (demos, rehearsals, classrooms without reliable internet) — it's
  not replaced, just not relied on once real auth exists for the
  `remote` mode.
