import { describe, expect, it } from "vitest";
import type { Participant, Session } from "../data/types.ts";
import { resumeStatusLabel } from "./homeResume.ts";

function makeParticipant(overrides: Partial<Participant> = {}): Participant {
  return {
    id: "P001",
    condition: "cards",
    setOrder: "A->B",
    isDemo: false,
    deviceId: "device-1",
    status: "registered",
    consent: {
      informed: true,
      risksData: true,
      voluntary: true,
      adult: true,
      at: "2026-01-01T00:00:00.000Z",
    },
    schemaVersion: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    syncedAt: null,
    ...overrides,
  };
}

function makeSession(overrides: Partial<Session> = {}): Session {
  return {
    id: "sess-1",
    participantId: "P001",
    startedAt: "2026-01-01T10:00:00.000Z",
    endedAt: null,
    endedEarly: false,
    condition: "sheet",
    schemaVersion: 1,
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-01T10:00:00.000Z",
    syncedAt: null,
    ...overrides,
  };
}

describe("resumeStatusLabel", () => {
  it("shows scenario progress for the cards condition regardless of session state", () => {
    const p = makeParticipant({ condition: "cards" });
    expect(resumeStatusLabel(p, 3, undefined)).toBe("Scenarios: 3/8");
  });

  it("shows done once a sheet participant has completed", () => {
    const p = makeParticipant({ condition: "sheet", status: "completed" });
    expect(resumeStatusLabel(p, 0, undefined)).toBe("Information sheet: done");
  });

  it("shows the current step outside the learning activity", () => {
    const p = makeParticipant({ condition: "sheet" });
    expect(resumeStatusLabel(p, 0, undefined, 0, "pre")).toBe("First reading test");
    expect(resumeStatusLabel(p, 0, undefined, 0, "done")).toBe("Finished");
  });

  it("always shows card progress for a demo participant", () => {
    const p = makeParticipant({ isDemo: true });
    expect(resumeStatusLabel(p, 2, undefined, 0, "info")).toBe("Scenarios: 2/8");
  });

  it("shows minutes left for a sheet participant mid-reading", () => {
    const p = makeParticipant({ condition: "sheet", status: "in_progress" });
    const session = makeSession({ startedAt: "2026-01-01T10:00:00.000Z" });
    const now = new Date("2026-01-01T10:03:00.000Z").getTime();
    expect(resumeStatusLabel(p, 0, session, now)).toBe(
      "Information sheet: 7 min left",
    );
  });

  it("shows not started when a sheet participant has no open session yet", () => {
    const p = makeParticipant({ condition: "sheet", status: "registered" });
    expect(resumeStatusLabel(p, 0, undefined)).toBe(
      "Information sheet: not started",
    );
  });
});
