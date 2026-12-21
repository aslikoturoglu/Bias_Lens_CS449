# Online study database

The app writes every record to the phone first (IndexedDB) and copies it to a
shared Postgres database on Supabase in the background. A session therefore
survives a dropped connection; only registration needs one.

| Part | File |
|---|---|
| Tables, functions, access rules | `supabase/schema.sql` |
| Changes for a database that already exists | `supabase/updates/` |
| Answer key | `supabase/seed_answer_key.sql` (generated) |
| Calls the website may make | `src/data/cloudApi.ts` |
| Background copy with retries | `src/data/SyncedDataStore.ts` |
| Signed-in team access | `src/data/teamApi.ts` |

`VITE_DATA_BACKEND=local` (default) keeps everything on the device, as before.
`VITE_DATA_BACKEND=remote` switches the online database on.

## Tables

- `participants`: ID, secret token, mode (in person / remote), condition, set
  order, consent, status. No names.
- `records`: one row per answer, questionnaire, card result, lens result,
  session or event, with the record itself as JSON. Sending the same record
  twice updates it instead of creating a copy.
- `contacts`: the separate contact list, participant ID and name only, for
  in-person participants registered from 22 December 2026. Only the team can
  read it; it never goes into an export. Empty it after the one-week
  follow-up (`delete from public.contacts;`), as the consent form promises.
  Older names stay on the phone that registered the person.
- `answer_key`: correct answers of test sets A, B and C. Never part of the
  website.
- `facilitators`, `study_settings`, `id_counters`: who may read the data, the
  registration code, the remote switch, and the next free number.

## Who can do what

| | Visitor (publishable key) | Signed-in team account |
|---|---|---|
| Read any table | no | yes, if listed in `facilitators` |
| Register | in person: with the registration code; remote: only while `remote_open` is true | same |
| Save answers | only for the participant whose secret token they hold | same |
| Delete a participant | no | yes |

The publishable key is meant to be public. The **secret key and the database
password are never used by this project**; do not put them in the code, in
Vercel or in a chat.

## Assignment

The database hands out numbers, so two phones can never both create P001.
Conditions and set orders are balanced in blocks of four:

| Number | Condition | Set order |
|---|---|---|
| 1, 5, 9, … | cards | A→B |
| 2, 6, 10, … | sheet | B→A |
| 3, 7, 11, … | sheet | A→B |
| 4, 8, 12, … | cards | B→A |

The facilitator can also choose the condition at sign-up. Use that for trying
things out only: it breaks the balance of the blocks.

In-person participants get P001–P499, remote ones P501–P899 and demos
P901–P989. A demo started without a connection gets P999 downwards and stays on
the phone.

## Setting it up

1. Create a free Supabase project in an EU region.
2. SQL Editor: run `supabase/schema.sql`, then `supabase/seed_answer_key.sql`.
3. Follow the four notes at the end of `schema.sql` (registration code, close
   public sign-ups, add the team account).
4. Build the site with `VITE_DATA_BACKEND=remote`, `VITE_SUPABASE_URL`,
   `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_ADMIN_PIN` (see `.env.example`).

A free project is paused after one week without use. Open the team panel every
few days until the last day-7 test is in, and download the CSV files as a
backup.

If `docs/study/TEST_SETS.md` or `ANSWER_KEY.md` changes, run
`node scripts/build-study-content.mjs`, then run the new
`seed_answer_key.sql` again. Do not change them once the main study has
started.

## Withdrawal

Sign in with the team account and delete the participant in the facilitator
list (removes every record and the name for the whole team), then on the phone
that was used (removes the local copy).
