import type { DataStore } from "../data/DataStore.ts";
import type {
  FormResponse,
  Session,
  SetOrder,
  TestPoint,
  TestResponse,
  TestSetId,
} from "../data/types.ts";

export const ITEMS_PER_TEST = 8;

/** The session in order. Day 7 is separate: it has its own link. */
export const STUDY_STAGES = ["info", "pre", "learn", "post", "sus", "tlx"] as const;
/** "untested": did the activity before the tests were in the app. A first test
 * taken now would come after the learning, so it must not be started. */
export type StudyStage = (typeof STUDY_STAGES)[number] | "done" | "untested";

export const STAGE_NAMES: Record<StudyStage, string> = {
  info: "About you",
  pre: "First reading test",
  learn: "Learning activity",
  post: "Second reading test",
  sus: "Your opinion",
  tlx: "Effort",
  done: "Finished",
  untested: "Activity only, no tests",
};

export interface StudyRecords {
  forms: Pick<FormResponse, "form">[];
  tests: Pick<TestResponse, "testPoint" | "itemId">[];
  sessions: Pick<Session, "endedAt" | "endedEarly">[];
}

export function setForTestPoint(order: SetOrder, point: TestPoint): TestSetId {
  if (point === "day7") return "C";
  return (order === "A->B") === (point === "pre") ? "A" : "B";
}

/** First step that has no saved result yet, so a reload never loses its place. */
export function currentStage({ forms, tests, sessions }: StudyRecords): StudyStage {
  const formDone = (form: FormResponse["form"]) => forms.some((f) => f.form === form);
  const testDone = (point: TestPoint) =>
    new Set(tests.filter((t) => t.testPoint === point).map((t) => t.itemId)).size >=
    ITEMS_PER_TEST;

  // The activity opens only after the first test, so this order is impossible
  // for anyone who started with the tests in the app.
  if (sessions.length > 0 && !testDone("pre")) return "untested";
  if (!formDone("info")) return "info";
  if (!testDone("pre")) return "pre";
  if (!sessions.some((s) => s.endedAt !== null && !s.endedEarly)) return "learn";
  if (!testDone("post")) return "post";
  if (!formDone("sus")) return "sus";
  if (!formDone("tlx")) return "tlx";
  return "done";
}

export async function loadStudyStage(
  store: DataStore,
  participantId: string,
): Promise<StudyStage> {
  const [forms, tests, sessions] = await Promise.all([
    store.listFormResponses(participantId),
    store.listTestResponses(participantId),
    store.listSessionsByParticipant(participantId),
  ]);
  return currentStage({ forms, tests, sessions });
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const FOLLOW_UP_DAYS = 7;
/** The form opens a day early so a morning participant can answer at night. */
const OPENS_AFTER_DAYS = 6;

export function followUpDate(postTestAt: string): Date {
  return new Date(new Date(postTestAt).getTime() + FOLLOW_UP_DAYS * DAY_MS);
}

export function followUpIsOpen(postTestAt: string, now = Date.now()): boolean {
  return now - new Date(postTestAt).getTime() >= OPENS_AFTER_DAYS * DAY_MS;
}

export function day7Link(token: string): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}#/day7/${token}`;
}
