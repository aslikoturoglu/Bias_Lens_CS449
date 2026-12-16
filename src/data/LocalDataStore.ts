import Dexie, { type EntityTable } from "dexie";
import type { CardResultFilter, DataStore, EventFilter } from "./DataStore.ts";
import { toCsv } from "./csv.ts";
import type {
  CardResult,
  Contact,
  Event,
  ImportResult,
  JsonBackup,
  LensChallengeResult,
  NewCardResultInput,
  NewContactInput,
  NewEventInput,
  NewLensChallengeResultInput,
  NewParticipantInput,
  NewQrTrialInput,
  NewSessionInput,
  Participant,
  QrTrial,
  Session,
} from "./types.ts";

const V1_STORES = {
  participants: "id, condition, isDemo, status",
  contacts: "participantId",
  sessions: "id, participantId",
  cardResults: "id, participantId, sessionId, scenarioId",
  events: "id, participantId, sessionId, type",
  qrTrials: "id",
};

class BiasLensDB extends Dexie {
  participants!: EntityTable<Participant, "id">;
  contacts!: EntityTable<Contact, "participantId">;
  sessions!: EntityTable<Session, "id">;
  cardResults!: EntityTable<CardResult, "id">;
  events!: EntityTable<Event, "id">;
  qrTrials!: EntityTable<QrTrial, "id">;
  lensChallengeResults!: EntityTable<LensChallengeResult, "id">;

  constructor(name: string) {
    super(name);
    // v1 is kept as-is so Dexie can upgrade existing databases in place —
    // v2 only adds a new store, so every v1 table's data is preserved.
    this.version(1).stores(V1_STORES);
    this.version(2).stores({
      ...V1_STORES,
      lensChallengeResults: "id, participantId, sessionId, lensId",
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
  private db: BiasLensDB;

  constructor(dbName = "bias-lens") {
    this.db = new BiasLensDB(dbName);
  }

  async createParticipant(input: NewParticipantInput): Promise<Participant> {
    const participant: Participant = withBaseFieldsCreated({
      ...input,
      status: input.status ?? "registered",
    });
    await this.db.participants.add(participant);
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
    });
  }

  async deleteParticipant(id: string): Promise<void> {
    await this.db.transaction(
      "rw",
      [
        "participants",
        "contacts",
        "sessions",
        "cardResults",
        "events",
        "lensChallengeResults",
      ],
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
      },
    );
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
    return session;
  }

  async endSession(id: string, endedEarly: boolean): Promise<void> {
    await this.db.sessions.update(id, {
      endedAt: nowIso(),
      endedEarly,
      updatedAt: nowIso(),
    });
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
    return toCsv(
      [
        "participantId",
        "sessionId",
        "scenarioId",
        "lensChosen",
        "lensCorrect",
        "scenarioInputMethod",
        "lensInputMethod",
        "markedSentences",
        "intendedSentences",
        "hits",
        "falseAlarms",
        "misses",
        "revisionText",
        "strategyText",
        "strategyQuality",
        "totalMs",
        "completedAt",
      ],
      results.map((r) => [
        r.participantId,
        r.sessionId,
        r.scenarioId,
        r.lensChosen,
        r.lensCorrect,
        r.scenarioInputMethod,
        r.lensInputMethod,
        r.markedSentences.join(";"),
        r.intendedSentences.join(";"),
        r.hits,
        r.falseAlarms,
        r.misses,
        r.revisionText,
        r.strategyText,
        r.strategyQuality,
        r.totalMs,
        r.completedAt,
      ]),
    );
  }

  async exportEventsCsv(includeDemo: boolean): Promise<string> {
    const events = await this.filterDemo(
      await this.db.events.toArray(),
      includeDemo,
      (e) => e.participantId,
    );
    return toCsv(
      [
        "participantId",
        "sessionId",
        "scenarioId",
        "type",
        "inputMethod",
        "payload",
        "at",
        "msSinceSessionStart",
      ],
      events.map((e) => [
        e.participantId,
        e.sessionId,
        e.scenarioId,
        e.type,
        e.inputMethod,
        JSON.stringify(e.payload),
        e.at,
        e.msSinceSessionStart,
      ]),
    );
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
    return toCsv(
      [
        "participantId",
        "sessionId",
        "lensId",
        "optionOrder",
        "chosenOptionId",
        "chosenCategory",
        "correct",
        "timeToAnswerMs",
        "inputMethod",
        "isRepeat",
        "completedAt",
      ],
      results.map((r) => [
        r.participantId,
        r.sessionId,
        r.lensId,
        r.optionOrder.join(";"),
        r.chosenOptionId,
        r.chosenCategory,
        r.correct,
        r.timeToAnswerMs,
        r.inputMethod,
        r.isRepeat,
        r.completedAt,
      ]),
    );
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
    ] = await Promise.all([
      this.db.participants.toArray(),
      this.db.contacts.toArray(),
      this.db.sessions.toArray(),
      this.db.cardResults.toArray(),
      this.db.events.toArray(),
      this.db.qrTrials.toArray(),
      this.db.lensChallengeResults.toArray(),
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
      [
        "participants",
        "contacts",
        "sessions",
        "cardResults",
        "events",
        "qrTrials",
        "lensChallengeResults",
      ],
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
      },
    );

    return { imported, skipped };
  }

  async resetAllData(): Promise<void> {
    await this.db.transaction(
      "rw",
      [
        "participants",
        "contacts",
        "sessions",
        "cardResults",
        "events",
        "qrTrials",
        "lensChallengeResults",
      ],
      async () => {
        await this.db.participants.clear();
        await this.db.contacts.clear();
        await this.db.sessions.clear();
        await this.db.cardResults.clear();
        await this.db.events.clear();
        await this.db.qrTrials.clear();
        await this.db.lensChallengeResults.clear();
      },
    );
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
