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
  QrTrial,
  RegisterParticipantInput,
  Session,
  SyncStatus,
  TestResponse,
} from "./types.ts";

export interface CardResultFilter {
  participantId?: string;
  includeDemo?: boolean;
}

export interface EventFilter {
  participantId?: string;
  sessionId?: string;
  includeDemo?: boolean;
}

/**
 * Every read/write to persisted study data goes through this interface.
 * Components must use it via the React context/hook in context.tsx, never
 * talk to Dexie (or any future backend) directly — see CLAUDE.md.
 */
export interface DataStore {
  /** "remote" = the online database assigns IDs and receives a copy. */
  readonly backend: "local" | "remote";

  /** Assigns an ID, condition and set order, then stores the participant. */
  registerParticipant(input: RegisterParticipantInput): Promise<Participant>;
  /** Resolves a day-7 link, also on a phone that never saw the participant. */
  openDay7(token: string): Promise<Day7Access | null>;

  createParticipant(input: NewParticipantInput): Promise<Participant>;
  getParticipant(id: string): Promise<Participant | undefined>;
  listParticipants(): Promise<Participant[]>;
  updateParticipant(
    id: string,
    patch: Partial<Omit<Participant, "id">>,
  ): Promise<void>;
  deleteParticipant(id: string): Promise<void>;

  upsertContact(input: NewContactInput): Promise<Contact>;
  getContact(participantId: string): Promise<Contact | undefined>;
  listContacts(): Promise<Contact[]>;

  createSession(input: NewSessionInput): Promise<Session>;
  endSession(id: string, endedEarly: boolean): Promise<void>;
  getSession(id: string): Promise<Session | undefined>;
  listSessionsByParticipant(participantId: string): Promise<Session[]>;
  listAllSessions(): Promise<Session[]>;

  logEvent(input: NewEventInput): Promise<Event>;
  listEvents(filter?: EventFilter): Promise<Event[]>;

  saveCardResult(input: NewCardResultInput): Promise<CardResult>;
  listCardResults(filter?: CardResultFilter): Promise<CardResult[]>;

  saveQrTrial(input: NewQrTrialInput): Promise<QrTrial>;
  listQrTrials(): Promise<QrTrial[]>;
  clearQrTrials(): Promise<void>;

  saveLensChallengeResult(
    input: NewLensChallengeResultInput,
  ): Promise<LensChallengeResult>;
  listLensChallengeResults(
    filter?: CardResultFilter,
  ): Promise<LensChallengeResult[]>;

  saveTestResponse(input: NewTestResponseInput): Promise<TestResponse>;
  listTestResponses(participantId: string): Promise<TestResponse[]>;
  saveFormResponse(input: NewFormResponseInput): Promise<FormResponse>;
  listFormResponses(participantId: string): Promise<FormResponse[]>;

  getSyncStatus(): SyncStatus;
  subscribeSyncStatus(listener: () => void): () => void;

  exportParticipantsCsv(includeDemo: boolean): Promise<string>;
  exportCardResultsCsv(includeDemo: boolean): Promise<string>;
  exportEventsCsv(includeDemo: boolean): Promise<string>;
  exportContactsCsv(): Promise<string>;
  exportQrTrialsCsv(): Promise<string>;
  exportLensResultsCsv(includeDemo: boolean): Promise<string>;
  exportJsonBackup(): Promise<JsonBackup>;
  importJsonBackup(backup: JsonBackup): Promise<ImportResult>;

  resetAllData(): Promise<void>;
}
