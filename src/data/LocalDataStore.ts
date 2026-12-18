import Dexie, { type EntityTable } from "dexie";
import type { CardResultFilter, DataStore, EventFilter } from "./DataStore.ts";
import { toCsv } from "./csv.ts";
import { cardResultsCsv, eventsCsv, lensResultsCsv } from "./studyCsv.ts";
import {
  conditionForParticipantNumber,
  formatParticipantId,
  nextParticipantNumber,
  parseParticipantId,
  setOrderForParticipantId,
} from "../lib/registration.ts";
import type {
  CardResult,
  Contact,
  Day7Access,
  Event,
  FormResponse,
  ImportResult,
  JsonBackup,
  LensChallengeResult,
  NewCardResultInput,
  NewContactInput,
  NewEventInput,
  NewFormResponseInput,
  NewLensChallengeResultInput,
  NewParticipantInput,
  NewQrTrialInput,
  NewSessionInput,
  NewTestResponseInput,
  Participant,
  ParticipantStatus,
  QrTrial,
  RegisterParticipantInput,
  Session,
  SyncStatus,
  TestResponse,
} from "./types.ts";

const V1_STORES = {
  participants: "id, condition, isDemo, status",
  contacts: "participantId",
  sessions: "id, participantId",
  cardResults: "id, participantId, sessionId, scenarioId",
  events: "id, participantId, sessionId, type",
  qrTrials: "id",
};

const V2_STORES = {
  ...V1_STORES,
  lensChallengeResults: "id, participantId, sessionId, lensId",
};

/** Tables whose rows belong to a participant and are copied online. Names
 * (contacts) and QR trials are deliberately not in this list. */
const SYNCED_TABLES = {
  sessions: "session",
  cardResults: "card_result",
  lensChallengeResults: "lens_result",
  events: "event",
  testResponses: "test_response",
  formResponses: "form_response",
} as const;

type SyncedTable = keyof typeof SYNCED_TABLES;
export type RecordKind = (typeof SYNCED_TABLES)[SyncedTable];

export interface UnsyncedRecord {
  table: SyncedTable;
  kind: RecordKind;
  id: string;
  updatedAt: string;
  data: object;
}

export interface UnsyncedBatch {
  participantId: string;
  token: string;
  /** Set when the participant row itself changed since the last sync. */
  status: { value: ParticipantStatus; updatedAt: string } | null;
  records: UnsyncedRecord[];
}

const LOCAL_SYNC_STATUS: SyncStatus = { state: "local", pending: 0 };

const ALL_TABLES = [
  "participants",
  "contacts",
  "sessions",
  "cardResults",
  "events",
  "qrTrials",
  "lensChallengeResults",
  "testResponses",
  "formResponses",
];

class BiasLensDB extends Dexie {
  participants!: EntityTable<Participant, "id">;
  contacts!: EntityTable<Contact, "participantId">;
  sessions!: EntityTable<Session, "id">;
  cardResults!: EntityTable<CardResult, "id">;
  events!: EntityTable<Event, "id">;
  qrTrials!: EntityTable<QrTrial, "id">;
  lensChallengeResults!: EntityTable<LensChallengeResult, "id">;
  testResponses!: EntityTable<TestResponse, "id">;
  formResponses!: EntityTable<FormResponse, "id">;

  constructor(name: string) {
    super(name);
    // Older versions are kept as-is so Dexie can upgrade existing databases
    // in place — v2 and v3 only add stores, so existing data is preserved.
    this.version(1).stores(V1_STORES);
    this.version(2).stores(V2_STORES);
    this.version(3).stores({
      ...V2_STORES,
      testResponses: "id, participantId, testPoint",
      formResponses: "id, participantId, form",
    });
  }
}

function nowIso(): string {
  return new Date().toISOString();
}

function withBaseFieldsCreated<T extends object>(
  input: T,
): T & { schemaVersion: 1; createdAt: string; updatedAt: string; syncedAt: null } {
  const at = nowIso();
  return { ...input, schemaVersion: 1, createdAt: at, updatedAt: at, syncedAt: null };
}

