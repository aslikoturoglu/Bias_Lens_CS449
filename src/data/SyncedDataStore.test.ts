import "fake-indexeddb/auto";
import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createStudyDatabase, TEST_CODE, TestCloudApi } from "../test/studyDatabase.ts";
import { SyncedDataStore } from "./SyncedDataStore.ts";
import type { NewTestResponseInput, RegisterParticipantInput } from "./types.ts";

let db: PGlite;
let cloud: TestCloudApi;
const stores: SyncedDataStore[] = [];

function newPhone(): SyncedDataStore {
  const store = new SyncedDataStore(cloud, `phone-${crypto.randomUUID()}`);
  stores.push(store);
  return store;
}

function person(
  overrides: Partial<RegisterParticipantInput> = {},
): RegisterParticipantInput {
  return {
    token: crypto.randomUUID(),
    mode: "in_person",
    isDemo: false,
    deviceId: "device-1",
    facilitatorCode: TEST_CODE,
    consent: {
      informed: true,
      risksData: true,
      voluntary: true,
      adult: true,
      at: "2026-12-19T10:00:00.000Z",
    },
    ...overrides,
  };
}

function answer(
  participantId: string,
  overrides: Partial<NewTestResponseInput> = {},
): NewTestResponseInput {
  return {
    participantId,
    testPoint: "pre",
    setId: "A",
    itemId: "A1",
    position: 1,
    hasProblem: true,
    lensId: "L1",
    markedSentences: [1],
    revisionText: "",
    timeMs: 1000,
    ...overrides,
  };
}

async function cloudRows(): Promise<{ kind: string; data: Record<string, unknown> }[]> {
  return (
    await db.query<{ kind: string; data: Record<string, unknown> }>(
      "select kind, data from public.records order by received_at",
    )
  ).rows;
}

beforeEach(async () => {
  db = await createStudyDatabase();
  cloud = new TestCloudApi(db);
});

afterEach(() => {
  for (const store of stores.splice(0)) store.dispose();
});

