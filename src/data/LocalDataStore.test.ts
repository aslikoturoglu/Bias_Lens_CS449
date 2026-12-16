import "fake-indexeddb/auto";
import Dexie from "dexie";
import { beforeEach, describe, expect, it } from "vitest";
import { LocalDataStore } from "./LocalDataStore.ts";
import type { NewParticipantInput } from "./types.ts";

function makeParticipantInput(
  overrides: Partial<NewParticipantInput> = {},
): NewParticipantInput {
  return {
    id: "P001",
    condition: "cards",
    setOrder: "A->B",
    isDemo: false,
    deviceId: "device-1",
    consent: {
      informed: true,
      risksData: true,
      voluntary: true,
      adult: true,
      at: "2026-12-01T00:00:00.000Z",
    },
    ...overrides,
  };
}

let store: LocalDataStore;

beforeEach(() => {
  store = new LocalDataStore(`bias-lens-test-${crypto.randomUUID()}`);
});

describe("participants", () => {
  it("creates and retrieves a participant with base fields filled in", async () => {
    const participant = await store.createParticipant(makeParticipantInput());
    expect(participant.schemaVersion).toBe(1);
    expect(participant.status).toBe("registered");
    expect(participant.createdAt).toBeTruthy();
    expect(participant.syncedAt).toBeNull();

    const fetched = await store.getParticipant("P001");
    expect(fetched).toEqual(participant);
  });

  it("lists all participants", async () => {
    await store.createParticipant(makeParticipantInput({ id: "P001" }));
    await store.createParticipant(makeParticipantInput({ id: "P002" }));
    const all = await store.listParticipants();
    expect(all.map((p) => p.id).sort()).toEqual(["P001", "P002"]);
  });

  it("updates a participant and bumps updatedAt", async () => {
    const created = await store.createParticipant(makeParticipantInput());
    await store.updateParticipant("P001", { status: "completed" });
    const updated = await store.getParticipant("P001");
    expect(updated?.status).toBe("completed");
    expect(updated?.updatedAt).not.toBe(created.updatedAt);
  });

  it("deleting a participant cascades contact, sessions, card results and events", async () => {
    await store.createParticipant(makeParticipantInput());
    await store.upsertContact({ participantId: "P001", fullName: "Jane Doe" });
    const session = await store.createSession({
      participantId: "P001",
      condition: "cards",
    });
    await store.saveCardResult(makeCardResultInput("P001", session.id));
    await store.logEvent({
      participantId: "P001",
      sessionId: session.id,
      scenarioId: "S01",
      type: "session_start",
      payload: {},
      inputMethod: null,
      msSinceSessionStart: 0,
    });

    await store.deleteParticipant("P001");

    expect(await store.getParticipant("P001")).toBeUndefined();
    expect(await store.getContact("P001")).toBeUndefined();
    expect(await store.listSessionsByParticipant("P001")).toEqual([]);
    expect(await store.listCardResults({ includeDemo: true })).toEqual([]);
    expect(await store.listEvents({ includeDemo: true })).toEqual([]);
  });
});

describe("contacts", () => {
  it("stores contacts separately from participants and keeps the name out of the participant record", async () => {
    await store.createParticipant(makeParticipantInput());
    await store.upsertContact({ participantId: "P001", fullName: "Jane Doe" });

    const participant = await store.getParticipant("P001");
    expect(JSON.stringify(participant)).not.toContain("Jane Doe");

    const contact = await store.getContact("P001");
    expect(contact?.fullName).toBe("Jane Doe");
  });

  it("upserting a contact again updates it in place rather than duplicating", async () => {
    await store.upsertContact({ participantId: "P001", fullName: "Jane Doe" });
    await store.upsertContact({ participantId: "P001", fullName: "Jane A. Doe" });
    const contacts = await store.listContacts();
    expect(contacts).toHaveLength(1);
    expect(contacts[0].fullName).toBe("Jane A. Doe");
  });
});

describe("sessions", () => {
  it("creates a session and can end it", async () => {
    const session = await store.createSession({
      participantId: "P001",
      condition: "cards",
    });
    expect(session.endedAt).toBeNull();
    expect(session.endedEarly).toBe(false);

    await store.endSession(session.id, true);
    const ended = await store.getSession(session.id);
    expect(ended?.endedAt).toBeTruthy();
    expect(ended?.endedEarly).toBe(true);
  });

  it("lists sessions across every participant", async () => {
    await store.createSession({ participantId: "P001", condition: "cards" });
    await store.createSession({ participantId: "P001", condition: "cards" });
    await store.createSession({ participantId: "P002", condition: "sheet" });

    const all = await store.listAllSessions();
    expect(all).toHaveLength(3);
    expect(all.map((s) => s.participantId).sort()).toEqual([
      "P001",
      "P001",
      "P002",
    ]);
  });
});

