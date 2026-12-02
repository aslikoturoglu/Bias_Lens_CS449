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
export type InputMethod = "qr" | "manual";
export type Lighting = "normal" | "dim";

export interface ConsentState {
  adult: boolean;
  informed: boolean;
  voluntary: boolean;
  aggregate: boolean;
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
}

export interface ImportResult {
  imported: number;
  skipped: number;
}