describe("SyncedDataStore", () => {
  it("gives two phones different participant IDs", async () => {
    const [a, b] = await Promise.all([
      newPhone().registerParticipant(person()),
      newPhone().registerParticipant(person()),
    ]);
    expect([a.id, b.id].sort()).toEqual(["P001", "P002"]);
  });

  it("keeps working offline and sends everything once the network is back", async () => {
    const store = newPhone();
    const p = await store.registerParticipant(person());
    await store.syncNow();

    cloud.online = false;
    await store.saveTestResponse(answer(p.id));
    await store.updateParticipant(p.id, { status: "in_progress" });
    await store.syncNow();
    expect(store.getSyncStatus()).toEqual({ state: "waiting", pending: 2 });
    expect(await cloudRows()).toEqual([]);

    cloud.online = true;
    await store.syncNow();
    expect(store.getSyncStatus()).toEqual({ state: "saved", pending: 0 });
    expect((await cloudRows()).map((r) => r.data.itemId)).toEqual(["A1"]);
    const { rows } = await db.query("select status from public.participants");
    expect(rows).toEqual([{ status: "in_progress" }]);
  });

  it("never reports saved while something is still only on the phone", async () => {
    const store = newPhone();
    expect(store.getSyncStatus().state).toBe("syncing");
    await store.syncNow();
    expect(store.getSyncStatus().state).toBe("saved");

    const participant = await store.registerParticipant(person());
    await store.syncNow();
    await store.updateParticipant(participant.id, { status: "in_progress" });
    expect(store.getSyncStatus()).toEqual({ state: "syncing", pending: 1 });
    await store.syncNow();
    expect(store.getSyncStatus()).toEqual({ state: "saved", pending: 0 });
  });

  it("counts an answer written before the first sync as unsaved", async () => {
    const store = newPhone();
    await store.registerParticipant(person());
    expect(store.getSyncStatus()).toEqual({ state: "syncing", pending: 1 });
  });

  it("keeps sending while answers arrive without a pause", async () => {
    const store = newPhone();
    const participant = await store.registerParticipant(person());
    const deadline = Date.now() + 3_000;
    while (cloud.pushes === 0 && Date.now() < deadline) {
      await store.updateParticipant(participant.id, { status: "in_progress" });
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    expect(cloud.pushes).toBeGreaterThan(0);
  });

  it("does not duplicate a batch whose confirmation was lost", async () => {
    const store = newPhone();
    const p = await store.registerParticipant(person());
    await store.saveTestResponse(answer(p.id));
    cloud.afterPush = async () => {
      cloud.afterPush = async () => {};
      throw new Error("connection dropped after the write");
    };
    await store.syncNow();
    expect(store.getSyncStatus().state).toBe("waiting");
    await store.syncNow();
    expect(store.getSyncStatus().state).toBe("saved");
    expect(await cloudRows()).toHaveLength(1);
  });

  it("re-sends a record that changed while it was being sent", async () => {
    const store = newPhone();
    const p = await store.registerParticipant(person());
    const session = await store.createSession({
      participantId: p.id,
      condition: p.condition,
    });
    await new Promise((resolve) => setTimeout(resolve, 5));
    cloud.afterPush = async () => {
      cloud.afterPush = async () => {};
      await store.endSession(session.id, false);
    };
    await store.syncNow();
    expect(store.getSyncStatus().state).toBe("saved");
    const rows = await cloudRows();
    expect(rows).toHaveLength(1);
    expect(rows[0].data.endedAt).toBeTruthy();
  });

  it("splits a long offline session into several batches", async () => {
    const store = newPhone();
    const p = await store.registerParticipant(person());
    await store.syncNow();
    cloud.online = false;
    for (let i = 0; i < 230; i++) {
      await store.saveTestResponse(answer(p.id, { position: i }));
    }
    cloud.online = true;
    cloud.pushes = 0;
    await store.syncNow();
    expect(cloud.pushes).toBeGreaterThanOrEqual(3);
    expect(await cloudRows()).toHaveLength(230);
  });

  it("one refused participant does not block the others", async () => {
    const store = newPhone();
    const deleted = await store.registerParticipant(person());
    const other = await store.registerParticipant(person());
    await db.query("delete from public.participants where id = $1", [deleted.id]);
    await store.saveTestResponse(answer(deleted.id));
    await store.saveTestResponse(answer(other.id));
    await store.syncNow();
    expect((await cloudRows()).map((r) => r.data.participantId)).toEqual([other.id]);
  });

  it("sends the name only to the separate contact list", async () => {
    const store = newPhone();
    const p = await store.registerParticipant(person());
    await store.upsertContact({ participantId: p.id, fullName: "Jane Doe" });
    await store.saveTestResponse(answer(p.id));
    await store.syncNow();
    const everything = await db.query(
      "select (select json_agg(p) from public.participants p)::text || (select json_agg(r) from public.records r)::text as dump",
    );
    expect(JSON.stringify(everything.rows)).toContain(p.id);
    expect(JSON.stringify(everything.rows)).not.toContain("Jane");
    const { rows } = await db.query("select participant_id, full_name from public.contacts");
    expect(rows).toEqual([{ participant_id: p.id, full_name: "Jane Doe" }]);
  });

  it("keeps the name on the phone when the contact list cannot be reached", async () => {
    const store = newPhone();
    const p = await store.registerParticipant(person());
    cloud.online = false;
    await store.upsertContact({ participantId: p.id, fullName: "Jane Doe" });
    expect((await store.getContact(p.id))?.fullName).toBe("Jane Doe");
    const { rows } = await db.query("select count(*)::int as n from public.contacts");
    expect(rows).toEqual([{ n: 0 }]);
  });

  it("never sends a name saved without the database (offline demo)", async () => {
    const store = newPhone();
    cloud.online = false;
    const demo = await store.registerParticipant(person({ isDemo: true }));
    cloud.online = true;
    await store.upsertContact({ participantId: demo.id, fullName: "Demo participant" });
    const { rows } = await db.query("select count(*)::int as n from public.contacts");
    expect(rows).toEqual([{ n: 0 }]);
  });

  it("does not invent an ID when registration cannot reach the database", async () => {
    const store = newPhone();
    cloud.online = false;
    await expect(store.registerParticipant(person())).rejects.toThrow("offline");
    expect(await store.listParticipants()).toEqual([]);
  });

  it("uses the condition the facilitator chose", async () => {
    const store = newPhone();
    const conditions = [];
    for (const condition of ["sheet", "cards", undefined] as const) {
      const p = await store.registerParticipant({ ...person(), condition });
      conditions.push(p.condition);
    }
    // The third one is automatic: number 3 belongs to the information sheet.
    expect(conditions).toEqual(["sheet", "cards", "sheet"]);
    const rows = await db.query("select condition from public.participants order by number");
    expect(rows.rows.map((r) => (r as { condition: string }).condition)).toEqual(conditions);
  });

  it("always opens a demo with the cards", async () => {
    const store = newPhone();
    for (let i = 0; i < 3; i++) {
      const demo = await store.registerParticipant({ ...person(), isDemo: true });
      expect(demo.condition).toBe("cards");
    }
  });

  it("still opens a demo offline, under an ID the database never uses", async () => {
    const store = newPhone();
    cloud.online = false;
    const demo = await store.registerParticipant(person({ isDemo: true }));
    expect(demo.id).toBe("P999");
    cloud.online = true;
    await store.syncNow();
    expect(store.getSyncStatus()).toEqual({ state: "saved", pending: 0 });
  });
});

describe("day-7 link", () => {
  it("works on a phone that never saw the participant", async () => {
    const teamPhone = newPhone();
    const p = await teamPhone.registerParticipant(person());
    await teamPhone.saveTestResponse(answer(p.id, { testPoint: "post", setId: "B", itemId: "B1" }));
    await teamPhone.syncNow();

    const ownPhone = newPhone();
    const access = await ownPhone.openDay7(p.token!);
    expect(access?.participant.id).toBe(p.id);
    expect(access?.postTestAt).toBeTruthy();

    await ownPhone.saveTestResponse(answer(p.id, { testPoint: "day7", setId: "C", itemId: "C1" }));
    await ownPhone.syncNow();
    expect((await teamPhone.openDay7(p.token!))?.answeredItemIds).toEqual(["C1"]);
  });

  it("rejects unknown and malformed links", async () => {
    const store = newPhone();
    expect(await store.openDay7(crypto.randomUUID())).toBeNull();
    expect(await store.openDay7("not-a-link")).toBeNull();
  });
});
