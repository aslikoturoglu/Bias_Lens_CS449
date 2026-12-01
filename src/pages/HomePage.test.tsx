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
        screen.getByText("No unfinished participants on this device."),
      ).toBeInTheDocument(),
    );
  });

  it("lists an unfinished participant with a resume link", async () => {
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
  });
});
