import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestStore, renderWithProviders } from "../test/renderWithProviders.tsx";
import LensChallengePage from "./LensChallengePage.tsx";
import ScanScenarioPage from "./ScanScenarioPage.tsx";

const SCENARIOS = ["S01", "S02", "S03", "S04", "S05", "S06", "S07", "S08"];
const LENSES = ["L1", "L2", "L3", "L4"];

async function seed(scenarioIds: string[], lensIds: string[], isDemo = false) {
  const store = createTestStore();
  await store.createParticipant({
    id: "P001",
    condition: "cards",
    setOrder: "A->B",
    isDemo,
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

function renderAt(route: string, store: ReturnType<typeof createTestStore>) {
  renderWithProviders(
    <Routes>
      <Route path="/p/:pid/scan" element={<ScanScenarioPage />} />
      <Route path="/p/:pid/lens/:lensId" element={<LensChallengePage />} />
      <Route path="/p/:pid/summary" element={<p>Summary screen</p>} />
      <Route path="/" element={<p>Home screen</p>} />
    </Routes>,
    { route, store },
  );
}

async function outcome(store: ReturnType<typeof createTestStore>) {
  const [session] = await store.listSessionsByParticipant("P001");
  const participant = await store.getParticipant("P001");
  return { endedEarly: session.endedEarly, status: participant?.status };
}

describe("finishing the cards", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("can be finished when a lens card is the last card", async () => {
    const store = await seed(SCENARIOS, LENSES.slice(0, 3));
    renderAt("/p/P001/lens/L4", store);

    await screen.findByRole("button", { name: "Check" });
    await waitFor(async () =>
      expect(
        (await store.listEvents({ participantId: "P001" })).some(
          (e) => e.type === "lens_challenge_started",
        ),
      ).toBe(true),
    );
    fireEvent.click(
      screen.getAllByRole("button").find((b) => b.hasAttribute("aria-pressed"))!,
    );
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    fireEvent.click(await screen.findByRole("button", { name: "Complete lens" }));
    fireEvent.click(await screen.findByRole("button", { name: "Finish session" }));

    expect(await screen.findByText("Summary screen")).toBeInTheDocument();
    expect(await outcome(store)).toEqual({ endedEarly: false, status: "completed" });
  });

  it("offers Finish on the scan screen once everything is done", async () => {
    const store = await seed(SCENARIOS, LENSES);
    renderAt("/p/P001/scan", store);

    fireEvent.click(await screen.findByRole("button", { name: "Finish session" }));
    expect(await screen.findByText("Summary screen")).toBeInTheDocument();
    expect(await outcome(store)).toEqual({ endedEarly: false, status: "completed" });
  });

  it("counts the top-bar button as finished too, not as ended early", async () => {
    const store = await seed(SCENARIOS, LENSES);
    renderAt("/p/P001/scan", store);

    fireEvent.click(await screen.findByRole("button", { name: "Finish" }));
    expect(await screen.findByText("Summary screen")).toBeInTheDocument();
    expect(await outcome(store)).toEqual({ endedEarly: false, status: "completed" });
  });

  it("does not count a repeated card twice", async () => {
    const store = await seed([...SCENARIOS.slice(1), "S02"], LENSES);
    renderAt("/p/P001/scan", store);

    expect(await screen.findByLabelText("Scenarios completed: 7 of 8")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Finish/ })).toBeNull();
  });

  it("still records a real early stop as ended early", async () => {
    const store = await seed(SCENARIOS.slice(0, 2), []);
    renderAt("/p/P001/scan", store);

    await screen.findByLabelText("Scenarios completed: 2 of 8");
    const [open] = screen.getAllByRole("button", { name: "End session" });
    fireEvent.click(open);
    fireEvent.click(
      screen.getAllByRole("button", { name: "End session", hidden: true }).at(-1)!,
    );
    expect(await screen.findByText("Home screen")).toBeInTheDocument();
    expect(await outcome(store)).toEqual({ endedEarly: true, status: "ended_early" });
  });

  it("leaves the study open for the second test when tests run in the app", async () => {
    vi.stubEnv("VITE_IN_APP_TESTS", "1");
    const store = await seed(SCENARIOS, LENSES);
    renderAt("/p/P001/scan", store);

    fireEvent.click(await screen.findByRole("button", { name: "Finish the cards" }));
    expect(await screen.findByText("Summary screen")).toBeInTheDocument();
    const { endedEarly, status } = await outcome(store);
    expect(endedEarly).toBe(false);
    expect(status).not.toBe("completed");
    expect(status).not.toBe("ended_early");
  });

  it("finishes a demo participant without the tests", async () => {
    vi.stubEnv("VITE_IN_APP_TESTS", "1");
    const store = await seed(SCENARIOS, LENSES, true);
    renderAt("/p/P001/scan", store);

    fireEvent.click(await screen.findByRole("button", { name: "Finish session" }));
    expect(await screen.findByText("Summary screen")).toBeInTheDocument();
    expect((await store.getParticipant("P001"))?.status).toBe("completed");
  });
});