export class LocalDataStore implements DataStore {
  readonly backend: "local" | "remote" = "local";
  private db: BiasLensDB;

  constructor(dbName = "bias-lens") {
    this.db = new BiasLensDB(dbName);
  }

  /** Called after every change to study data; the synced store overrides it. */
  protected onWrite(): void {}

  getSyncStatus(): SyncStatus {
    return LOCAL_SYNC_STATUS;
  }

  subscribeSyncStatus(listener: () => void): () => void {
    void listener;
    return () => {};
  }

  async registerParticipant(
    input: RegisterParticipantInput,
  ): Promise<Participant> {
    const firstNumber = input.isDemo ? 901 : input.mode === "remote" ? 501 : 1;
    const ids = (await this.db.participants.toArray()).map((p) => p.id);
    const id =
      input.id ?? formatParticipantId(nextParticipantNumber(ids, firstNumber));
    const number = parseParticipantId(id);
    const setOrder = setOrderForParticipantId(id);
    if (number === null || setOrder === null) {
      throw new Error(`Invalid participant ID: ${id}`);
    }
    return this.createParticipant({
      id,
      condition: input.condition ?? conditionForParticipantNumber(number),
      setOrder,
      isDemo: input.isDemo,
      consent: input.consent,
      deviceId: input.deviceId,
      mode: input.mode,
      token: input.token,
    });
  }

  async openDay7(token: string): Promise<Day7Access | null> {
    const participant = await this.db.participants
      .filter((p) => p.token === token)
      .first();
    if (!participant) return null;
    const responses = await this.listTestResponses(participant.id);
    const postTimes = responses
      .filter((r) => r.testPoint === "post")
      .map((r) => r.completedAt)
      .sort();
    return {
      participant,
      postTestAt: postTimes.at(-1) ?? null,
      answeredItemIds: responses
        .filter((r) => r.testPoint === "day7")
        .map((r) => r.itemId),
    };
  }

  /** Stores a participant that already exists online, without re-sending it. */
  protected async adoptParticipant(participant: Participant): Promise<void> {
    const existing = await this.db.participants.get(participant.id);
    if (!existing) {
      await this.db.participants.add({ ...participant, syncedAt: nowIso() });
    }
  }

  /** Everything not yet copied online, grouped by participant. Participants
   * without a token (offline demos) have nowhere to go and are left out. */
  async collectUnsynced(): Promise<UnsyncedBatch[]> {
    const batches: UnsyncedBatch[] = [];
    for (const p of await this.db.participants.toArray()) {
      if (!p.token) continue;
      const records: UnsyncedRecord[] = [];
      for (const table of Object.keys(SYNCED_TABLES) as SyncedTable[]) {
        const rows = await this.db
          .table(table)
          .where("participantId")
          .equals(p.id)
          .filter((row) => row.syncedAt === null)
          .toArray();
        for (const row of rows) {
          const data = { ...row };
          delete data.syncedAt;
          records.push({
            table,
            kind: SYNCED_TABLES[table],
            id: data.id,
            updatedAt: data.updatedAt,
            data,
          });
        }
      }
      const status =
        p.syncedAt === null ? { value: p.status, updatedAt: p.updatedAt } : null;
      if (records.length > 0 || status) {
        batches.push({ participantId: p.id, token: p.token, status, records });
      }
    }
    return batches;
  }

  /** A row that changed again while it was being sent stays unsynced. */
  async markSynced(batch: UnsyncedBatch): Promise<void> {
    const syncedAt = nowIso();
    await this.db.transaction("rw", ALL_TABLES, async () => {
      for (const { table, id, updatedAt } of batch.records) {
        await this.db
          .table(table)
          .where("id")
          .equals(id)
          .filter((row) => row.updatedAt === updatedAt)
          .modify({ syncedAt });
      }
      if (batch.status) {
        const { updatedAt } = batch.status;
        await this.db.participants
          .where("id")
          .equals(batch.participantId)
          .filter((p) => p.updatedAt === updatedAt)
          .modify({ syncedAt });
      }
    });
  }

