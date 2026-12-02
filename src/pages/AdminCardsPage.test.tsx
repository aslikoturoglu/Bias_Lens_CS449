import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { lenses, scenarios } from "../content/scenarios.ts";
import { renderWithProviders } from "../test/renderWithProviders.tsx";
import AdminCardsPage from "./AdminCardsPage.tsx";

describe("AdminCardsPage", () => {
  beforeEach(() => {
    sessionStorage.setItem("bl_admin_unlocked", "1");
  });

  it("renders a print-layout QR code for every scenario and lens card", async () => {
    renderWithProviders(<AdminCardsPage />);
    await waitFor(() => {
      for (const s of scenarios) {
        expect(screen.getByAltText(`QR code for ${s.id}`)).toBeInTheDocument();
      }
      for (const l of lenses) {
        expect(screen.getByAltText(`QR code for ${l.id}`)).toBeInTheDocument();
      }
    });
  });

  it("switches to a single large QR for the selected code", async () => {
    renderWithProviders(<AdminCardsPage />);
    fireEvent.click(screen.getByRole("button", { name: "Show single QR" }));

    await waitFor(() => {
      expect(screen.getByAltText("QR code for BL-S01")).toBeInTheDocument();
    });
    expect(screen.queryByAltText("QR code for S02")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Card"), {
      target: { value: "BL-L1" },
    });
    await waitFor(() => {
      expect(screen.getByAltText("QR code for BL-L1")).toBeInTheDocument();
    });
  });
});
