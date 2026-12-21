import { describe, expect, it } from "vitest";
import type { CloudParticipantRow, CloudRecordRow } from "../data/teamApi.ts";
import type { Participant, Session } from "../data/types.ts";
import { mergeViews, teamDataToView, type ParticipantView } from "./teamView.ts";

const row: CloudParticipantRow = {
  id: "P007",
  token: "secret-token",
  mode: "in_person",
  is_demo: false,
  condition: "sheet",
  set_order: "B->A",
  consent: { informed: true, risksData: true, voluntary: true, adult: true, at: "" },
  status: "completed",
  created_at: "2026-12-21T13:00:00Z",
  status_at: "2026-12-21T13:20:00Z",
};

function session(id: string, participantId: string, updatedAt: string): Session {
  return {
    schemaVersion: 1,
    id,
    participantId,
    startedAt: "2026-12-21T13:01:00Z",
    endedAt: null,
    endedEarly: false,
    condition: "cards",
    createdAt: "2026-12-21T13:01:00Z",
    updatedAt,
    syncedAt: null,
  };
}

const record = (kind: CloudRecordRow["kind"], data: object): CloudRecordRow => ({
  id: crypto.randomUUID(),
  participant_id: "P007",
  kind,
  data,
});

const empty: ParticipantView = {
  participants: [],
  sessions: [],
  cardResults: [],
  lensResults: [],
};

describe("team view", () => {
  it("turns database rows into the records the facilitator list shows", () => {
    const view = teamDataToView({
      participants: [row],
      records: [
        record("session", session("s1", "P007", "2026-12-21T13:05:00Z")),
        record("event", { id: "e1", participantId: "P007" }),
      ],
      answerKey: [],
      contacts: [],
    });
    expect(view.participants).toEqual([
      expect.objectContaining({
        id: "P007",
        condition: "sheet",
        setOrder: "B->A",
        status: "completed",
        mode: "in_person",
        isDemo: false,
        updatedAt: "2026-12-21T13:20:00Z",
      }),
    ]);
    expect(view.participants[0]).not.toHaveProperty("token");
    expect(view.sessions.map((s) => [s.id, s.syncedAt])).toEqual([
      ["s1", "2026-12-21T13:05:00Z"],
    ]);
    expect(view.cardResults).toEqual([]);
  });

  it("adds what only this phone has and keeps the newer copy of a record", () => {
    const online = teamDataToView({
      participants: [row],
      records: [
        record("session", session("s1", "P007", "2026-12-21T13:05:00Z")),
        record("session", session("s2", "P007", "2026-12-21T13:30:00Z")),
      ],
      answerKey: [],
      contacts: [],
    });
    const localOnly: Participant = {
      ...online.participants[0],
      id: "P990",
      isDemo: true,
    };
    const merged = mergeViews(online, {
      ...empty,
      participants: [localOnly],
      sessions: [
        { ...session("s1", "P007", "2026-12-21T13:10:00Z"), endedEarly: true },
        { ...session("s2", "P007", "2026-12-21T13:00:00Z"), endedEarly: true },
      ],
    });
    expect(merged.participants.map((p) => p.id).sort()).toEqual(["P007", "P990"]);
    const byId = new Map(merged.sessions.map((s) => [s.id, s]));
    expect(byId.get("s1")?.endedEarly).toBe(true);
    expect(byId.get("s2")?.endedEarly).toBe(false);
  });
});
