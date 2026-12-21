// @vitest-environment node
import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import {
  createStudyDatabase,
  FACILITATOR_ID,
  queryAs,
  TEST_CODE,
} from "../test/studyDatabase.ts";

const CONSENT = JSON.stringify({
  informed: true,
  risksData: true,
  voluntary: true,
  adult: true,
  at: "2026-12-19T10:00:00.000Z",
});

interface Assigned {
  id: string;
  condition: string;
  setOrder: string;
}

let db: PGlite;

beforeEach(async () => {
  db = await createStudyDatabase();
});

async function register(
  options: {
    token?: string;
    mode?: string;
    demo?: boolean;
    consent?: string;
    code?: string | null;
  } = {},
): Promise<Assigned & { token: string }> {
  const token = options.token ?? crypto.randomUUID();
  const [row] = await queryAs<{ r: Assigned }>(
    db,
    "anon",
    "select public.register_participant($1, $2, $3, $4, 'device', $5) as r",
    [
      token,
      options.mode ?? "in_person",
      options.demo ?? false,
      options.consent ?? CONSENT,
      options.code === undefined ? TEST_CODE : options.code,
    ],
  );
  return { ...row.r, token };
}

function push(token: string, records: object[], status?: [string, string]) {
  return queryAs(
    db,
    "anon",
    "select public.push_records($1, $2, $3, $4)",
    [token, JSON.stringify(records), status?.[0] ?? null, status?.[1] ?? null],
  );
}

function record(participantId: string, data: object = {}, id = crypto.randomUUID()) {
  return {
    id,
    kind: "event",
    updatedAt: "2026-12-19T10:00:00.000Z",
    data: { participantId, ...data },
  };
}

describe("registration", () => {
  it("balances condition and set order in every block of four", async () => {
    const people: Assigned[] = [];
    for (let i = 0; i < 8; i++) people.push(await register());
    expect(people.map((p) => `${p.id} ${p.condition} ${p.setOrder}`)).toEqual([
      "P001 cards A->B",
      "P002 sheet B->A",
      "P003 sheet A->B",
      "P004 cards B->A",
      "P005 cards A->B",
      "P006 sheet B->A",
      "P007 sheet A->B",
      "P008 cards B->A",
    ]);
  });

  it("returns the same person when a lost request is repeated", async () => {
    const first = await register();
    const again = await register({ token: first.token });
    expect(again.id).toBe(first.id);
    expect((await register()).id).toBe("P002");
  });

  it("never reuses the number of a deleted participant", async () => {
    await register();
    await db.exec("delete from public.participants");
    expect((await register()).id).toBe("P002");
  });

  it("keeps remote and demo participants out of the main number range", async () => {
    await db.exec("update public.study_settings set remote_open = true");
    expect((await register({ mode: "remote", code: null })).id).toBe("P501");
    expect((await register({ demo: true })).id).toBe("P901");
    expect((await register()).id).toBe("P001");
  });

  it("refuses a wrong code, a closed remote link and missing consent", async () => {
    await expect(register({ code: "guess" })).rejects.toThrow("invalid_code");
    await expect(register({ code: null })).rejects.toThrow("invalid_code");
    await expect(register({ demo: true, code: null })).rejects.toThrow(
      "invalid_code",
    );
    await expect(register({ mode: "remote" })).rejects.toThrow("remote_closed");
    await expect(
      register({ consent: JSON.stringify({ informed: true }) }),
    ).rejects.toThrow("consent_required");
  });
});