function makeCardResultInput(participantId: string, sessionId: string) {
  return {
    participantId,
    sessionId,
    scenarioId: "S01",
    lensChosen: "L1",
    lensCorrect: true,
    scenarioInputMethod: "qr" as const,
    lensInputMethod: "qr" as const,
    markedSentences: [1, 2],
    intendedSentences: [1, 2, 4],
    hits: 2,
    falseAlarms: 0,
    misses: 1,
    revisionText: "Do not tie gender to occupation.",
    strategyText: null,
    strategyQuality: null,
    stepTimesMs: {},
    totalMs: 1000,
  };
}

describe("card results and events demo filtering", () => {
  it("excludes demo participants from card results and events by default", async () => {
    await store.createParticipant(makeParticipantInput({ id: "P001", isDemo: false }));
    await store.createParticipant(makeParticipantInput({ id: "P002", isDemo: true }));
    const session1 = await store.createSession({ participantId: "P001", condition: "cards" });
    const session2 = await store.createSession({ participantId: "P002", condition: "cards" });
    await store.saveCardResult(makeCardResultInput("P001", session1.id));
    await store.saveCardResult(makeCardResultInput("P002", session2.id));
    await store.logEvent({
      participantId: "P001",
      sessionId: session1.id,
      scenarioId: "S01",
      type: "card_completed",
      payload: {},
      inputMethod: "qr",
      msSinceSessionStart: 10,
    });
    await store.logEvent({
      participantId: "P002",
      sessionId: session2.id,
      scenarioId: "S01",
      type: "card_completed",
      payload: {},
      inputMethod: "qr",
      msSinceSessionStart: 10,
    });

    const results = await store.listCardResults();
    expect(results.map((r) => r.participantId)).toEqual(["P001"]);

    const events = await store.listEvents();
    expect(events.map((e) => e.participantId)).toEqual(["P001"]);

    const resultsWithDemo = await store.listCardResults({ includeDemo: true });
    expect(resultsWithDemo).toHaveLength(2);
  });
});

describe("qr trials", () => {
  it("saves, lists and clears trials", async () => {
    await store.saveQrTrial({
      expected: "BL-S01",
      decoded: "BL-S01",
      correct: true,
      ms: 450,
      lighting: "normal",
      userAgent: "test-agent",
    });
    expect(await store.listQrTrials()).toHaveLength(1);
    await store.clearQrTrials();
    expect(await store.listQrTrials()).toHaveLength(0);
  });
});

describe("CSV exports", () => {
  it("participants_study export never contains the participant's name", async () => {
    await store.createParticipant(makeParticipantInput());
    await store.upsertContact({ participantId: "P001", fullName: "Jane Doe" });
    const csv = await store.exportParticipantsCsv(true);
    expect(csv).toContain("P001");
    expect(csv).not.toContain("Jane Doe");
  });

  it("card_results export never contains a name column", async () => {
    await store.createParticipant(makeParticipantInput());
    await store.upsertContact({ participantId: "P001", fullName: "Jane Doe" });
    const session = await store.createSession({ participantId: "P001", condition: "cards" });
    await store.saveCardResult(makeCardResultInput("P001", session.id));
    const csv = await store.exportCardResultsCsv(true);
    expect(csv).not.toContain("Jane Doe");
  });

  it("contacts export contains the full name", async () => {
    await store.upsertContact({ participantId: "P001", fullName: "Jane Doe" });
    const csv = await store.exportContactsCsv();
    expect(csv).toContain("Jane Doe");
  });
});

describe("JSON backup", () => {
  it("exports everything and re-imports it into an empty store, skipping duplicates on a second import", async () => {
    await store.createParticipant(makeParticipantInput());
    await store.upsertContact({ participantId: "P001", fullName: "Jane Doe" });
    const session = await store.createSession({ participantId: "P001", condition: "cards" });
    await store.saveCardResult(makeCardResultInput("P001", session.id));

    const backup = await store.exportJsonBackup();
    expect(backup.participants).toHaveLength(1);

    const fresh = new LocalDataStore(`bias-lens-test-${crypto.randomUUID()}`);
    const firstImport = await fresh.importJsonBackup(backup);
    expect(firstImport).toEqual({ imported: 4, skipped: 0 });

    const secondImport = await fresh.importJsonBackup(backup);
    expect(secondImport.imported).toBe(0);
    expect(secondImport.skipped).toBe(4);

    expect(await fresh.getParticipant("P001")).toBeTruthy();
  });
});

