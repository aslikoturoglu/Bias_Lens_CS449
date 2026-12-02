import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "../test/renderWithProviders.tsx";
import HomePage from "./HomePage.tsx";

describe("HomePage", () => {
  it("renders the app title", async () => {
    renderWithProviders(<HomePage />);
    expect(
      screen.getByRole("heading", { name: "Bias Lens" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByText("No participants on this device yet."),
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
        adult: true,
        informed: true,
        voluntary: true,
        aggregate: true,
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

  it("shows a sheet participant as done, and keeps a completed participant listed", async () => {
    const { store } = renderWithProviders(<HomePage />);
    await store.createParticipant({
      id: "P002",
      condition: "sheet",
      setOrder: "A->B",
      isDemo: false,
      deviceId: "device-1",
      status: "completed",
      consent: {
        adult: true,
        informed: true,
        voluntary: true,
        aggregate: true,
        at: new Date().toISOString(),
      },
    });

    renderWithProviders(<HomePage />, { store });
    await waitFor(() =>
      expect(screen.getByText("Information sheet: done")).toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: /P002/ })).toHaveAttribute(
      "href",
      "/p/P002/sheet",
    );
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
        adult: true,
        informed: true,
        voluntary: true,
        aggregate: true,
        at: new Date().toISOString(),
      },
    });

    renderWithProviders(<HomePage />, { store });
    await waitFor(() =>
      expect(
        screen.getByText("No participants on this device yet."),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByText("P003")).not.toBeInTheDocument();
  });
});
