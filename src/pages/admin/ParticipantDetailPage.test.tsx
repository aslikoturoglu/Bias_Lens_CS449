import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { createTestStore, renderWithProviders } from "../../test/renderWithProviders.tsx";
import ParticipantDetailPage from "./ParticipantDetailPage.tsx";

async function seed(scenarioIds: string[], lensIds: string[]) {
  const store = createTestStore();
  await store.createParticipant({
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
      at: new Date().toISOString(),
    },
  });
  const session = await store.createSession({
    participantId: "P001",
    condition: "cards",
  });
  for (const scenarioId of scenarioIds) {
    await store.saveCardResult({
      participantId: "P001",
      sessionId: session.id,
      scenarioId,
      lensChosen: "L1",
      lensCorrect: true,
      scenarioInputMethod: "qr",
      lensInputMethod: "qr",
      markedSentences: [],
      intendedSentences: [],
      hits: 0,
      falseAlarms: 0,
      misses: 0,
      revisionText: "",
      strategyText: null,
      strategyQuality: null,
      stepTimesMs: {},
      totalMs: 1000,
    });
  }
  for (const lensId of lensIds) {
    await store.saveLensChallengeResult({
      participantId: "P001",
      sessionId: session.id,
      lensId,
      optionOrder: [],
      chosenOptionId: "a",
      chosenCategory: lensId,
      correct: true,
      timeToAnswerMs: 1000,
      inputMethod: "qr",
      isRepeat: false,
    });
  }
  return store;
}

describe("participant details", () => {
  afterEach(() => sessionStorage.clear());

  it("shows the answers without times, scan method or technical ids", async () => {
    sessionStorage.setItem("bl_admin_unlocked", "1");
    const store = await seed(["S01"], ["L1"]);
    const [session] = await store.listSessionsByParticipant("P001");
    renderWithProviders(
      <Routes>
        <Route path="/admin/participant/:pid" element={<ParticipantDetailPage />} />
      </Routes>,
      { route: "/admin/participant/P001", store },
    );

    expect(await screen.findByText(/S01 — A day at the hospital/)).toBeInTheDocument();
    expect(screen.getByText(/L1 — Stereotype/)).toBeInTheDocument();
    expect(screen.getByText(/^Answer chosen: ".+"/)).toBeInTheDocument();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/\b(qr|manual)\b|Scenario input|time|Started|Ended|\d:\d\d/i);
    expect(text).not.toContain(session.id);
  });
});