  async createParticipant(input: NewParticipantInput): Promise<Participant> {
    const participant: Participant = withBaseFieldsCreated({
      ...input,
      status: input.status ?? "registered",
    });
    await this.db.participants.add(participant);
    this.onWrite();
    return participant;
  }

  async getParticipant(id: string): Promise<Participant | undefined> {
    return this.db.participants.get(id);
  }

  async listParticipants(): Promise<Participant[]> {
    return this.db.participants.toArray();
  }

  async updateParticipant(
    id: string,
    patch: Partial<Omit<Participant, "id">>,
  ): Promise<void> {
    await this.db.participants.update(id, {
      ...patch,
      updatedAt: nowIso(),
      syncedAt: null,
    });
    this.onWrite();
  }

  async deleteParticipant(id: string): Promise<void> {
    await this.db.transaction(
      "rw",
      ALL_TABLES,
      async () => {
        await this.db.participants.delete(id);
        await this.db.contacts.delete(id);
        await this.db.sessions.where("participantId").equals(id).delete();
        await this.db.cardResults.where("participantId").equals(id).delete();
        await this.db.events.where("participantId").equals(id).delete();
        await this.db.lensChallengeResults
          .where("participantId")
          .equals(id)
          .delete();
        await this.db.testResponses.where("participantId").equals(id).delete();
        await this.db.formResponses.where("participantId").equals(id).delete();
      },
    );
    this.onWrite();
  }

  async upsertContact(input: NewContactInput): Promise<Contact> {
    const existing = await this.db.contacts.get(input.participantId);
    const contact: Contact = existing
      ? { ...existing, ...input, updatedAt: nowIso() }
      : withBaseFieldsCreated(input);
    await this.db.contacts.put(contact);
    return contact;
  }

  async getContact(participantId: string): Promise<Contact | undefined> {
    return this.db.contacts.get(participantId);
  }

  async listContacts(): Promise<Contact[]> {
    return this.db.contacts.toArray();
  }

  async createSession(input: NewSessionInput): Promise<Session> {
    const session: Session = withBaseFieldsCreated({
      ...input,
      id: crypto.randomUUID(),
      startedAt: input.startedAt ?? nowIso(),
      endedAt: null,
      endedEarly: false,
    });
    await this.db.sessions.add(session);
    this.onWrite();
    return session;
  }

  async endSession(id: string, endedEarly: boolean): Promise<void> {
    await this.db.sessions.update(id, {
      endedAt: nowIso(),
      endedEarly,
      updatedAt: nowIso(),
      syncedAt: null,
    });
    this.onWrite();
  }

  async getSession(id: string): Promise<Session | undefined> {
    return this.db.sessions.get(id);
  }

  async listSessionsByParticipant(participantId: string): Promise<Session[]> {
    return this.db.sessions.where("participantId").equals(participantId).toArray();
  }

  async listAllSessions(): Promise<Session[]> {
    return this.db.sessions.toArray();
  }

  async logEvent(input: NewEventInput): Promise<Event> {
    const event: Event = withBaseFieldsCreated({
      ...input,
      id: crypto.randomUUID(),
      at: nowIso(),
    });
    await this.db.events.add(event);
    this.onWrite();
    return event;
  }

  async listEvents(filter: EventFilter = {}): Promise<Event[]> {
    let events = await this.db.events.toArray();
    if (filter.participantId) {
      events = events.filter((e) => e.participantId === filter.participantId);
    }
    if (filter.sessionId) {
      events = events.filter((e) => e.sessionId === filter.sessionId);
    }
    if (!filter.includeDemo) {
      events = await this.excludeDemoParticipants(events, (e) => e.participantId);
    }
    return events;
  }

  async saveCardResult(input: NewCardResultInput): Promise<CardResult> {
    const result: CardResult = withBaseFieldsCreated({
      ...input,
      id: crypto.randomUUID(),
      completedAt: nowIso(),
    });
    await this.db.cardResults.add(result);
    this.onWrite();
    return result;
  }

  async listCardResults(filter: CardResultFilter = {}): Promise<CardResult[]> {
    let results = await this.db.cardResults.toArray();
    if (filter.participantId) {
      results = results.filter((r) => r.participantId === filter.participantId);
    }
    if (!filter.includeDemo) {
      results = await this.excludeDemoParticipants(results, (r) => r.participantId);
    }
    return results;
  }

