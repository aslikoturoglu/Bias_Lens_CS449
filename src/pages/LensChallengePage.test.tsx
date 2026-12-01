import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { getLensChallenge } from "../content/lensChallenges.ts";
import { getDeviceId } from "../data/deviceId.ts";
import { createTestStore, renderWithProviders } from "../test/renderWithProviders.tsx";
import LensChallengePage from "./LensChallengePage.tsx";

async function seedParticipant(store: ReturnType<typeof createTestStore>) {
  await store.createParticipant({
    id: "P001",
    condition: "cards",
    setOrder: "A->B",
    isDemo: true,
    deviceId: getDeviceId(),
    consent: {
      adult: true,
      informed: true,
      voluntary: true,
      aggregate: true,
      at: new Date().toISOString(),
    },
  });
}

// Waits for the "lens_challenge_started" event rather than just the
// session row: that event is only logged once the component's `session`
// state (not just the Dexie row) is populated, avoiding a race where
// Check/manual code clicks land before the component can act on them.
async function waitForSessionReady(store: ReturnType<typeof createTestStore>) {
  await waitFor(async () => {
    const events = await store.listEvents({
      participantId: "P001",
      includeDemo: true,
    });
    expect(events.some((e) => e.type === "lens_challenge_started")).toBe(
      true,
    );
  });
}

function renderLensChallenge(store: ReturnType<typeof createTestStore>) {
  return renderWithProviders(
    <Routes>
      <Route path="/p/:pid/lens/:lensId" element={<LensChallengePage />} />
    </Routes>,
    { route: "/p/P001/lens/L1", store },
  );
}

describe("LensChallengePage", () => {
  it("logs the shuffled option order shown, and scores the first choice as correct", async () => {
    const store = createTestStore();
    await seedParticipant(store);
    const challenge = getLensChallenge("L1");
    if (!challenge) throw new Error("missing L1 challenge fixture");

    renderLensChallenge(store);

    await waitFor(() => expect(screen.getByText(challenge.question)).toBeInTheDocument());
    await waitForSessionReady(store);

    const optionButtons = screen
      .getAllByRole("button")
      .filter((btn) => challenge.options.some((o) => btn.textContent?.includes(o.text)));
    expect(optionButtons).toHaveLength(4);

    const displayedOrder = optionButtons.map((btn) => {
      const match = challenge.options.find((o) => btn.textContent?.includes(o.text));
      return match!.id;
    });

    const correctButton = optionButtons.find((btn) =>
      btn.textContent?.includes(
        challenge.options.find((o) => o.id === challenge.correctOptionId)!.text,
      ),
    )!;
    fireEvent.click(correctButton);
    fireEvent.click(screen.getByRole("button", { name: "Check" }));

    await waitFor(() => expect(screen.getByText(/^Yes —/)).toBeInTheDocument());

    const results = await store.listLensChallengeResults({
      participantId: "P001",
      includeDemo: true,
    });
    expect(results).toHaveLength(1);
    expect(results[0].optionOrder).toEqual(displayedOrder);
    expect(results[0].chosenOptionId).toBe(challenge.correctOptionId);
    expect(results[0].correct).toBe(true);
    expect(results[0].isRepeat).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Complete lens" }));
    expect(
      await screen.findByText(
        "Put the lens card back on the table — you will use it again for the scenario cards.",
      ),
    ).toBeInTheDocument();
  });

  it("scores an incorrect first choice as incorrect, without red/wrong wording, and still reveals all options", async () => {
    const store = createTestStore();
    await seedParticipant(store);
    const challenge = getLensChallenge("L1");
    if (!challenge) throw new Error("missing L1 challenge fixture");
    const wrongOption = challenge.options.find(
      (o) => o.id !== challenge.correctOptionId,
    )!;
    const correctOption = challenge.options.find(
      (o) => o.id === challenge.correctOptionId,
    )!;

    renderLensChallenge(store);
    await waitFor(() => expect(screen.getByText(challenge.question)).toBeInTheDocument());
    await waitForSessionReady(store);

    fireEvent.click(screen.getByText(wrongOption.text));
    fireEvent.click(screen.getByRole("button", { name: "Check" }));

    const resultPanel = await screen.findByText(/Another way to see it:/);
    expect(resultPanel.textContent).toContain(correctOption.explanation);
    expect(screen.queryByText(/[Ww]rong/)).not.toBeInTheDocument();
    expect(screen.getByText(wrongOption.explanation)).toBeInTheDocument();

    const results = await store.listLensChallengeResults({
      participantId: "P001",
      includeDemo: true,
    });
    expect(results[0].correct).toBe(false);
    expect(results[0].chosenOptionId).toBe(wrongOption.id);

    for (const opt of challenge.options) {
      expect(screen.getByText(opt.text)).toBeInTheDocument();
    }
  });

  it("only scores the first choice: the Check button is disabled until an option is picked", async () => {
    const store = createTestStore();
    await seedParticipant(store);
    const challenge = getLensChallenge("L1");
    if (!challenge) throw new Error("missing L1 challenge fixture");

    renderLensChallenge(store);
    await waitFor(() => expect(screen.getByText(challenge.question)).toBeInTheDocument());

    const checkButton = screen.getByRole("button", { name: "Check" });
    expect(checkButton).toBeDisabled();

    fireEvent.click(screen.getByText(challenge.options[0].text));
    expect(checkButton).not.toBeDisabled();
  });
});
