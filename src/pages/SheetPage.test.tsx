import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDeviceId } from "../data/deviceId.ts";
import { createTestStore, renderWithProviders } from "../test/renderWithProviders.tsx";
import SheetPage from "./SheetPage.tsx";

async function seedParticipant(store: ReturnType<typeof createTestStore>) {
  await store.createParticipant({
    id: "P001",
    condition: "sheet",
    setOrder: "A->B",
    isDemo: true,
    deviceId: getDeviceId(),
    consent: {
      informed: true,
      risksData: true,
      voluntary: true,
      adult: true,
      at: new Date().toISOString(),
    },
  });
}

function renderSheetPage(store: ReturnType<typeof createTestStore>) {
  return renderWithProviders(
    <Routes>
      <Route path="/p/:pid/sheet" element={<SheetPage />} />
    </Routes>,
    { route: "/p/P001/sheet", store },
  );
}

async function waitForSheetStarted(store: ReturnType<typeof createTestStore>) {
  await waitFor(async () => {
    const events = await store.listEvents({
      participantId: "P001",
      includeDemo: true,
    });
    expect(events.some((e) => e.type === "sheet_started")).toBe(true);
  });
}

describe("SheetPage", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("logs sheet_started, counts down, and marks a manual finish as finishedEarly", async () => {
    const store = createTestStore();
    await seedParticipant(store);
    renderSheetPage(store);

    await waitForSheetStarted(store);
    expect(screen.getByText("10:00")).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText("9:57")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Yes, submit", hidden: true }),
    );

    expect(
      await screen.findByText("Please hand the phone back to the facilitator."),
    ).toBeInTheDocument();

    const events = await store.listEvents({
      participantId: "P001",
      includeDemo: true,
    });
    const ended = events.find((e) => e.type === "sheet_ended");
    expect(ended?.payload).toMatchObject({ finishedEarly: true });

    const participant = await store.getParticipant("P001");
    expect(participant?.status).toBe("completed");
  });

  it("keeps counting from the first start after leaving and coming back", async () => {
    const store = createTestStore();
    await seedParticipant(store);
    const first = renderSheetPage(store);
    await waitForSheetStarted(store);
    first.unmount();

    await act(async () => {
      vi.advanceTimersByTime(4 * 60 * 1000);
    });
    renderSheetPage(store);
    expect(await screen.findByText(/^(6:00|5:5\d)$/)).toBeInTheDocument();
    expect(await store.listSessionsByParticipant("P001")).toHaveLength(1);
  });

  it("finishes automatically with finishedEarly: false once the 10 minutes run out", async () => {
    const store = createTestStore();
    await seedParticipant(store);
    renderSheetPage(store);

    await waitForSheetStarted(store);

    await act(async () => {
      vi.advanceTimersByTime(10 * 60 * 1000);
    });

    expect(
      await screen.findByText("Please hand the phone back to the facilitator."),
    ).toBeInTheDocument();

    const events = await store.listEvents({
      participantId: "P001",
      includeDemo: true,
    });
    const ended = events.find((e) => e.type === "sheet_ended");
    expect(ended?.payload).toMatchObject({ finishedEarly: false });
  });
});
