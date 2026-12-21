import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import {
  CloudError,
  type CloudApi,
  type CloudDay7,
  type CloudParticipant,
} from "../data/cloudApi.ts";

export const TEST_CODE = "test-code";
export const FACILITATOR_ID = "00000000-0000-4000-8000-00000000fac1";

/**
 * The real supabase/*.sql files running on an in-memory Postgres, with the
 * few things Supabase provides (roles, auth.users, auth.uid) stubbed.
 */
export async function createStudyDatabase(): Promise<PGlite> {
  const db = await PGlite.create();
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `);
  await db.exec(readFileSync("supabase/schema.sql", "utf8"));
  await db.exec(readFileSync("supabase/seed_answer_key.sql", "utf8"));
  await db.exec(`
    insert into public.study_settings (facilitator_code) values ('${TEST_CODE}');
    insert into auth.users values ('${FACILITATOR_ID}', 'team@example.com');
    insert into public.facilitators select id from auth.users;
  `);
  return db;
}

/** Runs one statement the way a website visitor or signed-in user would. */
export async function queryAs<T>(
  db: PGlite,
  role: "anon" | "authenticated",
  sql: string,
  params: unknown[] = [],
  uid = "",
): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid', $1, true)", [uid]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}

/** Same calls as SupabaseCloudApi, answered by the in-memory database. */
export class TestCloudApi implements CloudApi {
  online = true;
  pushes = 0;
  /** Runs after a batch reached the database, before the app hears back. */
  afterPush: () => Promise<void> = async () => {};
  private readonly db: PGlite;

  constructor(db: PGlite) {
    this.db = db;
  }

  private async call<T>(sql: string, params: unknown[]): Promise<T> {
    if (!this.online) throw new CloudError("offline");
    try {
      const rows = await queryAs<{ result: T }>(this.db, "anon", sql, params);
      return rows[0].result;
    } catch (error) {
      throw new CloudError((error as Error).message);
    }
  }

  register: CloudApi["register"] = (input) =>
    this.call<CloudParticipant>(
      "select public.register_participant($1, $2, $3, $4, $5, $6, $7) as result",
      [
        input.token,
        input.mode,
        input.isDemo,
        JSON.stringify(input.consent),
        input.deviceId,
        input.facilitatorCode ?? null,
        input.isDemo ? null : (input.condition ?? null),
      ],
    );

  push: CloudApi["push"] = async (batch) => {
    this.pushes += 1;
    await this.call<number>(
      "select public.push_records($1, $2, $3, $4) as result",
      [
        batch.token,
        JSON.stringify(
          batch.records.map(({ id, kind, updatedAt, data }) => ({
            id,
            kind,
            updatedAt,
            data,
          })),
        ),
        batch.status?.value ?? null,
        batch.status?.updatedAt ?? null,
      ],
    );
    await this.afterPush();
  };

  saveContact: CloudApi["saveContact"] = async (token, fullName) => {
    await this.call<boolean>("select public.save_contact($1, $2) as result", [
      token,
      fullName,
    ]);
  };

  day7: CloudApi["day7"] = (token) =>
    this.call<CloudDay7 | null>("select public.day7_lookup($1) as result", [
      token,
    ]);
}