describe("what a website visitor can reach", () => {
  it.each([
    "participants",
    "records",
    "answer_key",
    "study_settings",
    "facilitators",
    "id_counters",
    "contacts",
  ])("cannot read or change %s", async (table) => {
    await register();
    for (const role of ["anon", "authenticated"] as const) {
      const attempt = queryAs(db, role, `select * from public.${table}`);
      // A signed-in stranger may ask, but row security hides every row.
      const rows = await attempt.catch((e: Error) => {
        expect(e.message).toMatch(/permission denied/);
        return [];
      });
      expect(rows).toEqual([]);
    }
    await expect(
      queryAs(db, "anon", `delete from public.${table}`),
    ).rejects.toThrow(/permission denied/);
  });

  it("cannot write without a valid participant token", async () => {
    const { id } = await register();
    await expect(push(crypto.randomUUID(), [record(id)])).rejects.toThrow(
      "unknown_token",
    );
  });

  it("cannot write into or overwrite another participant's records", async () => {
    const a = await register();
    const b = await register();
    const original = record(a.id, { value: "a" });
    await push(a.token, [original]);

    await expect(push(b.token, [record(a.id)])).rejects.toThrow("invalid_record");
    await push(b.token, [
      { ...record(b.id, { value: "b" }, original.id), updatedAt: "2027-01-01T00:00:00Z" },
    ]);
    const { rows } = await db.query("select participant_id, data from public.records");
    expect(rows).toEqual([{ participant_id: a.id, data: original.data }]);
  });

  it("cannot store a name", async () => {
    const { id, token } = await register();
    await expect(
      push(token, [record(id, { fullName: "Jane Doe" })]),
    ).rejects.toThrow("invalid_record");
    await expect(
      push(token, [{ ...record(id), kind: "contact" }]),
    ).rejects.toThrow(/check constraint/);
  });
});

describe("save_contact", () => {
  const save = (token: string, name: string | null) =>
    queryAs(db, "anon", "select public.save_contact($1, $2)", [token, name]);

  it("keeps the name in the separate contact list, readable by the team only", async () => {
    const { id, token } = await register();
    await save(token, "  Jane Doe ");
    await save(token, "Jane Roe");
    const team = await queryAs(
      db,
      "authenticated",
      "select participant_id, full_name from public.contacts",
      [],
      FACILITATOR_ID,
    );
    expect(team).toEqual([{ participant_id: id, full_name: "Jane Roe" }]);
    const elsewhere = await db.query(
      "select (select json_agg(p) from public.participants p)::text as dump",
    );
    expect(JSON.stringify(elsewhere.rows)).not.toContain("Jane");
  });

  it("needs the participant's own token and a real name", async () => {
    const { token } = await register();
    await expect(save(crypto.randomUUID(), "Jane Doe")).rejects.toThrow("unknown_token");
    await expect(save(token, "   ")).rejects.toThrow("invalid_name");
    await expect(save(token, null)).rejects.toThrow("invalid_name");
    await expect(save(token, "x".repeat(201))).rejects.toThrow("invalid_name");
  });

  it("is deleted with the participant", async () => {
    const { id, token } = await register();
    await save(token, "Jane Doe");
    await queryAs(
      db,
      "authenticated",
      "delete from public.participants where id = $1",
      [id],
      FACILITATOR_ID,
    );
    const { rows } = await db.query("select count(*)::int as n from public.contacts");
    expect(rows).toEqual([{ n: 0 }]);
  });
});

describe("push_records", () => {
  it("updates a repeated record instead of duplicating it, newest wins", async () => {
    const { id, token } = await register();
    const first = record(id, { v: 1 });
    await push(token, [first]);
    await push(token, [
      { ...first, updatedAt: "2026-12-19T11:00:00.000Z", data: { participantId: id, v: 2 } },
    ]);
    await push(token, [first]);
    const { rows } = await db.query("select data ->> 'v' as v from public.records");
    expect(rows).toEqual([{ v: "2" }]);
  });

  it("ignores an older status that arrives late", async () => {
    const { token } = await register();
    await push(token, [], ["completed", "2026-12-19T11:00:00Z"]);
    await push(token, [], ["in_progress", "2026-12-19T10:00:00Z"]);
    const { rows } = await db.query("select status from public.participants");
    expect(rows).toEqual([{ status: "completed" }]);
  });
});

describe("facilitators", () => {
  it("can read the study data and the 24-item answer key", async () => {
    await register();
    const read = (table: string) =>
      queryAs(db, "authenticated", `select * from public.${table}`, [], FACILITATOR_ID);
    expect(await read("participants")).toHaveLength(1);
    const key = (await read("answer_key")) as { set_id: string; has_problem: boolean }[];
    expect(key).toHaveLength(24);
    for (const set of ["A", "B", "C"]) {
      expect(key.filter((k) => k.set_id === set && k.has_problem)).toHaveLength(5);
    }
  });

  it("can delete a participant with everything that belongs to them", async () => {
    const { id, token } = await register();
    await push(token, [record(id)]);
    await queryAs(
      db,
      "authenticated",
      "delete from public.participants where id = $1",
      [id],
      FACILITATOR_ID,
    );
    const { rows } = await db.query("select count(*)::int as n from public.records");
    expect(rows).toEqual([{ n: 0 }]);
  });
});
