import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { renderWithProviders } from "../test/renderWithProviders.tsx";
import HomePage from "./HomePage.tsx";

describe("HomePage", () => {
  beforeEach(() => localStorage.clear());

  it("renders the app title", async () => {
    renderWithProviders(<HomePage />);
    expect(
      screen.getByRole("heading", { name: "Bias Lens" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByText("No one to continue on this device."),
      ).toBeInTheDocument(),
    );
  });

  it("lists a participant with a resume link and a scenario progress label", async () => {
    const { store } = renderWithProviders(<HomePage />);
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

    renderWithProviders(<HomePage />, { store });
    await waitFor(() => expect(screen.getByText("P001")).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /P001/ })).toHaveAttribute(
      "href",
      "/p/P001/scan",
    );
    expect(screen.getByText("Scenarios: 0/8")).toBeInTheDocument();
  });

  it("lists card participants only, and keeps a completed one listed", async () => {
    const { store } = renderWithProviders(<HomePage />);
    await store.createParticipant({
      id: "P002",
      condition: "sheet",
      setOrder: "A->B",
      isDemo: false,
      deviceId: "device-1",
      status: "completed",
      consent: {
        informed: true,
        risksData: true,
        voluntary: true,
        adult: true,
        at: new Date().toISOString(),
      },
    });

    await store.createParticipant({
      id: "P003",
      condition: "cards",
      setOrder: "A->B",
      isDemo: false,
      deviceId: "device-1",
      status: "completed",
      consent: {
        informed: true,
        risksData: true,
        voluntary: true,
        adult: true,
        at: new Date().toISOString(),
      },
    });

    renderWithProviders(<HomePage />, { store });
    expect(await screen.findByRole("link", { name: /P003/ })).toBeInTheDocument();
    expect(screen.queryByText("P002")).not.toBeInTheDocument();
    expect(screen.queryByText(/Information sheet/)).not.toBeInTheDocument();
  });

  it("hides a participant whose session was ended early", async () => {
    const { store } = renderWithProviders(<HomePage />);
    await store.createParticipant({
      id: "P003",
      condition: "cards",
      setOrder: "A->B",
      isDemo: false,
      deviceId: "device-1",
      status: "ended_early",
      consent: {
        informed: true,
        risksData: true,
        voluntary: true,
        adult: true,
        at: new Date().toISOString(),
      },
    });

    renderWithProviders(<HomePage />, { store });
    await waitFor(() =>
      expect(
        screen.getByText("No one to continue on this device."),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByText("P003")).not.toBeInTheDocument();
  });

  it("takes a participant off the list without deleting anything", async () => {
    const { store, unmount } = renderWithProviders(<HomePage />);
    unmount();
    for (const id of ["P001", "P002"]) {
      await store.createParticipant({
        id,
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
    }

    const first = renderWithProviders(<HomePage />, { store });
    const remove = await screen.findByRole("button", { name: "Remove P001 from this list" });
    fireEvent.click(remove);
    fireEvent.click(screen.getByRole("button", { name: "Cancel", hidden: true }));
    expect(screen.getByRole("link", { name: /P001/ })).toBeInTheDocument();

    fireEvent.click(remove);
    fireEvent.click(screen.getByRole("button", { name: "Remove", hidden: true }));
    expect(screen.queryByRole("link", { name: /P001/ })).toBeNull();
    first.unmount();

    // Still gone after coming back, and the record itself is untouched.
    renderWithProviders(<HomePage />, { store });
    expect(await screen.findByRole("link", { name: /P002/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /P001/ })).toBeNull();
    expect((await store.getParticipant("P001"))?.id).toBe("P001");
  });
});
