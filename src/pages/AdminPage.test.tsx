import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestStore, renderWithProviders } from "../test/renderWithProviders.tsx";
import AdminPage from "./AdminPage.tsx";
import SummaryPage from "./SummaryPage.tsx";

const consent = {
  informed: true,
  risksData: true,
  voluntary: true,
  adult: true,
  at: new Date().toISOString(),
};

async function seed() {
  const store = createTestStore();
  await store.createParticipant({
    id: "P001", condition: "cards", setOrder: "A->B", isDemo: false,
    deviceId: "d", status: "ended_early", consent,
  });
  await store.createParticipant({
    id: "P002", condition: "sheet", setOrder: "B->A", isDemo: false,
    deviceId: "d", consent,
  });
  await store.upsertContact({ participantId: "P001", fullName: "Jane Doe" });
  return store;
}

async function openAdmin() {
  renderWithProviders(<AdminPage />, { store: await seed() });
  return screen.findByRole("table");
}

beforeEach(() => sessionStorage.setItem("bl_admin_unlocked", "1"));

describe("facilitator area", () => {
  it("shows one row per participant with the agreed columns", async () => {
    const table = await openAdmin();
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "ID", "Name", "Condition", "Set order", "Status", "Scenarios", "Accuracy",
      "Lens challenges", "Actions",
    ]);
    const [, first, second] = within(table).getAllByRole("row");
    expect(first).toHaveTextContent("Jane Doe");
    expect(first).toHaveTextContent("Completed");
    expect(second).toHaveTextContent("In progress");
    expect(screen.queryByText(/ended early/i)).toBeNull();
  });

  it("has a single export button and no sound, code or vibration settings", async () => {
    await openAdmin();
    expect(screen.getAllByRole("button", { name: /export|csv|json/i })).toHaveLength(1);
    expect(screen.queryByText(/sound|vibration|registration code/i)).toBeNull();
  });

  it("can hide the names", async () => {
    await openAdmin();
    fireEvent.click(screen.getByLabelText("Show names"));
    expect(screen.queryByText("Jane Doe")).toBeNull();
    expect(screen.queryByRole("columnheader", { name: "Name" })).toBeNull();
  });
});

describe("summary screen", () => {
  it("leads back to home once everything is finished", async () => {
    renderWithProviders(
      <Routes>
        <Route path="/p/:pid/summary" element={<SummaryPage />} />
        <Route path="/" element={<p>Home screen</p>} />
      </Routes>,
      { store: await seed(), route: "/p/P001/summary" },
    );
    fireEvent.click(await screen.findByRole("link", { name: "Back to home" }));
    await waitFor(() => expect(screen.getByText("Home screen")).toBeInTheDocument());
  });
});
