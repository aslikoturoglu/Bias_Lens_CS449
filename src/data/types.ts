export type SchemaVersion = 1;

export interface BaseRecord {
  schemaVersion: SchemaVersion;
  createdAt: string;
  updatedAt: string;
  syncedAt: string | null;
}

export type Condition = "cards" | "sheet";
export type SetOrder = "A->B" | "B->A";
export type ParticipantStatus =
  | "registered"
  | "in_progress"
  | "completed"
  | "ended_early";
/** "screen" = picked from the on-screen card list (remote participants). */
export type InputMethod = "qr" | "manual" | "screen";
export type StudyMode = "in_person" | "remote";
export type Lighting = "normal" | "dim";

export interface ConsentState {
  informed: boolean;
  risksData: boolean;
  voluntary: boolean;
  adult: boolean;
  at: string;
}

export interface Participant extends BaseRecord {
  id: string;
  condition: Condition;
  setOrder: SetOrder;
  isDemo: boolean;
  consent: ConsentState;
  status: ParticipantStatus;
  deviceId: string;
  /** Missing on records created before remote participation existed. */
  mode?: StudyMode;
  /** Secret that links this participant to the online database and the
   * day-7 form. Missing on offline demo participants. */
  token?: string;
}

export type NewParticipantInput = Omit<
  Participant,
  keyof BaseRecord | "status"
> & { status?: ParticipantStatus };

export interface Contact extends BaseRecord {
  participantId: string;
  fullName: string;
}

export type NewContactInput = Omit<Contact, keyof BaseRecord>;

export interface Session extends BaseRecord {
  id: string;
  participantId: string;
  startedAt: string;
  endedAt: string | null;
  endedEarly: boolean;
  condition: Condition;
}

export type NewSessionInput = Omit<
  Session,
  keyof BaseRecord | "id" | "endedAt" | "endedEarly" | "startedAt"
> & { startedAt?: string };

export interface CardResult extends BaseRecord {
  id: string;
  participantId: string;
  sessionId: string;
  scenarioId: string;
  lensChosen: string;
  lensCorrect: boolean;
  scenarioInputMethod: InputMethod;
  lensInputMethod: InputMethod;
  markedSentences: number[];
  intendedSentences: number[];
  hits: number;
  falseAlarms: number;
  misses: number;
  revisionText: string;
  strategyText: string | null;
  strategyQuality: string | null;
  stepTimesMs: Record<string, number>;
  totalMs: number;
  completedAt: string;
}

export type NewCardResultInput = Omit<
  CardResult,
  keyof BaseRecord | "id" | "completedAt"
>;

export interface LensChallengeResult extends BaseRecord {
  id: string;
  participantId: string;
  sessionId: string;
  lensId: string;
  optionOrder: string[];
  chosenOptionId: string;
  chosenCategory: string;
  correct: boolean;
  timeToAnswerMs: number;
  inputMethod: InputMethod;
  completedAt: string;
  isRepeat: boolean;
}

export type NewLensChallengeResultInput = Omit<
  LensChallengeResult,
  keyof BaseRecord | "id" | "completedAt"
>;

export type TestPoint = "pre" | "post" | "day7";
export type TestSetId = "A" | "B" | "C";

/** Raw answer to one test text. Never scored on the device: the answer key
 * is not part of the website. */
export interface TestResponse extends BaseRecord {
  id: string;
  participantId: string;
  testPoint: TestPoint;
  setId: TestSetId;
  itemId: string;
  position: number;
  /** null = the participant skipped this text. */
  hasProblem: boolean | null;
  lensId: string | null;
  markedSentences: number[];
  revisionText: string;
  timeMs: number;
  completedAt: string;
}

export type NewTestResponseInput = Omit<
  TestResponse,
  keyof BaseRecord | "id" | "completedAt"
>;

export type FormId = "info" | "sus" | "tlx";
export type FormAnswer = string | number | null;

export interface FormResponse extends BaseRecord {
  id: string;
  participantId: string;
  form: FormId;
  answers: Record<string, FormAnswer>;
  timeMs: number;
  completedAt: string;
}

export type NewFormResponseInput = Omit<
  FormResponse,
  keyof BaseRecord | "id" | "completedAt"
>;

export interface RegisterParticipantInput {
  /** Created by the caller so a retry after a lost reply is recognised. */
  token: string;
  mode: StudyMode;
  isDemo: boolean;
  consent: ConsentState;
  deviceId: string;
  /** Needed by the online database for in-person and demo participants. */
  facilitatorCode?: string;
  /** Offline (local) backend only; the online database assigns both. */
  id?: string;
  condition?: Condition;
}

export interface Day7Access {
  participant: Participant;
  /** When the post-test was finished; null if it never was. */
  postTestAt: string | null;
  answeredItemIds: string[];
}

export interface SyncStatus {
  /** local = no online database configured. */
  state: "local" | "saved" | "syncing" | "waiting";
  pending: number;
}

export type EventType =
  | "session_start"
  | "scenario_scanned"
  | "wrong_card_type"
  | "lens_selected"
  | "lens_changed"
  | "sentence_toggled"
  | "revision_requested"
  | "card_completed"
  | "camera_error"
  | "manual_entry_used"
  | "session_end"
  | "lens_challenge_started"
  | "lens_challenge_answered"
  | "lens_challenge_completed"
  | "sheet_started"
  | "sheet_ended";

export interface Event extends BaseRecord {
  id: string;
  participantId: string;
  sessionId: string;
  scenarioId: string | null;
  type: EventType;
  payload: Record<string, unknown>;
  inputMethod: InputMethod | null;
  at: string;
  msSinceSessionStart: number;
}

export type NewEventInput = Omit<Event, keyof BaseRecord | "id" | "at">;

export interface QrTrial extends BaseRecord {
  id: string;
  expected: string;
  decoded: string;
  correct: boolean;
  ms: number;
  lighting: Lighting;
  userAgent: string;
  at: string;
}

export type NewQrTrialInput = Omit<QrTrial, keyof BaseRecord | "id" | "at">;

export interface JsonBackup {
  exportedAt: string;
  schemaVersion: SchemaVersion;
  participants: Participant[];
  contacts: Contact[];
  sessions: Session[];
  cardResults: CardResult[];
  events: Event[];
  qrTrials: QrTrial[];
  lensChallengeResults: LensChallengeResult[];
  /** Missing in backups made before the tests moved into the app. */
  testResponses?: TestResponse[];
  formResponses?: FormResponse[];
}

export interface ImportResult {
  imported: number;
  skipped: number;
}