  async saveQrTrial(input: NewQrTrialInput): Promise<QrTrial> {
    const trial: QrTrial = withBaseFieldsCreated({
      ...input,
      id: crypto.randomUUID(),
      at: nowIso(),
    });
    await this.db.qrTrials.add(trial);
    return trial;
  }

  async listQrTrials(): Promise<QrTrial[]> {
    return this.db.qrTrials.toArray();
  }

  async clearQrTrials(): Promise<void> {
    await this.db.qrTrials.clear();
  }

  async saveLensChallengeResult(
    input: NewLensChallengeResultInput,
  ): Promise<LensChallengeResult> {
    const result: LensChallengeResult = withBaseFieldsCreated({
      ...input,
      id: crypto.randomUUID(),
      completedAt: nowIso(),
    });
    await this.db.lensChallengeResults.add(result);
    this.onWrite();
    return result;
  }

  async listLensChallengeResults(
    filter: CardResultFilter = {},
  ): Promise<LensChallengeResult[]> {
    let results = await this.db.lensChallengeResults.toArray();
    if (filter.participantId) {
      results = results.filter((r) => r.participantId === filter.participantId);
    }
    if (!filter.includeDemo) {
      results = await this.excludeDemoParticipants(results, (r) => r.participantId);
    }
    return results;
  }

  async saveTestResponse(input: NewTestResponseInput): Promise<TestResponse> {
    const response: TestResponse = withBaseFieldsCreated({
      ...input,
      id: crypto.randomUUID(),
      completedAt: nowIso(),
    });
    await this.db.testResponses.add(response);
    this.onWrite();
    return response;
  }

  async listTestResponses(participantId: string): Promise<TestResponse[]> {
    return this.db.testResponses
      .where("participantId")
      .equals(participantId)
      .toArray();
  }

  async saveFormResponse(input: NewFormResponseInput): Promise<FormResponse> {
    const response: FormResponse = withBaseFieldsCreated({
      ...input,
      id: crypto.randomUUID(),
      completedAt: nowIso(),
    });
    await this.db.formResponses.add(response);
    this.onWrite();
    return response;
  }

  async listFormResponses(participantId: string): Promise<FormResponse[]> {
    return this.db.formResponses
      .where("participantId")
      .equals(participantId)
      .toArray();
  }

  async exportParticipantsCsv(includeDemo: boolean): Promise<string> {
    const participants = await this.filterDemo(
      await this.db.participants.toArray(),
      includeDemo,
    );
    return toCsv(
      [
        "id",
        "condition",
        "setOrder",
        "status",
        "isDemo",
        "createdAt",
        "updatedAt",
      ],
      participants.map((p) => [
        p.id,
        p.condition,
        p.setOrder,
        p.status,
        p.isDemo,
        p.createdAt,
        p.updatedAt,
      ]),
    );
  }

  async exportCardResultsCsv(includeDemo: boolean): Promise<string> {
    const results = await this.filterDemo(
      await this.db.cardResults.toArray(),
      includeDemo,
      (r) => r.participantId,
    );
    return cardResultsCsv(results);
  }

  async exportEventsCsv(includeDemo: boolean): Promise<string> {
    const events = await this.filterDemo(
      await this.db.events.toArray(),
      includeDemo,
      (e) => e.participantId,
    );
    return eventsCsv(events);
  }

  async exportContactsCsv(): Promise<string> {
    const contacts = await this.db.contacts.toArray();
    return toCsv(
      ["participantId", "fullName", "createdAt"],
      contacts.map((c) => [c.participantId, c.fullName, c.createdAt]),
    );
  }

  async exportQrTrialsCsv(): Promise<string> {
    const trials = await this.db.qrTrials.toArray();
    return toCsv(
      ["expected", "decoded", "correct", "ms", "lighting", "userAgent", "at"],
      trials.map((t) => [
        t.expected,
        t.decoded,
        t.correct,
        t.ms,
        t.lighting,
        t.userAgent,
        t.at,
      ]),
    );
  }