describe("resetAllData", () => {
  it("clears every table", async () => {
    await store.createParticipant(makeParticipantInput());
    await store.upsertContact({ participantId: "P001", fullName: "Jane Doe" });
    await store.saveQrTrial({
      expected: "BL-L1",
      decoded: "BL-L1",
      correct: true,
      ms: 300,
      lighting: "dim",
      userAgent: "test-agent",
    });
    await store.saveLensChallengeResult(makeLensChallengeResultInput("P001", "s1"));

    await store.resetAllData();

    expect(await store.listParticipants()).toEqual([]);
    expect(await store.listContacts()).toEqual([]);
    expect(await store.listQrTrials()).toEqual([]);
    expect(await store.listLensChallengeResults({ includeDemo: true })).toEqual(
      [],
    );
  });
});

function makeLensChallengeResultInput(participantId: string, sessionId: string) {
  return {
    participantId,
    sessionId,
    lensId: "L1",
    optionOrder: ["L1-b", "L1-a", "L1-d", "L1-c"],
    chosenOptionId: "L1-a",
    chosenCategory: "L1",
    correct: true,
    timeToAnswerMs: 4200,
    inputMethod: "qr" as const,
    isRepeat: false,
  };
}

describe("lens challenge results", () => {
  it("saves and lists a lens challenge result with base fields filled in", async () => {
    await store.createParticipant(makeParticipantInput());
    const session = await store.createSession({
      participantId: "P001",
      condition: "cards",
    });
    const saved = await store.saveLensChallengeResult(
      makeLensChallengeResultInput("P001", session.id),
    );
    expect(saved.schemaVersion).toBe(1);
    expect(saved.completedAt).toBeTruthy();

    const results = await store.listLensChallengeResults({
      participantId: "P001",
    });
    expect(results).toHaveLength(1);
    expect(results[0].lensId).toBe("L1");
  });

  it("excludes demo participants by default", async () => {
    await store.createParticipant(makeParticipantInput({ id: "P001", isDemo: false }));
    await store.createParticipant(makeParticipantInput({ id: "P002", isDemo: true }));
    await store.saveLensChallengeResult(makeLensChallengeResultInput("P001", "s1"));
    await store.saveLensChallengeResult(makeLensChallengeResultInput("P002", "s2"));

    const results = await store.listLensChallengeResults();
    expect(results.map((r) => r.participantId)).toEqual(["P001"]);

    const withDemo = await store.listLensChallengeResults({ includeDemo: true });
    expect(withDemo).toHaveLength(2);
  });

  it("deleting a participant also removes their lens challenge results", async () => {
    await store.createParticipant(makeParticipantInput());
    await store.saveLensChallengeResult(makeLensChallengeResultInput("P001", "s1"));

    await store.deleteParticipant("P001");

    expect(
      await store.listLensChallengeResults({ includeDemo: true }),
    ).toEqual([]);
  });

  it("exports lens_results.csv without any name column", async () => {
    await store.createParticipant(makeParticipantInput());
    await store.upsertContact({ participantId: "P001", fullName: "Jane Doe" });
    await store.saveLensChallengeResult(makeLensChallengeResultInput("P001", "s1"));

    const csv = await store.exportLensResultsCsv(true);
    expect(csv).toContain("P001");
    expect(csv).not.toContain("Jane Doe");
  });
});

describe("schema migration v1 -> v2", () => {
  it("preserves existing v1 data and makes the new lensChallengeResults table usable", async () => {
    const dbName = `bias-lens-migration-test-${crypto.randomUUID()}`;

    // Simulate a database created before this feature existed (schema v1 only).
    const v1Db = new Dexie(dbName);
    v1Db.version(1).stores({
      participants: "id, condition, isDemo, status",
      contacts: "participantId",
      sessions: "id, participantId",
      cardResults: "id, participantId, sessionId, scenarioId",
      events: "id, participantId, sessionId, type",
      qrTrials: "id",
    });
    await v1Db.open();
    await v1Db.table("participants").add({
      ...makeParticipantInput(),
      schemaVersion: 1,
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-01T00:00:00.000Z",
      syncedAt: null,
      status: "registered",
    });
    v1Db.close();

    const migrated = new LocalDataStore(dbName);
    const participant = await migrated.getParticipant("P001");
    expect(participant).toBeTruthy();
    expect(participant?.condition).toBe("cards");

    await migrated.saveLensChallengeResult(
      makeLensChallengeResultInput("P001", "s1"),
    );
    expect(
      await migrated.listLensChallengeResults({ participantId: "P001" }),
    ).toHaveLength(1);
  });
});