  async exportLensResultsCsv(includeDemo: boolean): Promise<string> {
    const results = await this.filterDemo(
      await this.db.lensChallengeResults.toArray(),
      includeDemo,
      (r) => r.participantId,
    );
    return lensResultsCsv(results);
  }

  async exportJsonBackup(): Promise<JsonBackup> {
    const [
      participants,
      contacts,
      sessions,
      cardResults,
      events,
      qrTrials,
      lensChallengeResults,
      testResponses,
      formResponses,
    ] = await Promise.all([
      this.db.participants.toArray(),
      this.db.contacts.toArray(),
      this.db.sessions.toArray(),
      this.db.cardResults.toArray(),
      this.db.events.toArray(),
      this.db.qrTrials.toArray(),
      this.db.lensChallengeResults.toArray(),
      this.db.testResponses.toArray(),
      this.db.formResponses.toArray(),
    ]);
    return {
      exportedAt: nowIso(),
      schemaVersion: 1,
      participants,
      contacts,
      sessions,
      cardResults,
      events,
      qrTrials,
      lensChallengeResults,
      testResponses,
      formResponses,
    };
  }

  async importJsonBackup(backup: JsonBackup): Promise<ImportResult> {
    let imported = 0;
    let skipped = 0;

    const mergeTable = async <T extends object>(
      table: { get(key: unknown): Promise<T | undefined>; add(record: T): Promise<unknown> },
      records: T[],
      keyOf: (record: T) => unknown,
    ) => {
      for (const record of records) {
        const existing = await table.get(keyOf(record));
        if (existing) {
          skipped += 1;
        } else {
          await table.add(record);
          imported += 1;
        }
      }
    };

    await this.db.transaction(
      "rw",
      ALL_TABLES,
      async () => {
        await mergeTable<Participant>(this.db.participants, backup.participants, (p) => p.id);
        await mergeTable<Contact>(this.db.contacts, backup.contacts, (c) => c.participantId);
        await mergeTable<Session>(this.db.sessions, backup.sessions, (s) => s.id);
        await mergeTable<CardResult>(this.db.cardResults, backup.cardResults, (r) => r.id);
        await mergeTable<Event>(this.db.events, backup.events, (e) => e.id);
        await mergeTable<QrTrial>(this.db.qrTrials, backup.qrTrials, (t) => t.id);
        // Older backups (exported before this feature) have no lensChallengeResults.
        await mergeTable<LensChallengeResult>(
          this.db.lensChallengeResults,
          backup.lensChallengeResults ?? [],
          (r) => r.id,
        );
        await mergeTable<TestResponse>(
          this.db.testResponses,
          backup.testResponses ?? [],
          (r) => r.id,
        );
        await mergeTable<FormResponse>(
          this.db.formResponses,
          backup.formResponses ?? [],
          (r) => r.id,
        );
      },
    );
    this.onWrite();

    return { imported, skipped };
  }

  async resetAllData(): Promise<void> {
    await this.db.transaction(
      "rw",
      ALL_TABLES,
      async () => {
        await this.db.participants.clear();
        await this.db.contacts.clear();
        await this.db.sessions.clear();
        await this.db.cardResults.clear();
        await this.db.events.clear();
        await this.db.qrTrials.clear();
        await this.db.lensChallengeResults.clear();
        await this.db.testResponses.clear();
        await this.db.formResponses.clear();
      },
    );
    this.onWrite();
  }

  private async filterDemo<T>(
    records: T[],
    includeDemo: boolean,
    participantIdOf?: (record: T) => string,
  ): Promise<T[]> {
    if (includeDemo) return records;
    return this.excludeDemoParticipants(records, participantIdOf);
  }

  private async excludeDemoParticipants<T>(
    records: T[],
    participantIdOf?: (record: T) => string,
  ): Promise<T[]> {
    const getId = participantIdOf ?? ((record: T) => (record as { id: string }).id);
    const participants = await this.db.participants.toArray();
    const demoIds = new Set(
      participants.filter((p) => p.isDemo).map((p) => p.id),
    );
    return records.filter((record) => !demoIds.has(getId(record)));
  }
}
